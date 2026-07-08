#ifndef __APP_NET_H
#define __APP_NET_H

#include "stm32n6xx_hal.h"
#include "tx_api.h"

#define NET_SERVER_IP        IP_ADDRESS(8, 137, 167, 163)
#define NET_SERVER_PORT      8000
#define NET_DEVICE_ID        994156
#define NET_DEVICE_PINCODE   "27595831"

#define NET_HEARTBEAT_INTERVAL_MS  10000
#define NET_RECONNECT_INTERVAL_MS  5000

//#define NET_USE_DHCP

#ifndef NET_USE_DHCP
#define NET_LOCAL_IP         IP_ADDRESS(192, 168, 2, 100)
#define NET_LOCAL_MASK       IP_ADDRESS(255, 255, 255, 0)
#define NET_LOCAL_GATEWAY    IP_ADDRESS(192, 168, 2, 1)
#endif

#define NET_TOKEN_SIZE       256
#define NET_RESPONSE_SIZE    512
#define NET_POST_DATA_SIZE   512
#define NET_URL_SIZE         128

typedef struct {
    char railway_location[64];
    char railway_direction[16];
    float distance_from_reference;
    float left_boundary_distance;
    float left_boundary_angle;
    float right_boundary_distance;
    float right_boundary_angle;
} app_net_device_config_t;

typedef struct {
    uint32_t event_time;
    int severity;
    char description[128];
    char image_ids[64];
} app_net_detection_t;

typedef void (*app_net_command_callback_t)(const char* command);

typedef struct {
    char device_token[NET_TOKEN_SIZE];
    int is_connected;
    app_net_device_config_t config;
    app_net_command_callback_t cmd_callback;
    
    TX_SEMAPHORE connect_semaphore;
    TX_MUTEX lock;
    
    int post_detection_pending;
    app_net_detection_t pending_detection;
} app_net_context_t;

extern app_net_context_t net_context;

UINT app_net_init(VOID *memory_ptr);
int app_net_connect(void);
int app_net_send_heartbeat(void);
int app_net_get_commands(void);
int app_net_post_detection(app_net_detection_t* detection);
int app_net_upload_image(int event_id, const uint8_t* image_data, uint32_t image_size);
int app_net_upload_image_rgb565(int event_id, const uint8_t* image_data, uint32_t image_size, uint16_t width, uint16_t height);
void app_net_register_command_callback(app_net_command_callback_t callback);

#endif