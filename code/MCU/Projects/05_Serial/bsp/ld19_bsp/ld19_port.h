/**
 * @file   ld19_port.h
 * @brief  LD19 STM32N647A 硬件移植层 — 纯 UART+GPIO（无 DMA / 无 PWM）
 * @author Kun AI
 * @date   2026-07-05
 *
 * 本文件定义了 LD19 在 STM32N647A 上的全部硬件映射。
 * 使用前需在 CubeMX 中配置:
 *   - USART: 230400bps, 8N1, 使能 RXNE 中断 (无需 DMA)
 *   - TIM:   无需配置 (不使用 PWM 调速)
 *
 * 推荐引脚:
 *   LD19 Pin1(TX)  → PA10  (USART1_RX, AF7)
 *   LD19 Pin2(PWM) → GND   (接地 → 内部调速 10Hz)
 *   LD19 Pin3(GND) → GND   (共地)
 *   LD19 Pin4(P5V) → 外部5V (不可接 MCU VDD)
 */

#ifndef LD19_PORT_H
#define LD19_PORT_H

#ifdef __cplusplus
extern "C" {
#endif

#include "stm32n6xx_hal.h"

/* ============================================================
 *  1. UART 配置
 * ============================================================ */

#ifndef LD19_USART
#define LD19_USART          USART1
#endif

#ifndef LD19_UART_BAUD
#define LD19_UART_BAUD      230400U
#endif

#ifndef LD19_UART_IRQn
#define LD19_UART_IRQn      USART1_IRQn
#endif

/* RX 引脚 */
#ifndef LD19_UART_RX_PORT
#define LD19_UART_RX_PORT   GPIOA
#endif
#ifndef LD19_UART_RX_PIN
#define LD19_UART_RX_PIN    GPIO_PIN_10
#endif

/* ============================================================
 *  2. 平台弱函数声明
 * ============================================================ */

/** 获取系统毫秒 Tick（默认 HAL_GetTick，可覆盖为 DWT） */
uint32_t LD19_GetTick(void);

/** 毫秒级延时 */
void LD19_DelayMs(uint32_t ms);

/** 日志输出（默认空，用户可重定向到 printf） */
void LD19_Log(const char *fmt, ...);

/* ============================================================
 *  3. 硬件操作接口（由用户根据 CubeMX 生成代码实现）
 * ============================================================ */

/**
 * @brief GPIO 初始化
 *
 * 典型实现:
 * @code
 *   __HAL_RCC_GPIOA_CLK_ENABLE();
 *   GPIO_InitTypeDef g = {0};
 *   // UART RX 引脚
 *   g.Pin = LD19_UART_RX_PIN;
 *   g.Mode = GPIO_MODE_AF_PP;
 *   g.Pull = GPIO_NOPULL;
 *   g.Speed = GPIO_SPEED_FREQ_HIGH;
 *   g.Alternate = GPIO_AF7_USART1;
 *   HAL_GPIO_Init(LD19_UART_RX_PORT, &g);
 * @endcode
 */
void LD19_GPIO_Init(void);

/** @brief GPIO 反初始化（低功耗可选） */
void LD19_GPIO_DeInit(void);

#ifdef __cplusplus
}
#endif

#endif /* LD19_PORT_H */
