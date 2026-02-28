#ifndef TASK2_H
#define TASK2_H

#include "FreeRTOS.h"
#include "task.h"

/* Function prototypes */
extern void ParseData( uint8_t *data, uint32_t length );
extern void vTask2( void *pvParameters );

#endif /* TASK2_H */
