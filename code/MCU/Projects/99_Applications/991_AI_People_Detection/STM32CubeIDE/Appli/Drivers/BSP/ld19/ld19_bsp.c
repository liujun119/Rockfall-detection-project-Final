/**
 * @file   ld19_bsp.c
 * @brief  LD19 纯中断驱动实现 — UART RXNE逐字节接收
 *
 * 架构: UART RXNE ISR → LD19_RxIsr(byte) → 状态机 → 帧回调
 *       无 DMA、无环形缓冲、代码量较 DMA 版减少约 40%
 */

#include "ld19_port.h"
#include "ld19_bsp.h"
#include <string.h>

/* ==============================================================
 *  CRC8 查找表 (与 LD19 官方 SDK 完全一致)
 * ============================================================== */
static const uint8_t CrcTable[256] = {
    0x00,0x4d,0x9a,0xd7,0x79,0x34,0xe3,0xae,0xf2,0xbf,0x68,0x25,0x8b,0xc6,0x11,0x5c,
    0xa9,0xe4,0x33,0x7e,0xd0,0x9d,0x4a,0x07,0x5b,0x16,0xc1,0x8c,0x22,0x6f,0xb8,0xf5,
    0x1f,0x52,0x85,0xc8,0x66,0x2b,0xfc,0xb1,0xed,0xa0,0x77,0x3a,0x94,0xd9,0x0e,0x43,
    0xb6,0xfb,0x2c,0x61,0xcf,0x82,0x55,0x18,0x44,0x09,0xde,0x93,0x3d,0x70,0xa7,0xea,
    0x3e,0x73,0xa4,0xe9,0x47,0x0a,0xdd,0x90,0xcc,0x81,0x56,0x1b,0xb5,0xf8,0x2f,0x62,
    0x97,0xda,0x0d,0x40,0xee,0xa3,0x74,0x39,0x65,0x28,0xff,0xb2,0x1c,0x51,0x86,0xcb,
    0x21,0x6c,0xbb,0xf6,0x58,0x15,0xc2,0x8f,0xd3,0x9e,0x49,0x04,0xaa,0xe7,0x30,0x7d,
    0x88,0xc5,0x12,0x5f,0xf1,0xbc,0x6b,0x26,0x7a,0x37,0xe0,0xad,0x03,0x4e,0x99,0xd4,
    0x7c,0x31,0xe6,0xab,0x05,0x48,0x9f,0xd2,0x8e,0xc3,0x14,0x59,0xf7,0xba,0x6d,0x20,
    0xd5,0x98,0x4f,0x02,0xac,0xe1,0x36,0x7b,0x27,0x6a,0xbd,0xf0,0x5e,0x13,0xc4,0x89,
    0x63,0x2e,0xf9,0xb4,0x1a,0x57,0x80,0xcd,0x91,0xdc,0x0b,0x46,0xe8,0xa5,0x72,0x3f,
    0xca,0x87,0x50,0x1d,0xb3,0xfe,0x29,0x64,0x38,0x75,0xa2,0xef,0x41,0x0c,0xdb,0x96,
    0x42,0x0f,0xd8,0x95,0x3b,0x76,0xa1,0xec,0xb0,0xfd,0x2a,0x67,0xc9,0x84,0x53,0x1e,
    0xeb,0xa6,0x71,0x3c,0x92,0xdf,0x08,0x45,0x19,0x54,0x83,0xce,0x60,0x2d,0xfa,0xb7,
    0x5d,0x10,0xc7,0x8a,0x24,0x69,0xbe,0xf3,0xaf,0xe2,0x35,0x78,0xd6,0x9b,0x4c,0x01,
    0xf4,0xb9,0x6e,0x23,0x8d,0xc0,0x17,0x5a,0x06,0x4b,0x9c,0xd1,0x7f,0x32,0xe5,0xa8
};

/* ==============================================================
 *  解析状态机状态枚举
 * ============================================================== */
