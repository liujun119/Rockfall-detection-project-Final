/**
 * @file    ld19_bsp.h
 * @brief   LD19 单线激光雷达 STM32N647A BSP — 纯中断驱动版
 * @author  Kun AI
 * @date    2026-07-05
 *
 * 本版本完全基于 UART RXNE 逐字节中断接收，不依赖 DMA。
 * 优势: 代码量小、无 DMA 通道争用、移植性极强
 * 保障: STM32N647A @ 800MHz Cortex-M55 可轻松处理 230400bps
 *
 * 协议摘要:
 *  - UART: 230400bps, 8N1, 单向（仅接收）
 *  - 数据包: 47 字节，起始符 0x54，每包 12 个测量点
 *  - 每点: 2B 距离(mm) + 1B 信号强度
 *  - 角度: 起始/结束角度间线性插值 (原始值 × 0.01 = 度)
 *  - CRC8 查表校验
 *  - 电机: 内部 10Hz 调速模式（PWM 引脚外部接地）
 */

#ifndef __LD19_BSP_H__
#define __LD19_BSP_H__

#ifdef __cplusplus
extern "C" {
#endif

#include <stdint.h>
#include <stdbool.h>

/* ========================================================================
 *  可配置宏（移植时修改此处）
 * ======================================================================== */

/** 帧间超时(ms) — 若超过此时间未收到新帧头，帧计数与角度连续性统计重置 */
#ifndef LD19_FRAME_TIMEOUT_MS
#define LD19_FRAME_TIMEOUT_MS  200U
#endif

/* ========================================================================
 *  协议常量（不可修改）
 * ======================================================================== */

#define LD19_HEADER             0x54U
#define LD19_VER_LEN            0x2CU
#define LD19_POINTS_PER_PACK    12U
#define LD19_PACKET_SIZE        47U
#define LD19_DATA_OFFSET        6U
#define LD19_ANGLE_SCALE        0.01f

/* 一圈输出最大点数（360°，1°分辨率）*/
#define LD19_OUTPUT_MAX_POINTS  450U

/* ========================================================================
 *  数据结构
 * ======================================================================== */

#pragma pack(push, 1)
/** 单点原始数据 */
typedef struct {
    uint16_t distance;
    uint8_t  intensity;
} LD19_PointRawDef;
#pragma pack(pop)

/** 解析后单点（含插值角度）*/
typedef struct {
    uint16_t distance;      /**< 距离 mm */
    uint8_t  intensity;     /**< 信号强度 0~255 */
    float    angle_deg;     /**< 角度 度(°) */
} LD19_Point_T;

/** 解析后完整帧 */
#pragma pack(push, 1)
typedef struct {
    uint8_t   header;
    uint8_t   ver_len;
    uint16_t  speed;            /**< 转速 °/s */
    uint16_t  start_angle;      /**< 起始角度 ×0.01° */
    LD19_PointRawDef points[LD19_POINTS_PER_PACK];
    uint16_t  end_angle;
    uint16_t  timestamp;        /**< 时间戳 ms, 0~30000 循环 */
    uint8_t   crc8;
} LD19_Frame_T;
#pragma pack(pop)

/* ========================================================================
 *  错误码
 * ======================================================================== */

typedef enum {
    LD19_OK            = 0,
    LD19_ERR_GENERIC   = 1,
    LD19_ERR_CRC       = 2,
    LD19_ERR_TIMEOUT   = 3,
    LD19_ERR_PARAM     = 4,
    LD19_ERR_BUSY      = 5,
    LD19_ERR_OVERFLOW  = 6,
} LD19_Status_T;

/* ========================================================================
 *  回调类型
 * ======================================================================== */

typedef void (*LD19_FrameCallback_T)(const LD19_Frame_T *frame);
typedef void (*LD19_ErrorCallback_T)(LD19_Status_T code);

/** 扫描圈完成回调: angle范围 0°→360°→0°，结束一圈 */
typedef void (*LD19_ScanCallback_T)(uint16_t scan_points);

/* ========================================================================
 *  公共 API
 * ======================================================================== */

/**
 * @brief 初始化 LD19 驱动（GPIO → UART → 使能 RXNE 中断）
 * @param huart  CubeMX 生成的 UART 句柄指针 (如 &huart1)
 * @return LD19_OK 成功
 */
LD19_Status_T LD19_Init(UART_HandleTypeDef *huart);

/** @brief 反初始化 */
LD19_Status_T LD19_DeInit(UART_HandleTypeDef *huart);

/** @brief 注册帧回调（每收到一帧有效数据时触发） */
void LD19_RegisterFrameCallback(LD19_FrameCallback_T cb);

/** @brief 注册错误回调 */
void LD19_RegisterErrorCallback(LD19_ErrorCallback_T cb);

/** @brief 注册扫描圈完成回调 */
void LD19_RegisterScanCallback(LD19_ScanCallback_T cb);

/**
 * @brief UART RXNE 中断服务 — 必须在 USARTx_IRQHandler 中调用！
 *
 * 使用方式:
 * @code
 * void USART1_IRQHandler(void)
 * {
 *     if (__HAL_UART_GET_FLAG(&huart1, UART_FLAG_RXNE)) {
 *         uint8_t byte = (uint8_t)(huart1.Instance->RDR);
 *         LD19_RxIsr(byte);
 *     }
 *     HAL_UART_IRQHandler(&huart1);
 * }
 * @endcode
 */
void LD19_RxIsr(uint8_t byte);

/**
 * @brief 主循环轮询（处理超时检测、扫描圈统计）
 *
 * 推荐调用频率: ≥ 10Hz
 * 注意: 数据解析已在 ISR 中完成，本函数仅做维护性工作
 */
void LD19_Poll(void);

/** @brief 获取最近一帧原始数据 */
const LD19_Frame_T* LD19_GetLastFrame(void);

/** @brief 获取统计信息 */
void LD19_GetStats(uint32_t *out_frames, uint32_t *out_crc_err,
                   uint32_t *out_scans, uint32_t *out_timeouts);

/* ========================================================================
 *  自检
 * ======================================================================== */

/** @brief CRC 自检（使用手册 3.3 节示例包验证） */
LD19_Status_T LD19_SelfTest(void);

#ifdef __cplusplus
}
#endif

#endif /* __LD19_BSP_H__ */
