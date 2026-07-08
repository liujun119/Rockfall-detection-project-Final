#include "app_net.h"
#include "nx_api.h"
#include "nx_stm32_eth_driver.h"
#include "nx_stm32_phy_driver.h"
#ifdef NET_USE_DHCP
#include "nxd_dhcp_client.h"
#endif
#include "uart.h"

#define PAYLOAD_SIZE            1536
#define PACKET_POOL_SIZE        ((PAYLOAD_SIZE + sizeof(NX_PACKET)) * 10)
#define IP_THREAD_STACK_SIZE    (2 * 1024)
#define IP_THREAD_PRIORITY      10
#define LINK_THREAD_STACK_SIZE  (2 * 1024)
#define LINK_THREAD_PRIORITY    11
#define APP_THREAD_STACK_SIZE   (2 * 1024)
#define APP_THREAD_PRIORITY     10

static NX_PACKET_POOL packet_pool;
static NX_IP ip_instance;
#ifdef NET_USE_DHCP
static NX_DHCP dhcp_client;
#endif
static TX_SEMAPHORE dhcp_semaphore;
static ULONG ip_address;
static ULONG network_mask;
static TX_THREAD link_thread;
static TX_THREAD app_thread;

app_net_context_t net_context;

static VOID link_thread_entry(ULONG id);
static VOID app_thread_entry(ULONG id);
static VOID ip_address_change_notify_callback(NX_IP *ip_instance, VOID *additional_info);

static int http_post(const char* url, const char* post_data, const char* token, char* response, int response_size);
static int http_get(const char* url, const char* token, char* response, int response_size);