typedef enum {
    S_HEADER = 0, S_VERLEN,
    S_SPEED_L, S_SPEED_H,
    S_START_L, S_START_H,
    S_DATA,
    S_END_L,  S_END_H,
    S_TS_L,   S_TS_H,
    S_CRC,
} ParserState;

/* ==============================================================
 *  全局变量 (ISR安全 — Cortex-M55 单核无重入风险)
 * ============================================================== */
static struct {
    uint8_t      buf[LD19_PACKET_SIZE];
    uint8_t      idx;
    ParserState  state;
    uint8_t      data_cnt;
    uint8_t      raw_crc;
    uint32_t     last_tick;
    volatile uint8_t locked;
} g_psr;

static LD19_Frame_T  g_last_frame;
static volatile uint8_t g_frame_ready;
static uint32_t g_total_frames, g_crc_errors, g_scan_count, g_timeouts;
static uint16_t g_last_angle;

static LD19_FrameCallback_T  g_cb_frame  = NULL;
static LD19_ErrorCallback_T  g_cb_error  = NULL;
static LD19_ScanCallback_T   g_cb_scan   = NULL;

/* ==============================================================
 *  内联 CRC 累计（ISR 中逐字节调用）
 * ============================================================== */
static __inline void CRC_Accum(uint8_t byte) {
    g_psr.raw_crc = CrcTable[(g_psr.raw_crc ^ byte) & 0xFF];
}

/* ==============================================================
 *  CRC8 校验计算（非 ISR 路径，如自检）
 * ============================================================== */
static uint8_t CRC8_Calc(const uint8_t *p, uint16_t len) {
    uint8_t crc = 0;
    while (len--) crc = CrcTable[(crc ^ *p++) & 0xFF];
    return crc;
}

/* ==============================================================
 *  帧完成处理（在 ISR 末尾执行，CRC 通过后触发回调）
 * ============================================================== */
static void Frame_Complete(void)
{
    LD19_Frame_T *f = &g_last_frame;

    /* CRC 校验 */
    uint8_t crc_calc = CRC8_Calc(g_psr.buf, LD19_PACKET_SIZE - 1);
    if (crc_calc != g_psr.buf[LD19_PACKET_SIZE - 1]) {
        g_crc_errors++;
        if (g_cb_error) g_cb_error(LD19_ERR_CRC);
        return;
    }

    /* 提取字段 */
    f->header     = g_psr.buf[0];
    f->ver_len    = g_psr.buf[1];
    f->speed      = (uint16_t)(g_psr.buf[2] | ((uint16_t)g_psr.buf[3] << 8));
    f->start_angle= (uint16_t)(g_psr.buf[4] | ((uint16_t)g_psr.buf[5] << 8));
    f->end_angle  = (uint16_t)(g_psr.buf[42]| ((uint16_t)g_psr.buf[43] << 8));
    f->timestamp  = (uint16_t)(g_psr.buf[44]| ((uint16_t)g_psr.buf[45] << 8));
    f->crc8       = g_psr.buf[46];

    /* 提取12个测量点原始数据 */
    for (uint8_t i = 0; i < LD19_POINTS_PER_PACK; i++) {
        uint8_t off = LD19_DATA_OFFSET + i * 3;
        f->points[i].distance  = (uint16_t)(g_psr.buf[off]
                                  | ((uint16_t)g_psr.buf[off+1] << 8));
        f->points[i].intensity = g_psr.buf[off+2];
    }

    g_total_frames++;
    g_frame_ready = 1;

    /* 扫描圈检测: 结束角度从大变小 = 新一圈 */
    uint16_t end_angle = f->end_angle;
    if (end_angle < g_last_angle) {
        g_scan_count++;
        if (g_cb_scan) g_cb_scan(g_scan_count);
    }
    g_last_angle = end_angle;

    /* 触发帧回调 */
    if (g_cb_frame) g_cb_frame(f);
}

/* ==============================================================
 *  LD19_RxIsr — 核心 ISR 入口（在 USARTx_IRQHandler 中每字节调用）
 * ============================================================== */
