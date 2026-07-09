/**
 ****************************************************************************************************
 * @file        app_uart3.h
 * @author      团队(ALIENTEK)
 * @version     V1.0
 * 
 * @brief       USART3 驱动头文件
 *              用于调试输出和与上位机通信
 ****************************************************************************************************
 */

#ifndef __APP_UART3_H
#define __APP_UART3_H

#include "stm32n6xx_hal.h"

#define UART3_RX_BUF_SIZE   256

extern uint8_t  g_uart3_rx_buf[UART3_RX_BUF_SIZE];
extern uint16_t g_uart3_rx_sta;

void app_uart3_init(void);
void app_uart3_send_stop_signal(void);
void app_uart3_send_bytes(const uint8_t *data, uint32_t len);

#endif
