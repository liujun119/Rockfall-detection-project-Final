#ifndef APP_AZURE_RTOS_H
#define APP_AZURE_RTOS_H

#include "tx_api.h"

VOID tx_application_define(VOID *first_unused_memory);
UINT app_azure_rtos_init_net(void);

#endif