void LD19_RxIsr(uint8_t byte)
{
    /* 更新心跳 tick */
    g_psr.last_tick = LD19_GetTick();

    switch (g_psr.state) {

    case S_HEADER:
        if (byte == LD19_HEADER) {
            g_psr.buf[0]  = byte;
            g_psr.idx     = 1;
            g_psr.raw_crc = CrcTable[byte];  /* CRC 从第一字节开始累计 */
            g_psr.state   = S_VERLEN;
        }
        /* 非 0x54 的字节直接丢弃 */
        break;

    case S_VERLEN:
        g_psr.buf[1]  = byte;
        CRC_Accum(byte);
        g_psr.idx     = 2;
        g_psr.state   = S_SPEED_L;
        break;

    case S_SPEED_L:
        g_psr.buf[2]  = byte;
        CRC_Accum(byte);
        g_psr.idx     = 3;
        g_psr.state   = S_SPEED_H;
        break;

    case S_SPEED_H:
        g_psr.buf[3]  = byte;
        CRC_Accum(byte);
        g_psr.idx     = 4;
        g_psr.state   = S_START_L;
        break;

    case S_START_L:
        g_psr.buf[4]  = byte;
        CRC_Accum(byte);
        g_psr.idx     = 5;
        g_psr.state   = S_START_H;
        break;

    case S_START_H:
        g_psr.buf[5]  = byte;
        CRC_Accum(byte);
        g_psr.idx     = 6;
        g_psr.data_cnt= 0;
        g_psr.state   = S_DATA;
        break;

    case S_DATA:
        g_psr.buf[g_psr.idx] = byte;
        CRC_Accum(byte);
        g_psr.idx++;
        if (++g_psr.data_cnt >= 36) {  /* 12点 x 3字节 */
            g_psr.state = S_END_L;
        }
        break;

    case S_END_L:
        g_psr.buf[42] = byte;
        CRC_Accum(byte);
        g_psr.idx     = 43;
        g_psr.state   = S_END_H;
        break;

    case S_END_H:
        g_psr.buf[43] = byte;
        CRC_Accum(byte);
        g_psr.idx     = 44;
        g_psr.state   = S_TS_L;
        break;

    case S_TS_L:
        g_psr.buf[44] = byte;
        CRC_Accum(byte);
        g_psr.idx     = 45;
        g_psr.state   = S_TS_H;
        break;

    case S_TS_H:
        g_psr.buf[45] = byte;
        CRC_Accum(byte);
        g_psr.idx     = 46;
        g_psr.state   = S_CRC;
        break;

    case S_CRC:
        g_psr.buf[46] = byte;
        /* 此时 raw_crc 已是前46字节的 CRC，与收到的 CRC 字节比较 */
        if (g_psr.raw_crc == byte) {
            Frame_Complete();
        } else {
            g_crc_errors++;
            if (g_cb_error) g_cb_error(LD19_ERR_CRC);
        }
        /* 无论成败，回到 HEADER 搜索下一帧 */
        g_psr.state = S_HEADER;
        break;

    default:
        g_psr.state = S_HEADER;
        break;
    }
}

/* ==============================================================
 *  公共 API — 初始化
 * ============================================================== */
LD19_Status_T LD19_Init(UART_HandleTypeDef *huart)
{
    /* 重置状态机 */
    memset(&g_psr, 0, sizeof(g_psr));
    g_psr.state = S_HEADER;

    /* 重置统计 */
    g_total_frames = g_crc_errors = g_scan_count = g_timeouts = 0;
    g_last_angle = 0xFFFF;
    g_frame_ready = 0;
    g_last_frame.header = 0;

    /* 硬件初始化: GPIO → UART (PWM 引脚需外部接地) */
    LD19_GPIO_Init();

    /* UART 初始化: 230400-8N1, 使能 RXNE 中断 */
    if (!huart) return LD19_ERR_PARAM;
    huart->Instance          = LD19_USART;
    huart->Init.BaudRate     = LD19_UART_BAUD;
    huart->Init.WordLength   = UART_WORDLENGTH_8B;
    huart->Init.StopBits     = UART_STOPBITS_1;
    huart->Init.Parity       = UART_PARITY_NONE;
    huart->Init.Mode         = UART_MODE_TX_RX;
    huart->Init.HwFlowCtl    = UART_HWCONTROL_NONE;
    huart->Init.OverSampling = UART_OVERSAMPLING_16;

    if (HAL_UART_Init(huart) != HAL_OK) return LD19_ERR_GENERIC;

    /* 使能 RXNE 中断（每个接收字节都会触发中断） */
    __HAL_UART_ENABLE_IT(huart, UART_IT_RXNE);

    /* PWM 引脚已外部接地，雷达自主 10Hz 转动 */
    return LD19_OK;
}