static int http_post(const char* url, const char* post_data, const char* token, char* response, int response_size)
{
    NX_TCP_SOCKET tcp_socket;
    UINT ret;
    NX_PACKET *request_packet;
    NX_PACKET *response_packet;
    CHAR request_buffer[512];
    ULONG bytes_read;
    int total_read = 0;
    int header_found = 0;
    
    response[0] = '\0';
    
    ret = nx_tcp_socket_create(&ip_instance, &tcp_socket, "HTTP Post Socket", 
                               NX_IP_NORMAL, NX_FRAGMENT_OKAY, NX_IP_TIME_TO_LIVE, 
                               512, NX_NULL, NX_NULL);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_create failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_tcp_client_socket_connect(&tcp_socket, NET_SERVER_IP, NET_SERVER_PORT, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_client_socket_connect failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    int content_length = strlen(post_data);
    
    if (token && strlen(token) > 0)
    {
        sprintf(request_buffer, 
                "POST %s HTTP/1.1\r\n"
                "Host: %lu.%lu.%lu.%lu:%u\r\n"
                "Content-Type: application/x-www-form-urlencoded\r\n"
                "Authorization: Bearer %s\r\n"
                "Content-Length: %d\r\n"
                "\r\n"
                "%s",
                url,
                (NET_SERVER_IP >> 24) & 0xFF, (NET_SERVER_IP >> 16) & 0xFF, 
                (NET_SERVER_IP >> 8) & 0xFF, NET_SERVER_IP & 0xFF, NET_SERVER_PORT,
                token,
                content_length,
                post_data);
    }
    else
    {
        sprintf(request_buffer, 
                "POST %s HTTP/1.1\r\n"
                "Host: %lu.%lu.%lu.%lu:%u\r\n"
                "Content-Type: application/x-www-form-urlencoded\r\n"
                "Content-Length: %d\r\n"
                "\r\n"
                "%s",
                url,
                (NET_SERVER_IP >> 24) & 0xFF, (NET_SERVER_IP >> 16) & 0xFF, 
                (NET_SERVER_IP >> 8) & 0xFF, NET_SERVER_IP & 0xFF, NET_SERVER_PORT,
                content_length,
                post_data);
    }
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    while (1)
    {
        ret = nx_tcp_socket_receive(&tcp_socket, &response_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            printf("nx_tcp_socket_receive failed: %d\r\n", ret);
            nx_tcp_socket_delete(&tcp_socket);
            return ret;
        }
        
        ULONG packet_len;
        nx_packet_length_get(response_packet, &packet_len);
        
        ULONG bytes_read;
        char data_buffer[PAYLOAD_SIZE];
        nx_packet_data_retrieve(response_packet, data_buffer, &bytes_read);
        
        for (ULONG i = 0; i < bytes_read && total_read < response_size - 1; i++)
        {
            if (!header_found)
            {
                if (i + 3 < bytes_read && data_buffer[i] == '\r' && data_buffer[i+1] == '\n' && 
                    data_buffer[i+2] == '\r' && data_buffer[i+3] == '\n')
                {
                    header_found = 1;
                    i += 3;
                    continue;
                }
            }
            else
            {
                response[total_read++] = data_buffer[i];
            }
        }
        
        nx_packet_release(response_packet);
        
        if (header_found && (total_read > 0 || ret != NX_SUCCESS))
            break;
    }
    
    response[total_read] = '\0';
    
    nx_tcp_socket_disconnect(&tcp_socket, NX_IP_PERIODIC_RATE * 10);
    nx_tcp_socket_delete(&tcp_socket);
    
    return total_read;
}

static int http_get(const char* url, const char* token, char* response, int response_size)
{
    NX_TCP_SOCKET tcp_socket;
    UINT ret;
    NX_PACKET *request_packet;
    NX_PACKET *response_packet;
    CHAR request_buffer[512];
    ULONG bytes_read;
    int total_read = 0;
    int header_found = 0;
    
    response[0] = '\0';
    
    ret = nx_tcp_socket_create(&ip_instance, &tcp_socket, "HTTP Get Socket", 
                               NX_IP_NORMAL, NX_FRAGMENT_OKAY, NX_IP_TIME_TO_LIVE, 
                               512, NX_NULL, NX_NULL);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_create failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_tcp_client_socket_connect(&tcp_socket, NET_SERVER_IP, NET_SERVER_PORT, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_client_socket_connect failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    sprintf(request_buffer, 
            "GET %s HTTP/1.1\r\n"
            "Host: %lu.%lu.%lu.%lu:%u\r\n"
            "Authorization: Bearer %s\r\n"
            "\r\n",
            url,
            (NET_SERVER_IP >> 24) & 0xFF, (NET_SERVER_IP >> 16) & 0xFF, 
            (NET_SERVER_IP >> 8) & 0xFF, NET_SERVER_IP & 0xFF, NET_SERVER_PORT,
            token ? token : "");
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return ret;
    }
    
    while (1)
    {
        ret = nx_tcp_socket_receive(&tcp_socket, &response_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            break;
        }
        
        ULONG packet_len;
        nx_packet_length_get(response_packet, &packet_len);
        
        ULONG bytes_read;
        char data_buffer[PAYLOAD_SIZE];
        nx_packet_data_retrieve(response_packet, data_buffer, &bytes_read);
        
        for (ULONG i = 0; i < bytes_read && total_read < response_size - 1; i++)
        {
            if (!header_found)
            {
                if (i + 3 < bytes_read && data_buffer[i] == '\r' && data_buffer[i+1] == '\n' && 
                    data_buffer[i+2] == '\r' && data_buffer[i+3] == '\n')
                {
                    header_found = 1;
                    i += 3;
                    continue;
                }
            }
            else
            {
                response[total_read++] = data_buffer[i];
            }
        }
        
        nx_packet_release(response_packet);
        
        if (header_found)
            break;
    }
    
    response[total_read] = '\0';
    
    nx_tcp_socket_disconnect(&tcp_socket, NX_IP_PERIODIC_RATE * 10);
    nx_tcp_socket_delete(&tcp_socket);
    
    return total_read;
}

int app_net_connect(void)
{
    char url[] = "/api/mcu/devices/connect";
    char post_data[256];
    char response[NET_RESPONSE_SIZE] = {0};
    
    sprintf(post_data, "device_id=%d&device_pincode=%s", NET_DEVICE_ID, NET_DEVICE_PINCODE);
    
    if (http_post(url, post_data, NULL, response, sizeof(response)) > 0)
    {
        char* token = strtok(response, "|");
        if (token)
        {
            strcpy(net_context.device_token, token);
            printf("Device connected successfully, token: %s\r\n", net_context.device_token);
            
            char* railway_location = strtok(NULL, "|");
            char* railway_direction = strtok(NULL, "|");
            char* distance_from_reference = strtok(NULL, "|");
            char* left_boundary_distance = strtok(NULL, "|");
            char* left_boundary_angle = strtok(NULL, "|");
            char* right_boundary_distance = strtok(NULL, "|");
            
            if (railway_location) strcpy(net_context.config.railway_location, railway_location);
            if (railway_direction) strcpy(net_context.config.railway_direction, railway_direction);
            if (distance_from_reference) net_context.config.distance_from_reference = atof(distance_from_reference);
            if (left_boundary_distance) net_context.config.left_boundary_distance = atof(left_boundary_distance);
            if (left_boundary_angle) net_context.config.left_boundary_angle = atof(left_boundary_angle);
            if (right_boundary_distance) net_context.config.right_boundary_distance = atof(right_boundary_distance);
            
            printf("Device config:\r\n");
            printf("  - Railway location: %s\r\n", net_context.config.railway_location);
            printf("  - Railway direction: %s\r\n", net_context.config.railway_direction);
            printf("  - Distance from reference: %.1f\r\n", net_context.config.distance_from_reference);
            
            tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
            net_context.is_connected = 1;
            tx_mutex_put(&net_context.lock);
            
            tx_semaphore_put(&net_context.connect_semaphore);
            return 1;
        }
    }
    
    printf("Device connection failed\r\n");
    return 0;
}

int app_net_send_heartbeat(void)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    if (!net_context.is_connected || strlen(net_context.device_token) == 0)
    {
        tx_mutex_put(&net_context.lock);
        return 0;
    }
    char token_copy[NET_TOKEN_SIZE];
    strcpy(token_copy, net_context.device_token);
    tx_mutex_put(&net_context.lock);
    
    char url[NET_URL_SIZE];
    char post_data[] = "status=online";
    char response[NET_RESPONSE_SIZE] = {0};
    
    sprintf(url, "/api/mcu/devices/%d/heartbeat", NET_DEVICE_ID);
    
    if (http_post(url, post_data, token_copy, response, sizeof(response)) > 0)
    {
        char* timestamp_str = strtok(response, "|");
        char* cmd_count_str = strtok(NULL, "|");
        
        if (timestamp_str && cmd_count_str)
        {
            long long serverTimestamp = atoll(timestamp_str);
            int pendingCommands = atoi(cmd_count_str);
            
            printf("Heartbeat sent, timestamp: %lld, pending commands: %d\r\n", serverTimestamp, pendingCommands);
        }
        else
        {
            printf("Heartbeat sent, response: %s\r\n", response);
        }
        return 1;
    }
    
    printf("Heartbeat failed\r\n");
    return 0;
}

