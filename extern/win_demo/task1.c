#include <stdio.h>
#include "task1.h"

/* External variables */
extern volatile uint8_t g_rxBuffer[];
extern volatile uint32_t g_bufferIndex;
extern volatile uint8_t g_isProcessing;
extern TaskHandle_t xTask2Handle;
extern CRITICAL_SECTION g_csBuffer;

/* Data buffer configuration */
#define MAX_BUFFER_SIZE 4096

HANDLE OpenSerialPort( const char *portName )
{
    HANDLE hSerial = CreateFile( portName,
                                 GENERIC_READ | GENERIC_WRITE,
                                 0,
                                 NULL,
                                 OPEN_EXISTING,
                                 FILE_ATTRIBUTE_NORMAL,
                                 NULL );

    if( hSerial == INVALID_HANDLE_VALUE )
    {
        printf( "Error opening serial port %s\n", portName );
        return INVALID_HANDLE_VALUE;
    }

    return hSerial;
}

void ConfigureSerialPort( HANDLE hSerial )
{
    DCB dcbSerialParams = { 0 };
    dcbSerialParams.DCBlength = sizeof( dcbSerialParams );

    if( !GetCommState( hSerial, &dcbSerialParams ) )
    {
        printf( "Error getting serial port state\n" );
        return;
    }

    dcbSerialParams.BaudRate = BAUD_RATE;
    dcbSerialParams.ByteSize = DATA_BITS;
    dcbSerialParams.Parity = PARITY;
    dcbSerialParams.StopBits = STOP_BITS;

    if( !SetCommState( hSerial, &dcbSerialParams ) )
    {
        printf( "Error setting serial port state\n" );
        return;
    }

    /* Set timeouts */
    COMMTIMEOUTS timeouts = { 0 };
    timeouts.ReadIntervalTimeout = 50;
    timeouts.ReadTotalTimeoutConstant = 50;
    timeouts.ReadTotalTimeoutMultiplier = 10;
    timeouts.WriteTotalTimeoutConstant = 50;
    timeouts.WriteTotalTimeoutMultiplier = 10;

    if( !SetCommTimeouts( hSerial, &timeouts ) )
    {
        printf( "Error setting serial port timeouts\n" );
        return;
    }
}

void CloseSerialPort( HANDLE hSerial )
{
    if( hSerial != INVALID_HANDLE_VALUE )
    {
        CloseHandle( hSerial );
    }
}

void vTask1( void *pvParameters )
{
    HANDLE hSerial = OpenSerialPort( COM_PORT );
    if( hSerial == INVALID_HANDLE_VALUE )
    {
        printf( "Task 1: Failed to open serial port\n" );
        for( ; ; )
        {
            vTaskDelay( pdMS_TO_TICKS( 1000UL ) );
        }
    }

    ConfigureSerialPort( hSerial );
    printf( "Task 1: Serial port configured successfully\n" );

    DWORD bytesRead;
    uint8_t rxByte;

    for( ; ; )
    {
        /* Read one byte at a time */
        if( ReadFile( hSerial, &rxByte, 1, &bytesRead, NULL ) && bytesRead > 0 )
        {
            /* Check if Task 2 is processing data */
            EnterCriticalSection( &g_csBuffer );
            if( !g_isProcessing && g_bufferIndex < MAX_BUFFER_SIZE )
            {
                g_rxBuffer[g_bufferIndex++] = rxByte;
                
                /* Debug: print every 100 bytes or when start byte is found */
                if( rxByte == 0x54 )
                {
                    printf( "Task 1: Found start byte 0x54 at index %d\n", g_bufferIndex-1 );
                }
                
                /* Check for packet completion */
                if( g_bufferIndex >= 42 ) /* Minimum packet size */
                {
                    /* Check if we have a complete packet */
                    uint32_t packetStart = g_bufferIndex - 42;
                    if( g_rxBuffer[packetStart] == 0x54 ) /* Start byte */
                    {
                        printf( "Task 1: Complete packet found, notifying Task 2\n" );
                        /* Set processing flag */
                        g_isProcessing = 1;
                        /* Notify Task 2 */
                        if( xTask2Handle != NULL )
                        {
                            xTaskNotify( xTask2Handle, 0, eNoAction );
                        }
                    }
                }
            }
            else if( g_isProcessing )
            {
                printf( "Task 1: Task 2 is processing, skipping data\n" );
            }
            else
            {
                printf( "Task 1: Buffer full, resetting\n" );
                g_bufferIndex = 0;
            }
            LeaveCriticalSection( &g_csBuffer );
        }
        
        /* Small delay to prevent CPU usage */
        vTaskDelay( pdMS_TO_TICKS( 1UL ) );
    }
}
