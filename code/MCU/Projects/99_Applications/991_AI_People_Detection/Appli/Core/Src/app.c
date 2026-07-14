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
#include "IPL_resize.h"
#include "stm32n6xx_hal_jpeg.h"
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

static uint8_t serial_resized_buffer[SERIAL_IMAGE_WIDTH * SERIAL_IMAGE_HEIGHT * SERIAL_IMAGE_BPP] __attribute__((aligned(32))) __attribute__((section(".EXTRAM")));
static uint8_t serial_jpeg_buffer[32 * 1024] __attribute__((aligned(32))) __attribute__((section(".EXTRAM")));
static uint32_t serial_jpeg_size = 0;
static uint8_t jpeg_encode_done = 0;

extern JPEG_HandleTypeDef hjpeg;

void HAL_JPEG_EncodeCpltCallback(JPEG_HandleTypeDef *hjpeg);
void HAL_JPEG_ErrorCallback(JPEG_HandleTypeDef *hjpeg);
static uint32_t app_serial_rgb565_to_yuv420(const uint8_t *rgb565_data, uint8_t *yuv420_data, uint16_t width, uint16_t height);
static uint32_t app_serial_encode_jpeg(const uint8_t *rgb565_data, uint16_t width, uint16_t height, uint8_t quality);
static void app_serial_report_detection(app_lidar_obstacle_t *obstacle, int nb_detect, od_pp_outBuffer_t *detects);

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

void HAL_JPEG_EncodeCpltCallback(JPEG_HandleTypeDef *hjpeg)
{
    serial_jpeg_size = hjpeg->JpegOutCount;
    jpeg_encode_done = 1;
}

void HAL_JPEG_ErrorCallback(JPEG_HandleTypeDef *hjpeg)
{
    jpeg_encode_done = 1;
    serial_jpeg_size = 0;
}

static uint32_t app_serial_rgb565_to_yuv420(const uint8_t *rgb565_data, uint8_t *yuv420_data, uint16_t width, uint16_t height)
{
    uint32_t y_size = width * height;
    uint32_t uv_size = width * height / 4;
    uint8_t *y_data = yuv420_data;
    uint8_t *u_data = yuv420_data + y_size;
    uint8_t *v_data = yuv420_data + y_size + uv_size;
    
    uint32_t y_idx = 0, uv_idx = 0;
    
    for (uint16_t y = 0; y < height; y += 2)
    {
        for (uint16_t x = 0; x < width; x += 2)
        {
            uint32_t r_sum = 0, g_sum = 0, b_sum = 0;
            uint8_t pixel_count = 0;
            
            for (uint8_t dy = 0; dy < 2 && y + dy < height; dy++)
            {
                for (uint8_t dx = 0; dx < 2 && x + dx < width; dx++)
                {
                    uint32_t idx = ((y + dy) * width + (x + dx)) * 2;
                    uint16_t rgb565 = (rgb565_data[idx] << 8) | rgb565_data[idx + 1];
                    
                    uint8_t r = ((rgb565 >> 11) & 0x1F) << 3;
                    uint8_t g = ((rgb565 >> 5) & 0x3F) << 2;
                    uint8_t b = (rgb565 & 0x1F) << 3;
                    
                    r_sum += r;
                    g_sum += g;
                    b_sum += b;
                    
                    int32_t y_val = (int32_t)(0.299 * r + 0.587 * g + 0.114 * b);
                    y_data[y_idx++] = (y_val < 0) ? 0 : (y_val > 255) ? 255 : y_val;
                    
                    pixel_count++;
                }
            }
            
            if (pixel_count > 0)
            {
                r_sum /= pixel_count;
                g_sum /= pixel_count;
                b_sum /= pixel_count;
                
                int32_t u_val = (int32_t)(-0.147 * r_sum - 0.289 * g_sum + 0.436 * b_sum) + 128;
                int32_t v_val = (int32_t)(0.615 * r_sum - 0.515 * g_sum - 0.100 * b_sum) + 128;
                
                u_data[uv_idx] = (u_val < 0) ? 0 : (u_val > 255) ? 255 : u_val;
                v_data[uv_idx] = (v_val < 0) ? 0 : (v_val > 255) ? 255 : v_val;
                uv_idx++;
            }
        }
    }
    
    return y_size + uv_size * 2;
}

