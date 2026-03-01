#include <stdio.h>
#include "lipkg.h"
#include "task1.h"

/* External variables */
extern volatile uint8_t g_rxBuffer1[];
extern volatile uint8_t g_rxBuffer2[];
extern volatile uint8_t g_currentBuffer;
extern TaskHandle_t xTask2Handle;
extern CRITICAL_SECTION g_csBuffer;

HANDLE OpenSerialPort(const char* portName)
{
	HANDLE hSerial = CreateFile(portName,
		GENERIC_READ | GENERIC_WRITE,
		0,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL | FILE_FLAG_OVERLAPPED,
		NULL);

	if (hSerial == INVALID_HANDLE_VALUE)
	{
		printf("Error opening serial port %s\n", portName);
		return INVALID_HANDLE_VALUE;
	}

	return hSerial;
}

void ConfigureSerialPort(HANDLE hSerial)
{
	DCB dcbSerialParams = { 0 };
	dcbSerialParams.DCBlength = sizeof(dcbSerialParams);

	if (!GetCommState(hSerial, &dcbSerialParams))
	{
		printf("Error getting serial port state\n");
		return;
	}

	dcbSerialParams.BaudRate = BAUD_RATE;
	dcbSerialParams.ByteSize = DATA_BITS;
	dcbSerialParams.Parity = PARITY;
	dcbSerialParams.StopBits = STOP_BITS;

	if (!SetCommState(hSerial, &dcbSerialParams))
	{
		printf("Error setting serial port state\n");
		return;
	}

	/* Set timeouts */
	COMMTIMEOUTS timeouts = { 0 };
	timeouts.ReadIntervalTimeout = 50;
	timeouts.ReadTotalTimeoutConstant = 50;
	timeouts.ReadTotalTimeoutMultiplier = 10;
	timeouts.WriteTotalTimeoutConstant = 50;
	timeouts.WriteTotalTimeoutMultiplier = 10;

	if (!SetCommTimeouts(hSerial, &timeouts))
	{
		printf("Error setting serial port timeouts\n");
		return;
	}
}

void CloseSerialPort(HANDLE hSerial)
{
	if (hSerial != INVALID_HANDLE_VALUE)
	{
		CloseHandle(hSerial);
	}
}

/* Process received byte and check for packet completion */
static int ProcessRxByte(uint8_t rxByte, volatile uint8_t* buffer, volatile uint32_t* bufferIndex)
{
	if (*bufferIndex < sizeof(LiDARFrameTypeDef))
	{
		if (*bufferIndex == 0 && rxByte != 0x54)/* Start byte found */
		{
			return 0;
		}

		buffer[(*bufferIndex)++] = rxByte;

		/* Check if we have enough data to process */
		if (*bufferIndex == sizeof(LiDARFrameTypeDef)) /* packet size */
		{
			if (buffer[0] == 0x54)
			{
				/* Check VerLen byte (should be 0x2C) */
				if (buffer[1] == 0x2C)
				{
					/* Notify Task 2 to process this buffer */
					if (xTask2Handle != NULL)
					{
						xTaskNotify(xTask2Handle, buffer, eSetValueWithOverwrite);
					}
					/* Reset buffer index to 0 for next packet */
					*bufferIndex = 0;

					//indicate to switch the buffer
					return 1;
				}
			}
		}
	}
	else
	{
		/* Buffer full, reset */
		*bufferIndex = 0;
	}

	return 0;
}

void vTask1(void* pvParameters)
{
	printf("size of LiDARFrameTypeDef: %d = 47\n", sizeof(LiDARFrameTypeDef));

	HANDLE hSerial;
	for (; ; )
	{
		hSerial = OpenSerialPort(COM_PORT);
		if (hSerial == INVALID_HANDLE_VALUE)
		{
			printf("Task 1: Failed to open serial port\n");
			vTaskDelay(pdMS_TO_TICKS(5000UL));
		}
		else
		{
			break;
		}
	}


	ConfigureSerialPort(hSerial);
	printf("Task 1: Serial port configured successfully\n");

	DWORD bytesRead;
	uint8_t rxByte;
	OVERLAPPED overlapped = { 0 };
	overlapped.hEvent = CreateEvent(NULL, TRUE, FALSE, NULL);
	volatile uint32_t buffer1Index;
	volatile uint32_t buffer2Index;

	volatile uint8_t g_currentBuffer = 0; /* 0: using buffer 1, 1: using buffer 2 */

	uint32_t byteCount = 0;
	for (; ; )
	{
		/* Read one byte at a time */
		if (ReadFile(hSerial, &rxByte, 1, &bytesRead, &overlapped))
		{
			/* Read completed immediately */
		}
		else
		{
			if (GetLastError() != ERROR_IO_PENDING)
			{
				/* Error occurred */
				vTaskDelay(pdMS_TO_TICKS(1UL));
				continue;
			}

			/* Wait for read to complete */
			if (WaitForSingleObject(overlapped.hEvent, 10) == WAIT_OBJECT_0)
			{
				GetOverlappedResult(hSerial, &overlapped, &bytesRead, FALSE);
			}
			else
			{
				/* Read timed out */
				vTaskDelay(pdMS_TO_TICKS(1UL));
				continue;
			}
		}

		if (bytesRead > 0)
		{
			byteCount++;

			EnterCriticalSection(&g_csBuffer);

			/* Write to current buffer */
			if (g_currentBuffer == 0)
			{
				int switchFlag = ProcessRxByte(rxByte, (uint8_t*)g_rxBuffer1, &buffer1Index);
				if (switchFlag == 1)
				{
					g_currentBuffer = 1;
				}
			}
			else
			{
				int switchFlag = ProcessRxByte(rxByte, (uint8_t*)g_rxBuffer2, &buffer2Index);
				if (switchFlag == 1)
				{
					g_currentBuffer = 0;
				}
			}

			LeaveCriticalSection(&g_csBuffer);
		}

		/* Small delay to prevent CPU usage */
		vTaskDelay(pdMS_TO_TICKS(1UL));
	}
}
