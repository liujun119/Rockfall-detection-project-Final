#ifndef TASK1_H
#define TASK1_H

#include <windows.h>
#include "FreeRTOS.h"
#include "task.h"

/* Serial port configuration */
#define COM_PORT "COM5"
#ifndef CBR_921600
#define CBR_921600 921600
#endif
#define BAUD_RATE CBR_921600
#define DATA_BITS 8
#define PARITY NOPARITY
#define STOP_BITS ONESTOPBIT

/* Function prototypes */
extern HANDLE OpenSerialPort( const char *portName );
extern void ConfigureSerialPort( HANDLE hSerial );
extern void CloseSerialPort( HANDLE hSerial );
extern void vTask1( void *pvParameters );

#endif /* TASK1_H */
