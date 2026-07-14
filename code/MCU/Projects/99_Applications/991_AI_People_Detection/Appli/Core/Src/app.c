/**
 ****************************************************************************************************
 * @file        app.c
 * @author      团队(ALIENTEK)
 * @version     V1.0
 * 
 * @brief       app.c文件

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

#include "app.h"
#include "app_config.h"
#include "app_utils.h"
#include "app_lcd.h"
#include "app_camera.h"
#include "app_bqueue.h"
#include "app_cpuload.h"
#include "app_postprocess.h"
#include "app_lidar.h"
#include "app_net.h"
#include "uart.h"
#include "tx_api.h"
#include "cmw_camera.h"
#include "ll_aton_runtime.h"
#include "ld19_bsp.h"
#include <string.h>

typedef struct {
    int32_t nb_detect;
    od_pp_outBuffer_t detects[AI_OBJDETECT_YOLOV2_PP_MAX_BOXES_LIMIT];
    uint32_t nn_period_ms;
    uint32_t inf_ms;
    uint32_t pp_ms;
    uint32_t disp_ms;
} app_display_info_t;

typedef struct {
    TX_SEMAPHORE update;
    TX_MUTEX lock;
    app_display_info_t info;
} app_display_t;

static TX_SEMAPHORE isp_semaphore;

static void app_camera_display_pipe_vsync_cb(void);
static void app_camera_display_pipe_frame_cb(void);
static void app_camera_nn_pipe_frame_cb(void);

static TX_THREAD nn_thread;
static UCHAR nn_thread_stack[4096];
static TX_THREAD pp_thread;
static UCHAR pp_thread_stack[4096];
static TX_THREAD dp_thread;
static UCHAR dp_thread_stack[4096];
static TX_THREAD isp_thread;
static UCHAR isp_thread_stack[4096];
static TX_THREAD lidar_thread;
static UCHAR lidar_thread_stack[4096];
static TX_THREAD net_thread;
static UCHAR net_thread_stack[4096];

static VOID nn_thread_entry(ULONG id);
static VOID pp_thread_entry(ULONG id);
static VOID dp_thread_entry(ULONG id);
static VOID isp_thread_entry(ULONG id);
static VOID lidar_thread_entry(ULONG id);
static VOID app_net_thread_entry(ULONG id);
static void app_net_command_handler(const char* command);

static app_display_t display;

static uint8_t captured_frame[CAPTURED_FRAME_SIZE] __attribute__((aligned(32))) __attribute__((section(".EXTRAM")));
static uint8_t detection_stopped = 0;
static uint32_t warmup_start_tick = 0;
static int no_person_frame_count = 0;
static int total_person_count = 0;

uint8_t *app_get_captured_frame(void)
{
    return captured_frame;
}

uint8_t app_is_detection_stopped(void)
{
    return detection_stopped;
}

LL_ATON_DECLARE_NAMED_NN_INSTANCE_AND_INTERFACE(Default);
static uint8_t nn_input_buffers[2][NN_WIDTH * NN_HEIGHT * NN_BPP] __attribute__((aligned(32))) __attribute__((section(".EXTRAM")));
static app_bqueue_t nn_input_queue;
static uint8_t nn_output_buffers[2][ALIGN_VALUE(NN_BUFFER_OUT_SIZE, 32)] __attribute__((aligned(32)));
static app_bqueue_t nn_output_queue;
static const char *nn_classes_table[NN_CLASSES] = NN_CLASSES_TABLE;

extern uint16_t LD19_GetDistance(uint16_t angle);

static app_cpuload_t cpuload;

static void app_display_network_output(app_display_info_t *display_info);

void app_run(void)
{
    app_lcd_init();
    app_bqueue_init(&nn_input_queue, 2, (uint8_t *[2]){nn_input_buffers[0], nn_input_buffers[1]});
    app_bqueue_init(&nn_output_queue, 2, (uint8_t *[2]){nn_output_buffers[0], nn_output_buffers[1]});
    app_cpuload_init(&cpuload);
    app_camera_init(app_camera_display_pipe_vsync_cb, app_camera_display_pipe_frame_cb, NULL, app_camera_nn_pipe_frame_cb);

    tx_semaphore_create(&isp_semaphore, NULL, 0);
    tx_semaphore_create(&display.update, NULL, 0);
    tx_semaphore_create(&lidar_data_ready, NULL, 0);
    tx_semaphore_create(&obstacle_detected_semaphore, NULL, 0);
    tx_mutex_create(&display.lock, NULL, TX_INHERIT);
    tx_mutex_create(&obstacle_mutex, NULL, TX_INHERIT);

    warmup_start_tick = HAL_GetTick();

    app_camera_display_pipe_start(app_lcd_get_bg_buffer(), CMW_MODE_CONTINUOUS);

    tx_thread_create(&nn_thread, "NN Thread", nn_thread_entry, 0, nn_thread_stack, sizeof(nn_thread_stack), TX_MAX_PRIORITIES - 3, TX_MAX_PRIORITIES - 3, 10, TX_AUTO_START);
    tx_thread_create(&pp_thread, "PP Thread", pp_thread_entry, 0, pp_thread_stack, sizeof(pp_thread_stack), TX_MAX_PRIORITIES - 2, TX_MAX_PRIORITIES - 2, 10, TX_AUTO_START);
    tx_thread_create(&dp_thread, "DP Thread", dp_thread_entry, 0, dp_thread_stack, sizeof(dp_thread_stack), TX_MAX_PRIORITIES - 2, TX_MAX_PRIORITIES - 2, 10, TX_AUTO_START);
    tx_thread_create(&isp_thread, "ISP Thread", isp_thread_entry, 0, isp_thread_stack, sizeof(isp_thread_stack), TX_MAX_PRIORITIES - 4, TX_MAX_PRIORITIES - 4, 10, TX_AUTO_START);
    tx_thread_create(&lidar_thread, "Lidar Thread", lidar_thread_entry, 0, lidar_thread_stack, sizeof(lidar_thread_stack), TX_MAX_PRIORITIES - 4, TX_MAX_PRIORITIES - 4, 10, TX_AUTO_START);
    tx_thread_create(&net_thread, "Net Thread", app_net_thread_entry, 0, net_thread_stack, sizeof(net_thread_stack), TX_MAX_PRIORITIES - 5, TX_MAX_PRIORITIES - 5, 10, TX_AUTO_START);
}

static void app_camera_display_pipe_vsync_cb(void)
{
    tx_semaphore_put(&isp_semaphore);
}

static void app_camera_display_pipe_frame_cb(void)
{
    app_lcd_switch_bg_buffer();
    app_camera_display_pipe_set_address(app_lcd_get_bg_buffer());
}

static void app_camera_nn_pipe_frame_cb(void)
{
    uint8_t *buffer;

    buffer = app_bqueue_get_free(&nn_input_queue, 0);
    if (buffer != NULL)
    {
        app_camera_nn_pipe_set_address(buffer);
        app_bqueue_put_ready(&nn_input_queue);
    }
}

static VOID nn_thread_entry(ULONG id)
{
    uint32_t nn_out_len;
    uint32_t nn_in_len;
    uint8_t *nn_pipe_dst;
    uint8_t *capture_buffer;
    uint8_t *output_buffer;
    uint32_t nn_period[2];
    uint32_t nn_period_ms;
    uint32_t time_stamp;
    uint32_t inf_ms;

    nn_in_len = LL_Buffer_len(LL_ATON_Input_Buffers_Info_Default());
    nn_out_len = LL_Buffer_len(LL_ATON_Output_Buffers_Info_Default());

    nn_period[1] = HAL_GetTick();

    nn_pipe_dst = app_bqueue_get_free(&nn_input_queue, 0);

    app_camera_nn_pipe_start(nn_pipe_dst, CMW_MODE_CONTINUOUS);

    while (1)
    {
        nn_period[0] = nn_period[1];
        nn_period[1] = HAL_GetTick();
        nn_period_ms = nn_period[1] - nn_period[0];

        capture_buffer = app_bqueue_get_ready(&nn_input_queue);
        output_buffer = app_bqueue_get_free(&nn_output_queue, 1);

        time_stamp = HAL_GetTick();
        LL_ATON_Set_User_Input_Buffer_Default(0, capture_buffer, nn_in_len);
        SCB_InvalidateDCache_by_Addr(output_buffer, nn_out_len);
        LL_ATON_Set_User_Output_Buffer_Default(0, output_buffer, nn_out_len);
        LL_ATON_RT_Main(&NN_Instance_Default);
        inf_ms = HAL_GetTick() - time_stamp;

        app_bqueue_put_free(&nn_input_queue);
        app_bqueue_put_ready(&nn_output_queue);

        tx_mutex_get(&display.lock, TX_WAIT_FOREVER);
        display.info.inf_ms = inf_ms;
        display.info.nn_period_ms = nn_period_ms;
        tx_mutex_put(&display.lock);
    }
}

static VOID pp_thread_entry(ULONG id)
{
    yolov2_pp_static_param_t pp_params;
    uint8_t *output_buffer;
    od_pp_out_t pp_output;
    uint32_t nn_pp[2];
    int32_t i;

    app_postprocess_init(&pp_params);

    while (1)
    {
        output_buffer = app_bqueue_get_ready(&nn_output_queue);
        pp_output.pOutBuff = NULL;

        nn_pp[0] = HAL_GetTick();
        app_postprocess_run((void *[]){(void *)output_buffer}, 1, &pp_output, &pp_params);
        nn_pp[1] = HAL_GetTick();

        tx_mutex_get(&display.lock, TX_WAIT_FOREVER);
        display.info.nb_detect = pp_output.nb_detect;
        for (i = 0; i < pp_output.nb_detect; i++)
        {
            display.info.detects[i] = pp_output.pOutBuff[i];
        }
        display.info.pp_ms = nn_pp[1] - nn_pp[0];

        if (!detection_stopped)
        {
            uint32_t elapsed = HAL_GetTick() - warmup_start_tick;
            if (elapsed >= WARMUP_TIME_MS)
            {
                if (pp_output.nb_detect > 0)
                {
                    no_person_frame_count = 0;
                    total_person_count = pp_output.nb_detect;
                }
                else
                {
                    total_person_count = 0;
                    no_person_frame_count++;
                    if (no_person_frame_count >= AUTO_STOP_FRAMES)
                    {
                        detection_stopped = 1;

                        uint8_t *bg_buf = app_lcd_get_bg_buffer();
                        SCB_InvalidateDCache_by_Addr((uint32_t *)bg_buf, CAPTURED_FRAME_SIZE);
                        memcpy(captured_frame, bg_buf, CAPTURED_FRAME_SIZE);
                        SCB_CleanDCache_by_Addr((uint32_t *)captured_frame, CAPTURED_FRAME_SIZE);

                        CMW_CAMERA_Suspend(DCMIPP_PIPE2);

                        uart3_send_stop_signal();
                    }
                }
            }
            else
            {
                total_person_count = pp_output.nb_detect;
            }
        }

        tx_mutex_put(&display.lock);
        app_bqueue_put_free(&nn_output_queue);
        tx_semaphore_ceiling_put(&display.update, 1);
    }
}

static VOID dp_thread_entry(ULONG id)
{
    uint32_t disp_ms = 0;
    app_display_info_t display_info;
    uint32_t time_stamp;

    while (1)
    {
        tx_semaphore_get(&display.update, TX_WAIT_FOREVER);
        tx_mutex_get(&display.lock, TX_WAIT_FOREVER);
        display_info = display.info;
        tx_mutex_put(&display.lock);
        display_info.disp_ms = disp_ms;

        time_stamp = HAL_GetTick();
        app_display_network_output(&display_info);
        disp_ms = HAL_GetTick() - time_stamp;
    }
}

static VOID isp_thread_entry(ULONG id)
{
    while (1)
    {
        tx_semaphore_get(&isp_semaphore, TX_WAIT_FOREVER);

        app_camera_isp_update();
        LD19_Poll();
    }
}

static VOID lidar_thread_entry(ULONG id)
{
    while (1)
    {
        tx_semaphore_get(&lidar_data_ready, TX_WAIT_FOREVER);
        app_lidar_process();
    }
}

static uint8_t app_clamp_point(int32_t *x, int32_t *y)
{
    int32_t xi;
    int32_t yi;

    xi = *x;
    yi = *y;

    if (*x < 0)
    {
        *x = 0;
    }

    if (*y < 0)
    {
        *y = 0;
    }

    if (*x >= LCD_BG_WIDTH)
    {
        *x = LCD_BG_WIDTH - 1;
    }

    if (*y >= LCD_BG_HEIGHT)
    {
        *y = LCD_BG_HEIGHT - 1;
    }

    return (xi != *x) || (yi != *y);
}

static void app_display_detection(od_pp_outBuffer_t *detect)
{
    int32_t xc;
    int32_t yc;
    int32_t x0;
    int32_t y0;
    int32_t x1;
    int32_t y1;
    int32_t w;
    int32_t h;

    xc = (int32_t)(LCD_BG_WIDTH * detect->x_center);
    yc = (int32_t)(LCD_BG_HEIGHT * detect->y_center);
    w = (int32_t)(LCD_BG_WIDTH * detect->width);
    h = (int32_t)(LCD_BG_HEIGHT * detect->height);

    x0 = xc - (w + 1) / 2;
    y0 = yc - (h + 1) / 2;
    x1 = xc + (w + 1) / 2;
    y1 = yc + (h + 1) / 2;

    app_clamp_point(&x0, &y0);
    app_clamp_point(&x1, &y1);

    UTIL_LCD_DrawRect(x0, y0, x1 - x0, y1 - y0, UTIL_LCD_COLOR_GREEN);
    UTIL_LCDEx_PrintfAt(x0, y0, LEFT_MODE, nn_classes_table[detect->class_index]);
}

static void app_display_network_output(app_display_info_t *display_info)
{
    float cpuload_one_second;
    uint8_t line_nb = 0;
    int32_t i;

    app_lcd_draw_area_update();

    UTIL_LCD_FillRect(0, 0, LCD_FG_WIDTH, LCD_FG_HEIGHT, 0x00000000);

    if (detection_stopped)
    {
        UTIL_LCD_SetTextColor(UTIL_LCD_COLOR_RED);
        UTIL_LCD_SetFont(&Font24);
        UTIL_LCDEx_PrintfAt(LCD_FG_WIDTH / 2, LCD_FG_HEIGHT / 2 - 12, CENTER_MODE, "STOPPED");
        UTIL_LCD_SetFont(&Font20);
        UTIL_LCD_SetTextColor(UTIL_LCD_COLOR_WHITE);
    }
    else
    {
        UTIL_LCD_SetTextColor(UTIL_LCD_COLOR_GREEN);
        UTIL_LCD_SetFont(&Font20);
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), LEFT_MODE, "People: %d", total_person_count);
        line_nb += 2;
        UTIL_LCD_SetTextColor(UTIL_LCD_COLOR_WHITE);

        app_cpuload_update(&cpuload);
        app_cpuload_get_info(&cpuload, NULL, &cpuload_one_second, NULL);

        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "CPU load");
        line_nb += 1;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "%.1f%%", cpuload_one_second);
        line_nb += 2;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "Inference");
        line_nb += 1;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "%ums", display_info->inf_ms);
        line_nb += 2;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "FPS");
        line_nb += 1;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "%.2f", 1000.0 / display_info->nn_period_ms);
        line_nb += 2;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "Peoples");
        line_nb += 1;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "%u", display_info->nb_detect);
        line_nb += 2;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "Lidar Front");
        line_nb += 1;
        UTIL_LCDEx_PrintfAt(0, LINE(line_nb), RIGHT_MODE, "%dmm", LD19_GetDistance(90));

        for (i = 0; i < display_info->nb_detect; i++)
        {
            app_display_detection(&display_info->detects[i]);
        }
    }

    app_lcd_draw_area_commit();
}

static void app_net_command_handler(const char* command)
{
    printf("Processing command: %s\r\n", command);
    
    if (strstr(command, "camera_trigger") != NULL)
    {
        printf("Command: Camera trigger\r\n");
    }
    else if (strstr(command, "config_update") != NULL)
    {
        printf("Command: Configuration update\r\n");
    }
    else if (strstr(command, "lidar_adjust") != NULL)
    {
        printf("Command: Lidar adjustment\r\n");
    }
    else
    {
        printf("Unknown command\r\n");
    }
}

static void app_serial_resize_rgb565(const uint8_t *src, uint8_t *dst, 
                                       uint32_t src_width, uint32_t src_height,
                                       uint32_t dst_width, uint32_t dst_height)
{
    uint32_t x_ratio = (src_width << 16) / dst_width;
    uint32_t y_ratio = (src_height << 16) / dst_height;
    
    for (uint32_t y = 0; y < dst_height; y++)
    {
        uint32_t src_y = (y_ratio * y) >> 16;
        for (uint32_t x = 0; x < dst_width; x++)
        {
            uint32_t src_x = (x_ratio * x) >> 16;
            uint32_t src_idx = (src_y * src_width + src_x) * 2;
            uint32_t dst_idx = (y * dst_width + x) * 2;
            dst[dst_idx] = src[src_idx];
            dst[dst_idx + 1] = src[src_idx + 1];
        }
    }
}

static void app_serial_send_detection(app_lidar_obstacle_t *obstacle, uint32_t severity)
{
    uint8_t *image_buffer = app_lcd_get_bg_buffer();
    uint32_t image_size = APP_SERIAL_IMAGE_WIDTH * APP_SERIAL_IMAGE_HEIGHT * 2;
    
    uint8_t resized_buffer[APP_SERIAL_IMAGE_WIDTH * APP_SERIAL_IMAGE_HEIGHT * 2] __attribute__((aligned(32)));
    app_serial_resize_rgb565(image_buffer, resized_buffer, 
                             LCD_BG_WIDTH, LCD_BG_HEIGHT,
                             APP_SERIAL_IMAGE_WIDTH, APP_SERIAL_IMAGE_HEIGHT);
    
    SCB_CleanDCache_by_Addr((uint32_t *)resized_buffer, image_size);
    
    printf("RFD|01|%lu|%.1f|%.1f|%.1f|%.1f|%lu|%lu\r\n",
           HAL_GetTick(),
           obstacle->distance,
           obstacle->angle_deg,
           obstacle->width_deg,
           obstacle->height_cm,
           (uint32_t)severity,
           image_size);
    
    for (uint32_t i = 0; i < image_size; i++)
    {
        printf("%c", resized_buffer[i]);
    }
}

static VOID app_net_thread_entry(unsigned long id)
{
    printf("Net Thread: Starting network thread\r\n");
    
    app_net_register_command_callback(app_net_command_handler);
    
    printf("Net Thread: Command handler registered\r\n");
    
    while (1)
    {
        tx_semaphore_get(&obstacle_detected_semaphore, TX_WAIT_FOREVER);
        
        tx_mutex_get(&obstacle_mutex, TX_WAIT_FOREVER);
        app_lidar_obstacle_t obstacle = detected_obstacle;
        tx_mutex_put(&obstacle_mutex);
        
        tx_mutex_get(&display.lock, TX_WAIT_FOREVER);
        int nb_detect = display.info.nb_detect;
        od_pp_outBuffer_t detect_copy[AI_OBJDETECT_YOLOV2_PP_MAX_BOXES_LIMIT];
        for (int i = 0; i < nb_detect && i < AI_OBJDETECT_YOLOV2_PP_MAX_BOXES_LIMIT; i++)
        {
            detect_copy[i] = display.info.detects[i];
        }
        tx_mutex_put(&display.lock);
        
        if (nb_detect > 0)
        {
            printf("Net Thread: Camera confirmed obstacle, reporting...\r\n");
            
            int severity = (obstacle.distance < 1000) ? 3 : (obstacle.distance < 2000) ? 2 : 1;
            
#if APP_TEST_MODE == APP_TEST_MODE_SERIAL
            printf("Net Thread: Serial test mode - sending data via UART\r\n");
            app_serial_send_detection(&obstacle, severity);
            printf("Net Thread: Serial data sent successfully\r\n");
#else
            app_net_detection_t detection;
            detection.event_time = HAL_GetTick();
            detection.severity = severity;
            
            sprintf(detection.description, "Obstacle detected: distance=%.1fcm, angle=%.1fdeg, width=%.1fdeg, height=%.1fcm",
                    obstacle.distance, obstacle.angle_deg, obstacle.width_deg, obstacle.height_cm);
            
            strcpy(detection.image_ids, "");
            
            int event_id = app_net_post_detection(&detection);
            if (event_id > 0)
            {
                printf("Net Thread: Detection reported successfully, event_id=%d\r\n", event_id);
                
                printf("Net Thread: Uploading RGB565 image...\r\n");
                uint8_t *image_buffer = app_lcd_get_bg_buffer();
                uint32_t image_size = LCD_BG_WIDTH * LCD_BG_HEIGHT * 2;
                
                if (app_net_upload_image_rgb565(event_id, image_buffer, image_size, LCD_BG_WIDTH, LCD_BG_HEIGHT))
                {
                    printf("Net Thread: RGB565 image uploaded successfully\r\n");
                }
                else
                {
                    printf("Net Thread: Failed to upload RGB565 image\r\n");
                }
            }
            else
            {
                printf("Net Thread: Failed to report detection\r\n");
            }
#endif
        }
        else
        {
            printf("Net Thread: Camera did not confirm obstacle, skipping\r\n");
        }
    }
}
