#include <stdio.h>
#include <windows.h>
#include <wininet.h>
#include <string.h>

#include "FreeRTOS.h"
#include "task.h"

#include "task_server.h"

#pragma comment(lib, "wininet.lib")

// Server configuration
#define SERVER_URL "http://localhost:8000"

// Device information
#define DEVICE_ID 220865
#define DEVICE_PINCODE "dd53fdca"

// Global variables
char deviceToken[256] = {0};
int isConnected = 0;

// HTTP POST request function
int httpPost(const char* url, const char* postData, const char* token, char* response, int responseSize)
{
    HINTERNET hInternet = NULL;
    HINTERNET hConnect = NULL;
    HINTERNET hRequest = NULL;
    int success = 0;

    // Initialize WinINet
    hInternet = InternetOpen("WinDemo", INTERNET_OPEN_TYPE_DIRECT, NULL, NULL, 0);
    if (hInternet == NULL)
    {
        printf("InternetOpen failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Connect to server
    hConnect = InternetConnect(hInternet, "localhost", 8000, NULL, NULL, INTERNET_SERVICE_HTTP, 0, 0);
    if (hConnect == NULL)
    {
        printf("InternetConnect failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Create HTTP request
    hRequest = HttpOpenRequest(hConnect, "POST", url, NULL, NULL, NULL, INTERNET_FLAG_RELOAD, 0);
    if (hRequest == NULL)
    {
        printf("HttpOpenRequest failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Set request headers
    char headers[512];
    if (token && strlen(token) > 0)
    {
        sprintf(headers, "Content-Type: application/x-www-form-urlencoded\r\nAuthorization: Bearer %s\r\n", token);
    }
    else
    {
        sprintf(headers, "Content-Type: application/x-www-form-urlencoded\r\n");
    }
    if (!HttpAddRequestHeaders(hRequest, headers, strlen(headers), HTTP_ADDREQ_FLAG_REPLACE))
    {
        printf("HttpAddRequestHeaders failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Send request
    if (!HttpSendRequest(hRequest, NULL, 0, (LPVOID)postData, strlen(postData)))
    {
        printf("HttpSendRequest failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Read response
    DWORD bytesRead;
    char buffer[1024];
    int totalRead = 0;

    while (InternetReadFile(hRequest, buffer, sizeof(buffer) - 1, &bytesRead) && bytesRead > 0)
    {
        buffer[bytesRead] = '\0';
        if (totalRead + bytesRead < responseSize)
        {
            strcat(response, buffer);
            totalRead += bytesRead;
        }
        else
        {
            break;
        }
    }

    success = 1;

cleanup:
    if (hRequest) InternetCloseHandle(hRequest);
    if (hConnect) InternetCloseHandle(hConnect);
    if (hInternet) InternetCloseHandle(hInternet);

    return success;
}

// HTTP GET request function
int httpGet(const char* url, const char* token, char* response, int responseSize)
{
    HINTERNET hInternet = NULL;
    HINTERNET hConnect = NULL;
    HINTERNET hRequest = NULL;
    int success = 0;

    // Initialize WinINet
    hInternet = InternetOpen("WinDemo", INTERNET_OPEN_TYPE_DIRECT, NULL, NULL, 0);
    if (hInternet == NULL)
    {
        printf("InternetOpen failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Connect to server
    hConnect = InternetConnect(hInternet, "localhost", 8000, NULL, NULL, INTERNET_SERVICE_HTTP, 0, 0);
    if (hConnect == NULL)
    {
        printf("InternetConnect failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Create HTTP request
    hRequest = HttpOpenRequest(hConnect, "GET", url, NULL, NULL, NULL, INTERNET_FLAG_RELOAD, 0);
    if (hRequest == NULL)
    {
        printf("HttpOpenRequest failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Set request headers
    char headers[256];
    sprintf(headers, "Authorization: Bearer %s\r\n", token);
    if (!HttpAddRequestHeaders(hRequest, headers, strlen(headers), HTTP_ADDREQ_FLAG_REPLACE))
    {
        printf("HttpAddRequestHeaders failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Send request
    if (!HttpSendRequest(hRequest, NULL, 0, NULL, 0))
    {
        printf("HttpSendRequest failed: %d\n", GetLastError());
        goto cleanup;
    }

    // Read response
    DWORD bytesRead;
    char buffer[1024];
    int totalRead = 0;

    while (InternetReadFile(hRequest, buffer, sizeof(buffer) - 1, &bytesRead) && bytesRead > 0)
    {
        buffer[bytesRead] = '\0';
        if (totalRead + bytesRead < responseSize)
        {
            strcat(response, buffer);
            totalRead += bytesRead;
        }
        else
        {
            break;
        }
    }

    success = 1;

cleanup:
    if (hRequest) InternetCloseHandle(hRequest);
    if (hConnect) InternetCloseHandle(hConnect);
    if (hInternet) InternetCloseHandle(hInternet);

    return success;
}

// Connect to server
int connectToServer(void)
{
    char url[] = "/api/mcu/devices/connect";
    char postData[256];
    char response[512] = {0};

    // Build request data
    sprintf(postData, "device_id=%d&device_pincode=%s", DEVICE_ID, DEVICE_PINCODE);

    // Send request (no token needed for connect)
    if (httpPost(url, postData, NULL, response, sizeof(response)))
    {
        // Parse response
        char* token = strtok(response, "|");
        if (token)
        {
            strcpy(deviceToken, token);
            printf("Device connected successfully, got device token: %s\n", deviceToken);
            
            // Parse device configuration
            char* railwayLocation = strtok(NULL, "|");
            char* railwayDirection = strtok(NULL, "|");
            char* distanceFromReference = strtok(NULL, "|");
            char* leftBoundaryDistance = strtok(NULL, "|");
            char* leftBoundaryAngle = strtok(NULL, "|");
            char* rightBoundaryDistance = strtok(NULL, "|");

            printf("Device configuration:\n");
            printf("- Railway location: %s\n", railwayLocation);
            printf("- Railway direction: %s\n", railwayDirection);
            printf("- Distance from reference: %s\n", distanceFromReference);
            printf("- Left boundary distance: %s\n", leftBoundaryDistance);
            printf("- Left boundary angle: %s\n", leftBoundaryAngle);
            printf("- Right boundary distance: %s\n", rightBoundaryDistance);

            isConnected = 1;
            return 1;
        }
    }

    printf("Device connection failed\n");
    return 0;
}

// Send heartbeat
int sendHeartbeat(void)
{
    if (!isConnected || strlen(deviceToken) == 0)
    {
        return 0;
    }

    char url[128];
    char postData[] = "status=online";
    char response[128] = {0};

    // Build URL
    sprintf(url, "/api/mcu/devices/%d/heartbeat", DEVICE_ID);

    // Send request (with token for authentication)
    if (httpPost(url, postData, deviceToken, response, sizeof(response)))
    {
        // Parse response: timestamp|command_count
        char* timestamp_str = strtok(response, "|");
        char* cmd_count_str = strtok(NULL, "|");
        
        if (timestamp_str && cmd_count_str)
        {
            long long serverTimestamp = atoll(timestamp_str);
            int pendingCommands = atoi(cmd_count_str);
            
            printf("Heartbeat sent successfully\n");
            printf("  - Server timestamp: %lld\n", serverTimestamp);
            printf("  - Pending commands: %d\n", pendingCommands);
            
            // TODO: MCU can sync local time with serverTimestamp here
            // set_system_time(serverTimestamp);
        }
        else
        {
            printf("Heartbeat sent successfully, response: %s\n", response);
        }
        return 1;
    }

    printf("Heartbeat failed\n");
    return 0;
}

// Get commands
int getCommands(void)
{
    if (!isConnected || strlen(deviceToken) == 0)
    {
        return 0;
    }

    char url[128];
    char response[512] = {0};

    // Build URL
    sprintf(url, "/api/mcu/devices/%d/commands", DEVICE_ID);

    // Send request
    if (httpGet(url, deviceToken, response, sizeof(response)))
    {
        if (strlen(response) > 0)
        {
            printf("Got commands: %s\n", response);
        }
        return 1;
    }

    printf("Failed to get commands\n");
    return 0;
}

void vTaskServer(void* pvParameters)
{
    printf("Task Server: Start\n");

    // Connect to server
    while (!connectToServer())
    {
        printf("Task Server: Reconnecting...\n");
        vTaskDelay(pdMS_TO_TICKS(5000UL));
    }

    // Main loop
    while (1)
    {
        // Send heartbeat
        if (!sendHeartbeat())
        {
            printf("Task Server: Heartbeat failed, reconnecting...\n");
            isConnected = 0;
            while (!connectToServer())
            {
                printf("Task Server: Reconnecting...\n");
                vTaskDelay(pdMS_TO_TICKS(5000UL));
            }
        }

        // Get commands
        getCommands();

        // Wait for 10 seconds
        vTaskDelay(pdMS_TO_TICKS(10000UL));
    }
}