int app_net_get_commands(void)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    if (!net_context.is_connected || strlen(net_context.device_token) == 0)
    {
        tx_mutex_put(&net_context.lock);
        return 0;
    }
    char token_copy[NET_TOKEN_SIZE];
    strcpy(token_copy, net_context.device_token);
    tx_mutex_put(&net_context.lock);
    
    char url[NET_URL_SIZE];
    char response[NET_RESPONSE_SIZE] = {0};
    
    sprintf(url, "/api/mcu/devices/%d/commands", NET_DEVICE_ID);
    
    if (http_get(url, token_copy, response, sizeof(response)) > 0)
    {
        if (strlen(response) > 0)
        {
            printf("Got commands: %s\r\n", response);
            
            if (net_context.cmd_callback)
            {
                net_context.cmd_callback(response);
            }
        }
        return 1;
    }
    
    printf("Failed to get commands\r\n");
    return 0;
}

int app_net_post_detection(app_net_detection_t* detection)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    if (!net_context.is_connected || strlen(net_context.device_token) == 0)
    {
        tx_mutex_put(&net_context.lock);
        return -1;
    }
    char token_copy[NET_TOKEN_SIZE];
    strcpy(token_copy, net_context.device_token);
    tx_mutex_put(&net_context.lock);
    
    char url[] = "/api/mcu/detections";
    char post_data[NET_POST_DATA_SIZE];
    char response[NET_RESPONSE_SIZE] = {0};
    
    sprintf(post_data, "device_id=%d&event_time=%u&severity=%d&description=%s&image_ids=%s",
            NET_DEVICE_ID, detection->event_time, detection->severity, 
            detection->description, detection->image_ids);
    
    if (http_post(url, post_data, token_copy, response, sizeof(response)) > 0)
    {
        printf("Detection posted, response: %s\r\n", response);
        return atoi(response);
    }
    
    printf("Failed to post detection\r\n");
    return -1;
}

