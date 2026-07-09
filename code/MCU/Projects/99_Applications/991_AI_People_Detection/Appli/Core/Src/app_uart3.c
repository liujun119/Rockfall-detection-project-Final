/**
 ****************************************************************************************************
 * @file        app_uart3.c
 * @author      团队(ALIENTEK)
 * @version     V1.0
 * 
 * @brief       USART3 驱动
 *              PD9 = RX, PE1 = TX, 115200 8N1
 *              中断接收, \r\n 结束标记
 ****************************************************************************************************
 */

#include "app_uart3.h"
#include "app_config.h"
#include <string.h>

extern UART_HandleTypeDef huart3;

uint8_t  g_uart3_rx_buf[UART3_RX_BUF_SIZE];
uint16_t g_uart3_rx_sta = 0;

static uint8_t g_uart3_rx_byte;

void app_uart3_init(void)
{
    HAL_UART_Receive_IT(&huart3, &g_uart3_rx_byte, 1);
}

void app_uart3_send_stop_signal(void)
{
    uint8_t stop_byte = '0';
    uint32_t frame_size = CAPTURED_FRAME_SIZE;

    HAL_UART_Transmit(&huart3, &stop_byte, 1, 0xFFFF);
    HAL_UART_Transmit(&huart3, (uint8_t *)&frame_size, 4, 0xFFFF);
}

void app_uart3_send_bytes(const uint8_t *data, uint32_t len)
{
    HAL_UART_Transmit(&huart3, (uint8_t *)data, len, 0xFFFF);
}

void app_uart3_rx_handler(UART_HandleTypeDef *huart)
{
    if (huart->Instance != USART3) return;

    if ((g_uart3_rx_sta & 0x8000) == 0)
    {
        if (g_uart3_rx_sta & 0x4000)
        {
            if (g_uart3_rx_byte != 0x0A)
            {
                g_uart3_rx_sta = 0;
            }
            else
            {
                g_uart3_rx_sta |= 0x8000;
            }
        }
        else
        {
            if (g_uart3_rx_byte == 0x0D)
            {
                g_uart3_rx_sta |= 0x4000;
            }
            else
            {
                uint16_t idx = g_uart3_rx_sta & 0x3FFF;
                if (idx < UART3_RX_BUF_SIZE - 1)
                {
                    g_uart3_rx_buf[idx] = g_uart3_rx_byte;
                    g_uart3_rx_sta++;
                }
                else
                {
                    g_uart3_rx_sta = 0;
                }
            }
        }
    }

    HAL_UART_Receive_IT(&huart3, &g_uart3_rx_byte, 1);
}

void HAL_UART_RxCpltCallback(UART_HandleTypeDef *huart)
{
    app_uart3_rx_handler(huart);
}
