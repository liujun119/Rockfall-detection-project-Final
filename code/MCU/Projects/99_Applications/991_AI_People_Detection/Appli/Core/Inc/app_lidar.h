#ifndef __APP_LIDAR_H__
#define __APP_LIDAR_H__

#ifdef __cplusplus
extern "C" {
#endif

#include <stdint.h>
#include "tx_api.h"

extern TX_SEMAPHORE lidar_data_ready;

typedef struct {
    float distance;
    float angle_deg;
    float width_deg;
    float height_cm;
    uint8_t intensity;
} app_lidar_obstacle_t;

extern TX_SEMAPHORE obstacle_detected_semaphore;
extern TX_MUTEX obstacle_mutex;
extern app_lidar_obstacle_t detected_obstacle;

void app_lidar_process(void);
void app_lidar_detect_obstacle(void);

#ifdef __cplusplus
}
#endif

#endif /* __APP_LIDAR_H__ */