int app_net_upload_image(int event_id, const uint8_t* image_data, uint32_t image_size)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    if (!net_context.is_connected || strlen(net_context.device_token) == 0)
    {
        tx_mutex_put(&net_context.lock);
        return 0;
    }
    char token_copy[NET_TOKEN_SIZE];
    strcpy(token_copy, net_context.device_token);
    tx_mutex_put(&net_context.lock);
    
    NX_TCP_SOCKET tcp_socket;
    UINT ret;
    NX_PACKET *request_packet;
    NX_PACKET *response_packet;
    char boundary[] = "----WebKitFormBoundary7MA4YWxkTrZu0gW";
    char request_buffer[512];
    char response[NET_RESPONSE_SIZE] = {0};
    ULONG bytes_read;
    int total_read = 0;
    int header_found = 0;
    uint32_t sent_bytes = 0;
    
    ret = nx_tcp_socket_create(&ip_instance, &tcp_socket, "Image Upload Socket", 
                               NX_IP_NORMAL, NX_FRAGMENT_OKAY, NX_IP_TIME_TO_LIVE, 
                               512, NX_NULL, NX_NULL);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_create failed: %d\r\n", ret);
        return 0;
    }
    
    ret = nx_tcp_client_socket_connect(&tcp_socket, NET_SERVER_IP, NET_SERVER_PORT, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_client_socket_connect failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    sprintf(request_buffer, 
            "POST /api/mcu/uploads/image HTTP/1.1\r\n"
            "Host: %lu.%lu.%lu.%lu:%u\r\n"
            "Content-Type: multipart/form-data; boundary=%s\r\n"
            "Authorization: Bearer %s\r\n"
            "Connection: keep-alive\r\n"
            "\r\n",
            (NET_SERVER_IP >> 24) & 0xFF, (NET_SERVER_IP >> 16) & 0xFF, 
            (NET_SERVER_IP >> 8) & 0xFF, NET_SERVER_IP & 0xFF, NET_SERVER_PORT,
            boundary,
            token_copy);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    sprintf(request_buffer, 
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"device_id\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"event_id\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"image\"; filename=\"detection.jpg\"\r\n"
            "Content-Type: image/jpeg\r\n"
            "\r\n",
            boundary, NET_DEVICE_ID,
            boundary, event_id,
            boundary);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    while (sent_bytes < image_size)
    {
        uint32_t chunk_size = image_size - sent_bytes;
        if (chunk_size > PAYLOAD_SIZE)
            chunk_size = PAYLOAD_SIZE;
        
        ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
        if (ret != NX_SUCCESS)
        {
            printf("nx_packet_allocate failed: %d\r\n", ret);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        ret = nx_packet_data_append(request_packet, (VOID *)&image_data[sent_bytes], chunk_size, 
                                     &packet_pool, TX_WAIT_FOREVER);
        if (ret != NX_SUCCESS)
        {
            printf("nx_packet_data_append failed: %d\r\n", ret);
            nx_packet_release(request_packet);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            printf("nx_tcp_socket_send failed: %d\r\n", ret);
            nx_packet_release(request_packet);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        sent_bytes += chunk_size;
        printf("Uploaded %lu/%lu bytes\r\n", sent_bytes, image_size);
    }
    
    sprintf(request_buffer, "\r\n--%s--\r\n", boundary);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    while (1)
    {
        ret = nx_tcp_socket_receive(&tcp_socket, &response_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            break;
        }
        
        ULONG packet_len;
        nx_packet_length_get(response_packet, &packet_len);
        
        char data_buffer[PAYLOAD_SIZE];
        nx_packet_data_retrieve(response_packet, data_buffer, &bytes_read);
        
        for (ULONG i = 0; i < bytes_read && total_read < sizeof(response) - 1; i++)
        {
            if (!header_found)
            {
                if (i + 3 < bytes_read && data_buffer[i] == '\r' && data_buffer[i+1] == '\n' && 
                    data_buffer[i+2] == '\r' && data_buffer[i+3] == '\n')
                {
                    header_found = 1;
                    i += 3;
                    continue;
                }
            }
            else
            {
                response[total_read++] = data_buffer[i];
            }
        }
        
        nx_packet_release(response_packet);
        
        if (header_found)
            break;
    }
    
    response[total_read] = '\0';
    
    nx_tcp_socket_disconnect(&tcp_socket, NX_IP_PERIODIC_RATE * 10);
    nx_tcp_socket_delete(&tcp_socket);
    
    if (total_read > 0)
    {
        printf("Image upload response: %s\r\n", response);
        return 1;
    }
    
    printf("Image upload failed\r\n");
    return 0;
}

int app_net_upload_image_rgb565(int event_id, const uint8_t* image_data, uint32_t image_size, uint16_t width, uint16_t height)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    if (!net_context.is_connected || strlen(net_context.device_token) == 0)
    {
        tx_mutex_put(&net_context.lock);
        return 0;
    }
    char token_copy[NET_TOKEN_SIZE];
    strcpy(token_copy, net_context.device_token);
    tx_mutex_put(&net_context.lock);
    
    NX_TCP_SOCKET tcp_socket;
    UINT ret;
    NX_PACKET *request_packet;
    NX_PACKET *response_packet;
    char boundary[] = "----WebKitFormBoundary7MA4YWxkTrZu0gW";
    char request_buffer[512];
    char response[NET_RESPONSE_SIZE] = {0};
    ULONG bytes_read;
    int total_read = 0;
    int header_found = 0;
    uint32_t sent_bytes = 0;
    
    ret = nx_tcp_socket_create(&ip_instance, &tcp_socket, "RGB565 Upload Socket", 
                               NX_IP_NORMAL, NX_FRAGMENT_OKAY, NX_IP_TIME_TO_LIVE, 
                               512, NX_NULL, NX_NULL);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_create failed: %d\r\n", ret);
        return 0;
    }
    
    ret = nx_tcp_client_socket_connect(&tcp_socket, NET_SERVER_IP, NET_SERVER_PORT, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_client_socket_connect failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    sprintf(request_buffer, 
            "POST /api/mcu/uploads/rgb565 HTTP/1.1\r\n"
            "Host: %lu.%lu.%lu.%lu:%u\r\n"
            "Content-Type: multipart/form-data; boundary=%s\r\n"
            "Authorization: Bearer %s\r\n"
            "Connection: keep-alive\r\n"
            "\r\n",
            (NET_SERVER_IP >> 24) & 0xFF, (NET_SERVER_IP >> 16) & 0xFF, 
            (NET_SERVER_IP >> 8) & 0xFF, NET_SERVER_IP & 0xFF, NET_SERVER_PORT,
            boundary,
            token_copy);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    sprintf(request_buffer, 
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"device_id\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"event_id\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"image_width\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"image_height\"\r\n"
            "\r\n"
            "%d\r\n"
            "--%s\r\n"
            "Content-Disposition: form-data; name=\"image\"; filename=\"detection.raw\"\r\n"
            "Content-Type: application/octet-stream\r\n"
            "\r\n",
            boundary, NET_DEVICE_ID,
            boundary, event_id,
            boundary, width,
            boundary, height,
            boundary);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    while (sent_bytes < image_size)
    {
        uint32_t chunk_size = image_size - sent_bytes;
        if (chunk_size > PAYLOAD_SIZE)
            chunk_size = PAYLOAD_SIZE;
        
        ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
        if (ret != NX_SUCCESS)
        {
            printf("nx_packet_allocate failed: %d\r\n", ret);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        ret = nx_packet_data_append(request_packet, (VOID *)&image_data[sent_bytes], chunk_size, 
                                     &packet_pool, TX_WAIT_FOREVER);
        if (ret != NX_SUCCESS)
        {
            printf("nx_packet_data_append failed: %d\r\n", ret);
            nx_packet_release(request_packet);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            printf("nx_tcp_socket_send failed: %d\r\n", ret);
            nx_packet_release(request_packet);
            nx_tcp_socket_delete(&tcp_socket);
            return 0;
        }
        
        sent_bytes += chunk_size;
        printf("RGB565 Uploaded %lu/%lu bytes\r\n", sent_bytes, image_size);
    }
    
    sprintf(request_buffer, "\r\n--%s--\r\n", boundary);
    
    ret = nx_packet_allocate(&packet_pool, &request_packet, NX_TCP_PACKET, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_allocate failed: %d\r\n", ret);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_packet_data_append(request_packet, (VOID *)request_buffer, strlen(request_buffer), 
                                 &packet_pool, TX_WAIT_FOREVER);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_data_append failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    ret = nx_tcp_socket_send(&tcp_socket, request_packet, NX_IP_PERIODIC_RATE * 10);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_socket_send failed: %d\r\n", ret);
        nx_packet_release(request_packet);
        nx_tcp_socket_delete(&tcp_socket);
        return 0;
    }
    
    while (1)
    {
        ret = nx_tcp_socket_receive(&tcp_socket, &response_packet, NX_IP_PERIODIC_RATE * 10);
        if (ret != NX_SUCCESS)
        {
            break;
        }
        
        ULONG packet_len;
        nx_packet_length_get(response_packet, &packet_len);
        
        char data_buffer[PAYLOAD_SIZE];
        nx_packet_data_retrieve(response_packet, data_buffer, &bytes_read);
        
        for (ULONG i = 0; i < bytes_read && total_read < sizeof(response) - 1; i++)
        {
            if (!header_found)
            {
                if (i + 3 < bytes_read && data_buffer[i] == '\r' && data_buffer[i+1] == '\n' && 
                        data_buffer[i+2] == '\r' && data_buffer[i+3] == '\n')
                {
                    header_found = 1;
                    i += 3;
                    continue;
                }
            }
            else
            {
                response[total_read++] = data_buffer[i];
            }
        }
        
        nx_packet_release(response_packet);
        
        if (header_found)
            break;
    }
    
    response[total_read] = '\0';
    
    nx_tcp_socket_disconnect(&tcp_socket, NX_IP_PERIODIC_RATE * 10);
    nx_tcp_socket_delete(&tcp_socket);
    
    if (total_read > 0)
    {
        printf("RGB565 Image upload response: %s\r\n", response);
        return 1;
    }
    
    printf("RGB565 Image upload failed\r\n");
    return 0;
}

void app_net_register_command_callback(app_net_command_callback_t callback)
{
    tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
    net_context.cmd_callback = callback;
    tx_mutex_put(&net_context.lock);
}

static VOID app_thread_entry(ULONG id)
{
    UINT ret;
    
#ifdef NET_USE_DHCP
    ret = nx_ip_address_change_notify(&ip_instance, ip_address_change_notify_callback, NULL);
    if (ret != NX_SUCCESS)
    {
        Error_Handler();
    }
    
    ret = nx_dhcp_start(&dhcp_client);
    if (ret != NX_SUCCESS)
    {
        Error_Handler();
    }
    
    printf("Looking for DHCP server...\r\n");
    if(tx_semaphore_get(&dhcp_semaphore, TX_WAIT_FOREVER) != TX_SUCCESS)
    {
        Error_Handler();
    }
    
    printf("IP Address: %lu.%lu.%lu.%lu\r\n", (ip_address >> 24) & 0xFF, (ip_address >> 16) & 0xFF, 
           (ip_address >> 8) & 0xFF, ip_address & 0xFF);
    printf("Network Mask: %lu.%lu.%lu.%lu\r\n", (network_mask >> 24) & 0xFF, (network_mask >> 16) & 0xFF, 
           (network_mask >> 8) & 0xFF, network_mask & 0xFF);
#else
    ip_address = NET_LOCAL_IP;
    network_mask = NET_LOCAL_MASK;
    
    ret = nx_ip_address_set(&ip_instance, ip_address, network_mask);
    if (ret != NX_SUCCESS)
    {
        Error_Handler();
    }
    
    ret = nx_ip_gateway_address_set(&ip_instance, NET_LOCAL_GATEWAY);
    if (ret != NX_SUCCESS)
    {
        Error_Handler();
    }
    
    printf("Using static IP: %lu.%lu.%lu.%lu\r\n", (ip_address >> 24) & 0xFF, (ip_address >> 16) & 0xFF, 
           (ip_address >> 8) & 0xFF, ip_address & 0xFF);
    printf("Network Mask: %lu.%lu.%lu.%lu\r\n", (network_mask >> 24) & 0xFF, (network_mask >> 16) & 0xFF, 
           (network_mask >> 8) & 0xFF, network_mask & 0xFF);
    printf("Gateway: %lu.%lu.%lu.%lu\r\n", (NET_LOCAL_GATEWAY >> 24) & 0xFF, (NET_LOCAL_GATEWAY >> 16) & 0xFF, 
           (NET_LOCAL_GATEWAY >> 8) & 0xFF, NET_LOCAL_GATEWAY & 0xFF);
#endif
    
    tx_mutex_create(&net_context.lock, NULL, TX_INHERIT);
    tx_semaphore_create(&net_context.connect_semaphore, NULL, 0);
    net_context.is_connected = 0;
    net_context.cmd_callback = NULL;
    net_context.post_detection_pending = 0;
    
    while (!app_net_connect())
    {
        printf("Reconnecting...\r\n");
        tx_thread_sleep(NET_RECONNECT_INTERVAL_MS);
    }
    
    while (1)
    {
        if (!app_net_send_heartbeat())
        {
            printf("Heartbeat failed, reconnecting...\r\n");
            tx_mutex_get(&net_context.lock, TX_WAIT_FOREVER);
            net_context.is_connected = 0;
            tx_mutex_put(&net_context.lock);
            
            while (!app_net_connect())
            {
                printf("Reconnecting...\r\n");
                tx_thread_sleep(NET_RECONNECT_INTERVAL_MS);
            }
        }
        
        app_net_get_commands();
        
        tx_thread_sleep(NET_HEARTBEAT_INTERVAL_MS);
    }
}

static VOID link_thread_entry(ULONG id)
{
    UINT status;
    ULONG actual_status;
    UINT linkdown = 2;
    int32_t link_state;
    
    while(1)
    {
        status = nx_ip_interface_status_check(&ip_instance, 0, NX_IP_LINK_ENABLED, &actual_status, 10);
        if(status == NX_SUCCESS)
        {
            if ((linkdown == 1) || (linkdown == 2))
            {
                linkdown = 0;
                
                printf("Network cable connected.\r\n");
                
                link_state = nx_eth_phy_get_link_state();
                if (link_state == ETH_PHY_STATUS_100MBITS_FULLDUPLEX)
                {
                    printf("100Mbps full-duplex.\r\n");
                }
                else if (link_state == ETH_PHY_STATUS_100MBITS_HALFDUPLEX)
                {
                    printf("100Mbps half-duplex.\r\n");
                }
                else if (link_state == ETH_PHY_STATUS_10MBITS_FULLDUPLEX)
                {
                    printf("10Mbps full-duplex.\r\n");
                }
                else
                {
                    printf("10Mbps half-duplex.\r\n");
                }
                
                nx_ip_driver_direct_command(&ip_instance, NX_LINK_ENABLE, &actual_status);
                
                tx_thread_resume(&app_thread);
                tx_thread_relinquish();
            }
        }
        else
        {
            if ((linkdown == 0) || (linkdown == 2))
            {
                linkdown = 1;
                
                printf("Network cable not connected.\r\n");
                
                nx_ip_driver_direct_command(&ip_instance, NX_LINK_DISABLE, &actual_status);
            }
        }
        
        tx_thread_sleep(NX_IP_PERIODIC_RATE);
    }
}

static VOID ip_address_change_notify_callback(NX_IP *ip_instance, VOID *additional_info)
{
    if (nx_ip_address_get(ip_instance, &ip_address, &network_mask) != NX_SUCCESS)
    {
        Error_Handler();
    }
    
    if(ip_address != 0)
    {
        tx_semaphore_put(&dhcp_semaphore);
    }
}

UINT app_net_init(VOID *memory_ptr)
{
    UINT ret;
    CHAR *pointer;
    TX_BYTE_POOL *byte_pool = (TX_BYTE_POOL*)memory_ptr;
    
    printf("Initializing NetXDuo...\r\n");
    
    nx_system_initialize();
    
    ret = tx_byte_allocate(byte_pool, (VOID **)&pointer, PACKET_POOL_SIZE, TX_NO_WAIT);
    if (ret != TX_SUCCESS)
    {
        printf("tx_byte_allocate (packet pool) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_packet_pool_create(&packet_pool, "Packet Pool", PAYLOAD_SIZE, pointer, PACKET_POOL_SIZE);
    if (ret != NX_SUCCESS)
    {
        printf("nx_packet_pool_create failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_byte_allocate(byte_pool, (VOID **)&pointer, IP_THREAD_STACK_SIZE, TX_NO_WAIT);
    if (ret != TX_SUCCESS)
    {
        printf("tx_byte_allocate (IP thread) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_ip_create(&ip_instance, "IP Instance", 0, 0, &packet_pool, nx_stm32_eth_driver, 
                       pointer, IP_THREAD_STACK_SIZE, IP_THREAD_PRIORITY);
    if (ret != NX_SUCCESS)
    {
        printf("nx_ip_create failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_byte_allocate(byte_pool, (VOID **)&pointer, 1024, TX_NO_WAIT);
    if (ret != TX_SUCCESS)
    {
        printf("tx_byte_allocate (ARP) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_arp_enable(&ip_instance, (VOID *)pointer, 1024);
    if (ret != NX_SUCCESS)
    {
        printf("nx_arp_enable failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_icmp_enable(&ip_instance);
    if (ret != NX_SUCCESS)
    {
        printf("nx_icmp_enable failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_tcp_enable(&ip_instance);
    if (ret != NX_SUCCESS)
    {
        printf("nx_tcp_enable failed: %d\r\n", ret);
        return ret;
    }
    
    ret = nx_udp_enable(&ip_instance);
    if (ret != NX_SUCCESS)
    {
        printf("nx_udp_enable failed: %d\r\n", ret);
        return ret;
    }
    
#ifdef NET_USE_DHCP
    ret = nx_dhcp_create(&dhcp_client, &ip_instance, "DHCP Client");
    if (ret != NX_SUCCESS)
    {
        printf("nx_dhcp_create failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_semaphore_create(&dhcp_semaphore, "DHCP Semaphore", 0);
    if (ret != TX_SUCCESS)
    {
        printf("tx_semaphore_create failed: %d\r\n", ret);
        return ret;
    }
#endif
    
    ret = tx_byte_allocate(byte_pool, (VOID **)&pointer, LINK_THREAD_STACK_SIZE, TX_NO_WAIT);
    if (ret != TX_SUCCESS)
    {
        printf("tx_byte_allocate (link thread) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_thread_create(&link_thread, "Link Thread", link_thread_entry, 0, pointer, 
                           LINK_THREAD_STACK_SIZE, LINK_THREAD_PRIORITY, LINK_THREAD_PRIORITY, 
                           TX_NO_TIME_SLICE, TX_AUTO_START);
    if (ret != TX_SUCCESS)
    {
        printf("tx_thread_create (link) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_byte_allocate(byte_pool, (VOID **)&pointer, APP_THREAD_STACK_SIZE, TX_NO_WAIT);
    if (ret != TX_SUCCESS)
    {
        printf("tx_byte_allocate (app thread) failed: %d\r\n", ret);
        return ret;
    }
    
    ret = tx_thread_create(&app_thread, "App Thread", app_thread_entry, 0, pointer, 
                           APP_THREAD_STACK_SIZE, APP_THREAD_PRIORITY, APP_THREAD_PRIORITY, 
                           TX_NO_TIME_SLICE, TX_DONT_START);
    if (ret != TX_SUCCESS)
    {
        printf("tx_thread_create (app) failed: %d\r\n", ret);
        return ret;
    }
    
    printf("NetXDuo initialized successfully\r\n");
    return 0;
}
