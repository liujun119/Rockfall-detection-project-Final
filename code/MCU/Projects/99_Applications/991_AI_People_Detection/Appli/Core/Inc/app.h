/**
 ****************************************************************************************************
 * @file        app.h
 * @author      团队(ALIENTEK)
 * @version     V1.0
 * 
 * @brief       app.h文件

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

#ifndef __APP_H
#define __APP_H

#include "stm32n6xx_hal.h"

void app_run(void);
void app_dcmipp_pipe_vsync_cb(void);
void app_dcmipp_pipe_frame_cb(void);
uint8_t *app_get_captured_frame(void);
uint8_t app_is_detection_stopped(void);

#endif
