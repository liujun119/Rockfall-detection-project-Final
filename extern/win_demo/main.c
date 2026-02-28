#include <stdio.h>
#include <windows.h>

/* FreeRTOS includes. */
#include "FreeRTOS.h"
#include "task.h"
#include "queue.h"
#include "semphr.h"

/* Task priorities. */
#define mainTASK1_PRIORITY                    ( tskIDLE_PRIORITY + 1 )
#define mainTASK2_PRIORITY                    ( tskIDLE_PRIORITY + 2 )

/* Task stack sizes. */
#define mainTASK1_STACK_SIZE                  ( configMINIMAL_STACK_SIZE )
#define mainTASK2_STACK_SIZE                  ( configMINIMAL_STACK_SIZE )

/* Function prototypes. */
static void vTask1( void *pvParameters );
static void vTask2( void *pvParameters );

int main( void )
{
    /* Print a start message. */
    printf( "FreeRTOS Windows Demo Starting...\n" );

    /* Create the tasks. */
    if( xTaskCreate( vTask1, "Task 1", mainTASK1_STACK_SIZE, NULL, mainTASK1_PRIORITY, NULL ) != pdPASS )
    {
        printf( "Error creating Task 1\n" );
        return 1;
    }

    if( xTaskCreate( vTask2, "Task 2", mainTASK2_STACK_SIZE, NULL, mainTASK2_PRIORITY, NULL ) != pdPASS )
    {
        printf( "Error creating Task 2\n" );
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

static void vTask1( void *pvParameters )
{
    for( ; ; )
    {
        /* Wait for 1 second. */
        vTaskDelay( pdMS_TO_TICKS( 1000UL ) );

        /* Print out a message. */
        printf( "Task 1 is running\n" );
    }
}

static void vTask2( void *pvParameters )
{
    for( ; ; )
    {
        /* Wait for 2 seconds. */
        vTaskDelay( pdMS_TO_TICKS( 2000UL ) );

        /* Print out a message. */
        printf( "Task 2 is running\n" );
    }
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