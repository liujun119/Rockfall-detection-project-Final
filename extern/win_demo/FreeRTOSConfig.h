#ifndef FREERTOS_CONFIG_H
#define FREERTOS_CONFIG_H

#include <stdint.h>

/* Ensure definitions are only used by the compiler, and not by the assembler. */
#if defined( __ICCARM__ ) || defined( __CC_ARM ) || defined( __GNUC__ ) || defined( _MSC_VER )

/* Hardware specifics. */
#define configCPU_CLOCK_HZ                    ( 100000000UL )
#define configTICK_RATE_HZ                    ( 1000UL )

/* Memory management. */
#define configSUPPORT_STATIC_ALLOCATION       ( 1 )
#define configSUPPORT_DYNAMIC_ALLOCATION      ( 1 )
#define configTOTAL_HEAP_SIZE                 ( ( size_t ) ( 1024 * 1024 ) )
#define configMINIMAL_STACK_SIZE              ( ( unsigned short ) 128 )

/* Tick type. */
#define configUSE_16_BIT_TICKS                ( 0 )

/* Task priorities. */
#define configMAX_PRIORITIES                  ( 5 )

/* Task stack limits. */
#define configSTACK_DEPTH_TYPE                uint16_t

/* Queue management. */
#define configQUEUE_REGISTRY_SIZE             10

/* Timer management. */
#define configUSE_TIMERS                      1
#define configTIMER_TASK_PRIORITY             ( 2 )
#define configTIMER_QUEUE_LENGTH              10
#define configTIMER_TASK_STACK_DEPTH          ( configMINIMAL_STACK_SIZE * 2 )

/* Idle task configuration. */
#define configUSE_IDLE_HOOK                   0
#define configUSE_TICK_HOOK                   0

/* Preemption configuration. */
#define configUSE_PREEMPTION                  1
#define configUSE_TIME_SLICING                1

/* Synchronization primitives. */
#define configUSE_MUTEXES                     1
#define configUSE_RECURSIVE_MUTEXES           1
#define configUSE_COUNTING_SEMAPHORES         1
#define configUSE_BINARY_SEMAPHORES           1
#define configUSE_TIMED_SEMPHORES             1

/* Event groups. */
#define configUSE_EVENT_GROUPS                1

/* Stream and message buffers. */
#define configUSE_STREAM_BUFFERS              1
#define configUSE_MESSAGE_BUFFERS             1

/* Include specific API functions. */
#define INCLUDE_xTaskDelayUntil               1
#define INCLUDE_vTaskDelay                    1

/* Co-routines. */
#define configUSE_CO_ROUTINES                 0
#define configMAX_CO_ROUTINE_PRIORITIES       ( 2 )

/* Software timer. */
#define configUSE_TIMERS                      1

/* Stack overflow detection. */
#define configCHECK_FOR_STACK_OVERFLOW        2

/* Hook functions. */
#define configUSE_IDLE_HOOK                   0
#define configUSE_TICK_HOOK                   0
#define configUSE_MALLOC_FAILED_HOOK          0

/* Run time stats. */
#define configGENERATE_RUN_TIME_STATS         0

/* Debugging. */
#define configUSE_TRACE_FACILITY              1
#define configUSE_STATS_FORMATTING_FUNCTIONS  1

/* Tickless idle. */
#define configUSE_TICKLESS_IDLE               0

/* Windows-specific configuration. */
#define configPRIO_BITS    4

/* The lowest interrupt priority that can be used in a call to a "set priority"
function. */
#define configLIBRARY_LOWEST_INTERRUPT_PRIORITY     0xf

/* The highest interrupt priority that can be used by any interrupt service
routine that makes calls to interrupt safe FreeRTOS API functions.  DO NOT CALL
INTERRUPT SAFE FREERTOS API FUNCTIONS FROM ANY INTERRUPT THAT HAS A HIGHER
PRIORITY THAN THIS! (higher priorities are lower numeric values. */
#define configLIBRARY_MAX_SYSCALL_INTERRUPT_PRIORITY    5

/* Interrupt priorities used by the kernel port layer itself.  These are generic
to all Cortex-M ports, and do not rely on any particular library functions. */
#define configKERNEL_INTERRUPT_PRIORITY         ( configLIBRARY_LOWEST_INTERRUPT_PRIORITY << (8 - configPRIO_BITS) )
/* !!!! configMAX_SYSCALL_INTERRUPT_PRIORITY must not be set to zero !!!!
See http://www.FreeRTOS.org/RTOS-Cortex-M3-M4.html. */
#define configMAX_SYSCALL_INTERRUPT_PRIORITY    ( configLIBRARY_MAX_SYSCALL_INTERRUPT_PRIORITY << (8 - configPRIO_BITS) )

/* Define to trap errors during development. */
#define configASSERT( x ) if( ( x ) == 0 ) { taskDISABLE_INTERRUPTS(); for( ;; ); }

/* Include header file for MSVC. */
#ifdef _MSC_VER
#include <windows.h>
#endif

#endif /* __ICCARM__ || __CC_ARM || __GNUC__ || _MSC_VER */

#endif /* FREERTOS_CONFIG_H */