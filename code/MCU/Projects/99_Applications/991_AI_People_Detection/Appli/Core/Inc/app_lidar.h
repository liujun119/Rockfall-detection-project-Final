#ifndef __APP_LIDAR_H__
#define __APP_LIDAR_H__

#ifdef __cplusplus
extern "C" {
#endif

#include <stdint.h>
#include "tx_api.h"

extern TX_SEMAPHORE lidar_data_ready;

void app_lidar_process(void);

#ifdef __cplusplus
}
#endif

#endif /* __APP_LIDAR_H__ */