static uint32_t app_serial_encode_jpeg(const uint8_t *rgb565_data, uint16_t width, uint16_t height, uint8_t quality)
{
    static uint8_t yuv420_buffer[SERIAL_IMAGE_WIDTH * SERIAL_IMAGE_HEIGHT * 3 / 2] __attribute__((aligned(32))) __attribute__((section(".EXTRAM")));
    uint32_t yuv_size;
    JPEG_ConfTypeDef jpeg_conf;
    
    yuv_size = app_serial_rgb565_to_yuv420(rgb565_data, yuv420_buffer, width, height);
    
    jpeg_conf.ImageWidth = width;
    jpeg_conf.ImageHeight = height;
    jpeg_conf.ColorSpace = JPEG_YCBCR_COLORSPACE;
    jpeg_conf.ChromaSubsampling = JPEG_420_SUBSAMPLING;
    jpeg_conf.ImageQuality = quality;
    
    jpeg_encode_done = 0;
    serial_jpeg_size = 0;
    
    HAL_JPEG_ConfigEncoding(&hjpeg, &jpeg_conf);
    
    HAL_JPEG_Encode(&hjpeg, yuv420_buffer, yuv_size, serial_jpeg_buffer, sizeof(serial_jpeg_buffer), 1000);
    
    while (!jpeg_encode_done)
    {
        tx_thread_sleep(1);
    }
    
    return serial_jpeg_size;
}

static void app_serial_report_detection(app_lidar_obstacle_t *obstacle, int nb_detect, od_pp_outBuffer_t *detects)
{
    uint8_t *image_buffer = app_lcd_get_bg_buffer();
    uint32_t severity = (obstacle->distance < 1000) ? 3 : (obstacle->distance < 2000) ? 2 : 1;
    
    IPL_resize_nearest_iu8ou8(image_buffer, serial_resized_buffer, 
                               LCD_BG_WIDTH, LCD_BG_HEIGHT, SERIAL_IMAGE_BPP,
                               SERIAL_IMAGE_WIDTH, SERIAL_IMAGE_HEIGHT);
    
    uint32_t jpeg_size = app_serial_encode_jpeg(serial_resized_buffer, SERIAL_IMAGE_WIDTH, SERIAL_IMAGE_HEIGHT, 50);
    
    printf("RFD|01|%lu|%lu|%.1f|%.1f|%.1f|%lu|%lu\r\n",
           HAL_GetTick(),
           obstacle->distance,
           obstacle->angle_deg,
           obstacle->width_deg,
           obstacle->height_cm,
           severity,
           jpeg_size);
    
    for (uint32_t i = 0; i < jpeg_size; i++)
    {
        printf("%c", serial_jpeg_buffer[i]);
    }
    
    printf("\r\n");
    
    printf("Serial report: distance=%lum, severity=%lu, jpeg_size=%lu bytes\r\n", 
           obstacle->distance, severity, jpeg_size);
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

static VOID app_net_thread_entry(unsigned long id)
{
    printf("Net Thread: Starting network thread\r\n");
    
#if APP_TEST_MODE == APP_TEST_MODE_NETWORK
    app_net_register_command_callback(app_net_command_handler);
    
    printf("Net Thread: Command handler registered\r\n");
#endif
    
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
#if APP_TEST_MODE == APP_TEST_MODE_NETWORK
            printf("Net Thread: Camera confirmed obstacle, reporting...\r\n");
            
            app_net_detection_t detection;
            detection.event_time = HAL_GetTick();
            detection.severity = (obstacle.distance < 1000) ? 3 : (obstacle.distance < 2000) ? 2 : 1;
            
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
#elif APP_TEST_MODE == APP_TEST_MODE_SERIAL
            printf("Serial Thread: Camera confirmed obstacle, reporting via serial...\r\n");
            
            app_serial_report_detection(&obstacle, nb_detect, detect_copy);
            
            printf("Serial Thread: Report sent via serial port\r\n");
#endif
        }
        else
        {
            printf("Net Thread: Camera did not confirm obstacle, skipping\r\n");
        }
    }
}
