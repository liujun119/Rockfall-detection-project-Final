#include "lipkg.h"
#include "task2.h"

/* External variables */
extern volatile uint8_t g_rxBuffer1[];
extern volatile uint8_t g_rxBuffer2[];


void vTask2( void *pvParameters )
{
    for( ; ; )
    {
        /* Wait for notification from Task 1 */
        uint32_t notificationValue = 0;
        xTaskNotifyWait( 0, ULONG_MAX, &notificationValue, portMAX_DELAY );

        uint8_t* buffer = (uint8_t*)notificationValue;

        /* Process data based on notification value */
        ParseData(buffer);
    }
}
