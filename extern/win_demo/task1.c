#include <stdio.h>
#include "task1.h"

/* External variables */
extern volatile uint8_t g_rxBuffer1[];
extern volatile uint8_t g_rxBuffer2[];
extern volatile uint32_t g_buffer1Index;
extern volatile uint32_t g_buffer2Index;
extern volatile uint8_t g_currentBuffer;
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
                                 FILE_ATTRIBUTE_NORMAL | FILE_FLAG_OVERLAPPED,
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

/* Process received byte and check for packet completion */
static void ProcessRxByte( uint8_t rxByte, volatile uint8_t *buffer, volatile uint32_t *bufferIndex, volatile uint8_t *currentBuffer, uint8_t bufferNumber )
{
    if( *bufferIndex < MAX_BUFFER_SIZE )
    {
        buffer[(*bufferIndex)++] = rxByte;
        
        /* Check if we have enough data to process */
        if( *bufferIndex >= 47 ) /* Minimum packet size */
        {
            /* Search for start byte 0x54 */
            for( uint32_t i = 0; i <= *bufferIndex - 47; i++ )
            {
                if( buffer[i] == 0x54 ) /* Start byte found */
                {
                    /* Check VerLen byte (should be 0x2C) */
                    if( buffer[i + 1] == 0x2C )
                    {
                        /* Switch to the other buffer */
                        *currentBuffer = (bufferNumber == 1) ? 1 : 0;
                        /* Notify Task 2 to process this buffer */
                        if( xTask2Handle != NULL )
                        {
                            xTaskNotify( xTask2Handle, bufferNumber, eSetValueWithOverwrite );
                        }
                        /* Reset buffer index to 0 for next packet */
                        *bufferIndex = 0;
                        break;
                    }
                }
            }
        }
    }
    else
    {
        /* Buffer full, reset */
        *bufferIndex = 0;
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
    OVERLAPPED overlapped = { 0 };
    overlapped.hEvent = CreateEvent( NULL, TRUE, FALSE, NULL );

    uint32_t byteCount = 0;
    for( ; ; )
    {
        /* Read one byte at a time */
        if( ReadFile( hSerial, &rxByte, 1, &bytesRead, &overlapped ) )
        {
            /* Read completed immediately */
        }
        else
        {
            if( GetLastError() != ERROR_IO_PENDING )
            {
                /* Error occurred */
                vTaskDelay( pdMS_TO_TICKS( 1UL ) );
                continue;
            }
            
            /* Wait for read to complete */
            if( WaitForSingleObject( overlapped.hEvent, 10 ) == WAIT_OBJECT_0 )
            {
                GetOverlappedResult( hSerial, &overlapped, &bytesRead, FALSE );
            }
            else
            {
                /* Read timed out */
                vTaskDelay( pdMS_TO_TICKS( 1UL ) );
                continue;
            }
        }
        
        if( bytesRead > 0 )
        {
            byteCount++;
            
            EnterCriticalSection( &g_csBuffer );
            
            /* Write to current buffer */
            if( g_currentBuffer == 0 )
            {
                ProcessRxByte( rxByte, (uint8_t*)g_rxBuffer1, &g_buffer1Index, &g_currentBuffer, 1 );
            }
            else
            {
                ProcessRxByte( rxByte, (uint8_t*)g_rxBuffer2, &g_buffer2Index, &g_currentBuffer, 2 );
            }
            
            LeaveCriticalSection( &g_csBuffer );
        }
        
        /* Small delay to prevent CPU usage */
        vTaskDelay( pdMS_TO_TICKS( 1UL ) );
    }
}
