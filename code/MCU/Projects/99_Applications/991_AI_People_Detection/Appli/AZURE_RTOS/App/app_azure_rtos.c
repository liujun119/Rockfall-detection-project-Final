#include "app_azure_rtos.h"
#include "app_azure_rtos_config.h"
#include "main.h"

#if (USE_STATIC_ALLOCATION == 1)
__ALIGN_BEGIN static UCHAR tx_byte_pool_buffer[TX_APP_MEM_POOL_SIZE] __ALIGN_END;
static TX_BYTE_POOL tx_app_byte_pool;
__ALIGN_BEGIN static UCHAR nx_byte_pool_buffer[NX_APP_MEM_POOL_SIZE] __attribute__((section(".NetXPoolSection"))) __ALIGN_END;
static TX_BYTE_POOL nx_app_byte_pool;
#endif

extern UINT app_net_init(VOID *memory_ptr);

UINT app_azure_rtos_init_net(void)
{
#if (USE_STATIC_ALLOCATION == 1)
    UINT status = TX_SUCCESS;
    VOID *memory_ptr;

    if (tx_byte_pool_create(&nx_app_byte_pool, "NetXDuo App Memory Pool", nx_byte_pool_buffer, NX_APP_MEM_POOL_SIZE) != TX_SUCCESS)
    {
        return TX_POOL_ERROR;
    }

    memory_ptr = (VOID *)&nx_app_byte_pool;
    status = app_net_init(memory_ptr);
    if (status != TX_SUCCESS)
    {
        return status;
    }
#endif
    return TX_SUCCESS;
}
