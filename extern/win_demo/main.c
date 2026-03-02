#include <stdio.h>
#include <windows.h>

/* FreeRTOS includes. */
#include "FreeRTOS.h"
#include "task.h"
#include "queue.h"
#include "semphr.h"

/* Task headers */
#include "task1.h"
#include "task2.h"
#include "task_server.h"

#include "lipkg.h"

/* Task priorities. */
#define mainTASK1_PRIORITY                    ( tskIDLE_PRIORITY + 2 )
#define mainTASK2_PRIORITY                    ( tskIDLE_PRIORITY + 3)
#define mainTASK_SERVER_PRIORITY              ( tskIDLE_PRIORITY + 1 )

/* Task stack sizes. */
#define mainTASK1_STACK_SIZE                  ( configMINIMAL_STACK_SIZE * 2 )
#define mainTASK2_STACK_SIZE                  ( configMINIMAL_STACK_SIZE * 2 )
#define mainTASK_SERVER_STACK_SIZE            ( configMINIMAL_STACK_SIZE * 4 )


/* Global variables */
volatile uint8_t g_rxBuffer1[sizeof(LiDARFrameTypeDef)] = { 0 };
volatile uint8_t g_rxBuffer2[sizeof(LiDARFrameTypeDef)] = { 0 };
TaskHandle_t xTask2Handle = NULL;
CRITICAL_SECTION g_csBuffer;

int main( void )
{
    /* Print a start message. */
    printf( "FreeRTOS Windows Demo Starting...\n" );

    /* Initialize critical section for buffer access */
    InitializeCriticalSection( &g_csBuffer );

    /* Create the tasks. */
    if( xTaskCreate( vTask1, "Task 1", mainTASK1_STACK_SIZE, NULL, mainTASK1_PRIORITY, NULL ) != pdPASS )
    {
        printf( "Error creating Task 1\n" );
        return 1;
    }

    if( xTaskCreate( vTask2, "Task 2", mainTASK2_STACK_SIZE, NULL, mainTASK2_PRIORITY, &xTask2Handle ) != pdPASS )
    {
        printf( "Error creating Task 2\n" );
        return 1;
    }

    if( xTaskCreate( vTaskServer, "Task Server", mainTASK_SERVER_STACK_SIZE, NULL, mainTASK_SERVER_PRIORITY, NULL ) != pdPASS )
    {
        printf( "Error creating Task Server\n" );
        return 1;
    }

    /* Start the scheduler. */
    printf( "Starting scheduler...\n" );
    vTaskStartScheduler();

    /* If all is well, the scheduler will now be running, and the following
    line will never be reached.  If the following line does execute, then
    there was insufficient FreeRTOS heap memory available for the idle and/or
    timer tasks to be created.  See the memory management section on the
    FreeRTOS web site for more details. */
    printf( "Scheduler failed to start\n" );
    for( ; ; )
    {
    }

    return 0;
}

/* Hook functions. */
void vApplicationIdleHook( void )
{
    /* This function is called on each cycle of the idle task.  In this case it does nothing useful, */
    /* other than report the amount of FreeRTOS heap that remains unallocated. */
}

void vApplicationMallocFailedHook( void )
{
    /* vApplicationMallocFailedHook() will only be called if
    configUSE_MALLOC_FAILED_HOOK is set to 1 in FreeRTOSConfig.h.  It is a hook
    function that will get called if a call to pvPortMalloc() fails. */
    taskDISABLE_INTERRUPTS();
    for( ; ; )
    {
    }
}

void vApplicationStackOverflowHook( TaskHandle_t pxTask, char *pcTaskName )
{
    ( void ) pcTaskName;
    ( void ) pxTask;

    /* vApplicationStackOverflowHook() will only be called if
    configCHECK_FOR_STACK_OVERFLOW is set to either 1 or 2.  See the comments in
    FreeRTOSConfig.h for more information. */
    taskDISABLE_INTERRUPTS();
    for( ; ; )
    {
    }
}

void vApplicationTickHook( void )
{
    /* This function will be called by each tick interrupt if
    configUSE_TICK_HOOK is set to 1 in FreeRTOSConfig.h.  User code can be
    added here, but the tick hook is called from an interrupt context, so
    code must not attempt to block, and only the interrupt safe FreeRTOS API
    functions can be used (those that end in FromISR()). */
}

/* Memory management functions. */
void vApplicationGetIdleTaskMemory( StaticTask_t **ppxIdleTaskTCBBuffer, StackType_t **ppxIdleTaskStackBuffer, configSTACK_DEPTH_TYPE *puxIdleTaskStackSize )
{
    static StaticTask_t xIdleTaskTCB;
    static StackType_t uxIdleTaskStack[ configMINIMAL_STACK_SIZE ];

    *ppxIdleTaskTCBBuffer = &xIdleTaskTCB;
    *ppxIdleTaskStackBuffer = uxIdleTaskStack;
    *puxIdleTaskStackSize = configMINIMAL_STACK_SIZE;
}

void vApplicationGetTimerTaskMemory( StaticTask_t **ppxTimerTaskTCBBuffer, StackType_t **ppxTimerTaskStackBuffer, configSTACK_DEPTH_TYPE *puxTimerTaskStackSize )
{
    static StaticTask_t xTimerTaskTCB;
    static StackType_t uxTimerTaskStack[ configTIMER_TASK_STACK_DEPTH ];

    *ppxTimerTaskTCBBuffer = &xTimerTaskTCB;
    *ppxTimerTaskStackBuffer = uxTimerTaskStack;
    *puxTimerTaskStackSize = configTIMER_TASK_STACK_DEPTH;
}