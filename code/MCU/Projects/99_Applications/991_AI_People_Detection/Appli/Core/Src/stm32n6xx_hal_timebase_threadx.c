/**
 ****************************************************************************************************
 * @file        stm32n6xx_hal_timebase_threadx.c
 * @author      团队(ALIENTEK)
 * @version     V1.0
 * 
 * @brief       stm32n6xx_hal_timebase_threadx.c文件

 ****************************************************************************************************
 * 
 * 
 * 实验平台: N647开发板
 * 
 * 
 * 

 * 
 ****************************************************************************************************
 */

#include "stm32n6xx_hal.h"
#include "tx_api.h"

HAL_StatusTypeDef HAL_InitTick(uint32_t TickPriority)
{
    UNUSED(TickPriority);

    return 0;
}

uint32_t HAL_GetTick(void)
{
    return tx_time_get();
}

void HAL_Delay(uint32_t Delay)
{
    tx_thread_sleep(Delay);
}