LD19_Status_T LD19_DeInit(UART_HandleTypeDef *huart)
{
    if (!huart) return LD19_ERR_PARAM;
    __HAL_UART_DISABLE_IT(huart, UART_IT_RXNE);
    HAL_UART_DeInit(huart);
    memset(&g_psr, 0, sizeof(g_psr));
    return LD19_OK;
}

/* ==============================================================
 *  回调注册
 * ============================================================== */
void LD19_RegisterFrameCallback(LD19_FrameCallback_T cb) { g_cb_frame = cb; }
void LD19_RegisterErrorCallback(LD19_ErrorCallback_T cb) { g_cb_error = cb; }
void LD19_RegisterScanCallback(LD19_ScanCallback_T cb)   { g_cb_scan  = cb; }

/* ==============================================================
 *  公共 API — 轮询（超时检测、维护性工作）
 *  ISR 已完成解析，这里仅做超时判定
 * ============================================================== */
void LD19_Poll(void)
{
    uint32_t now = LD19_GetTick();
    if (now - g_psr.last_tick > LD19_FRAME_TIMEOUT_MS) {
        if (g_psr.state != S_HEADER) {
            g_timeouts++;
            g_psr.state = S_HEADER;
            if (g_cb_error) g_cb_error(LD19_ERR_TIMEOUT);
        }
    }
}

const LD19_Frame_T* LD19_GetLastFrame(void)
{
    return (g_frame_ready) ? &g_last_frame : NULL;
}

void LD19_GetStats(uint32_t *out_frames, uint32_t *out_crc_err,
                   uint32_t *out_scans, uint32_t *out_timeouts)
{
    if (out_frames)   *out_frames   = g_total_frames;
    if (out_crc_err)  *out_crc_err  = g_crc_errors;
    if (out_scans)    *out_scans    = g_scan_count;
    if (out_timeouts) *out_timeouts = g_timeouts;
}

/* ==============================================================
 *  自检: 使用手册第3.3节示例包验证 CRC 表正确性
 * ============================================================== */
LD19_Status_T LD19_SelfTest(void)
{
    static const uint8_t test_pkt[46] = {
        0x54,0x2C,0x68,0x08,0xAB,0x7E,
        0xE0,0x00,0xE4, 0xDC,0x00,0xE2,
        0xD9,0x00,0xE5, 0xD5,0x00,0xE3,
        0xD3,0x00,0xE4, 0xD0,0x00,0xE9,
        0xCD,0x00,0xE4, 0xCA,0x00,0xE2,
        0xC7,0x00,0xE9, 0xC5,0x00,0xE5,
        0xC2,0x00,0xE5, 0xC0,0x00,0xE5,
        0xBE,0x82,0x3A,0x1A
    };
    uint8_t crc = CRC8_Calc(test_pkt, 46);
    return (crc == 0x50) ? LD19_OK : LD19_ERR_CRC;
}

/* ==============================================================
 *  平台弱函数（用户可覆盖）
 * ============================================================== */
__WEAK uint32_t LD19_GetTick(void)   { return HAL_GetTick(); }
__WEAK void LD19_DelayMs(uint32_t ms){ HAL_Delay(ms); }
__WEAK void LD19_Log(const char *f, ...) { (void)f; }

__WEAK void LD19_GPIO_Init(void)
{
    /* CubeMX 已配置 USART_RX 引脚 (PA10)，此函数可为空 */
}
__WEAK void LD19_GPIO_DeInit(void) {}
