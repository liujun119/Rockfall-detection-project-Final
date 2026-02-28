#include <stdio.h>
#include "task2.h"

/* External variables */
extern volatile uint8_t g_rxBuffer[];
extern volatile uint32_t g_bufferIndex;
extern volatile uint8_t g_isProcessing;

/* CRC lookup table */
static const uint8_t CrcTable[256] = {
    0x00, 0x4d, 0x9a, 0xd7, 0x79, 0x34, 0xe3, 0xae,
    0xf2, 0xbf, 0x68, 0x25, 0x8b, 0xc6, 0x11, 0x5c,
    0xa9, 0xe4, 0x33, 0x7e, 0xd0, 0x9d, 0x4a, 0x07,
    0x5b, 0x16, 0xc1, 0x8c, 0x22, 0x6f, 0xb8, 0xf5,
    0x1f, 0x52, 0x85, 0xc8, 0x66, 0x2b, 0xfc, 0xb1,
    0xed, 0xa0, 0x77, 0x3a, 0x94, 0xd9, 0x0e, 0x43,
    0xb6, 0xfb, 0x2c, 0x61, 0xcf, 0x82, 0x55, 0x18,
    0x44, 0x09, 0xde, 0x93, 0x3d, 0x70, 0xa7, 0xea,
    0x3e, 0x73, 0xa4, 0xe9, 0x47, 0x0a, 0xdd, 0x90,
    0xcc, 0x81, 0x56, 0x1b, 0xb5, 0xf8, 0x2f, 0x62,
    0x97, 0xda, 0x0d, 0x40, 0xee, 0xa3, 0x74, 0x39,
    0x65, 0x28, 0xff, 0xb2, 0x1c, 0x51, 0x86, 0xcb,
    0x21, 0x6c, 0xbb, 0xf6, 0x58, 0x15, 0xc2, 0x8f,
    0xd3, 0x9e, 0x49, 0x04, 0xae, 0xe3, 0x34, 0x79,
    0x88, 0xc5, 0x12, 0x5f, 0xf1, 0xbc, 0x6b, 0x26,
    0x7a, 0x37, 0xe0, 0xad, 0x03, 0x4e, 0x99, 0xd4,
    0x7c, 0x31, 0xe6, 0xab, 0x05, 0x48, 0x9f, 0xd2,
    0x8e, 0xc3, 0x14, 0x59, 0xf7, 0xba, 0x6d, 0x20,
    0xd5, 0x98, 0x4f, 0x02, 0xac, 0xe1, 0x36, 0x7b,
    0x27, 0x6a, 0xbd, 0xf0, 0x5e, 0x13, 0xc4, 0x89,
    0x63, 0x2e, 0xf9, 0xb4, 0x1a, 0x57, 0x80, 0xcd,
    0x91, 0xdc, 0x0b, 0x46, 0xe8, 0xa5, 0x72, 0x3f,
    0xca, 0x87, 0x50, 0x1d, 0xb3, 0xfe, 0x29, 0x64,
    0x38, 0x75, 0xa2, 0xef, 0x41, 0x0c, 0xdb, 0x96,
    0x42, 0x0f, 0xd8, 0x95, 0x3b, 0x76, 0xa1, 0xec,
    0xb0, 0xfd, 0x2a, 0x67, 0xc9, 0x84, 0x53, 0x1e,
    0xeb, 0xa6, 0x71, 0x3c, 0x92, 0xdf, 0x08, 0x45,
    0x19, 0x54, 0x83, 0xce, 0x60, 0x2d, 0xfa, 0xb7,
    0x5d, 0x10, 0xc7, 0x8a, 0x24, 0x69, 0xbe, 0xf3,
    0xaf, 0xe2, 0x35, 0x78, 0xd6, 0x9b, 0x4c, 0x01,
    0xf4, 0xb9, 0x6e, 0x23, 0x8d, 0xc0, 0x17, 0x5a,
    0x06, 0x4b, 0x9c, 0xd1, 0x7f, 0x32, 0xe5, 0xa8
};

/* Calculate CRC checksum */
static uint8_t CalcCRC(uint8_t *data, uint16_t len)
{
    uint8_t crc = 0;
    uint16_t i;
    for (i = 0; i < len; i++)
    {
        crc = CrcTable[(crc ^ data[i]) & 0xff];
    }
    return crc;
}

void ParseData( uint8_t *data, uint32_t length )
{
    printf( "Task 2: 开始解析数据，长度=%d\n", length );
    
    /* Check minimum packet length */
    if( length < 42 ) /* 1(起始符) + 1(VerLen) + 2(转速) + 2(起始角度) + 12*3(数据) + 2(结束角度) + 2(时间戳) + 1(CRC) */
    {
        printf( "解析数据: 数据包长度不足，需要至少42字节，实际=%d\n", length );
        return;
    }

    /* Find start of packet */
    uint32_t startIndex = 0;
    while( startIndex < length - 41 )
    {
        if( data[startIndex] == 0x54 ) /* 起始符 */
        {
            printf( "解析数据: 找到起始符0x54 at index=%d\n", startIndex );
            break;
        }
        startIndex++;
    }

    if( startIndex >= length - 41 )
    {
        printf( "解析数据: 未找到起始符\n" );
        return;
    }

    /* Parse packet header */
    uint16_t speed = (data[startIndex+3] << 8) | data[startIndex+2]; /* 雷达转速 */
    uint16_t startAngle = (data[startIndex+5] << 8) | data[startIndex+4]; /* 起始角度 */
    uint16_t endAngle = (data[startIndex+40] << 8) | data[startIndex+39]; /* 结束角度 */

    printf( "解析数据: 雷达转速=%.2f度/秒, 起始角度=%.2f度, 结束角度=%.2f度\n", 
            speed * 0.01, startAngle * 0.01, endAngle * 0.01 );

    /* Calculate angle step */
    float angleStep = 0;
    uint8_t pointCount = 12; /* 固定为12个点 */
    if( pointCount > 1 )
    {
        int32_t angleDiff = (int32_t)endAngle - (int32_t)startAngle;
        if( angleDiff < 0 )
        {
            angleDiff += 36000; /* 处理角度环绕 */
        }
        angleStep = (float)angleDiff / (pointCount - 1);
    }

    /* Parse measurement points */
    printf( "解析数据: 开始解析测量点\n" );
    for( uint8_t i = 0; i < pointCount; i++ )
    {
        uint32_t dataIndex = startIndex + 6 + i * 3;
        if( dataIndex + 2 < length )
        {
            uint16_t distance = (data[dataIndex + 1] << 8) | data[dataIndex]; /* 距离 */
            uint8_t intensity = data[dataIndex + 2]; /* 强度 */
            float angle = startAngle * 0.01 + angleStep * i; /* 角度 */
            /* 确保角度在0-360度范围内 */
            while( angle >= 360.0 )
            {
                angle -= 360.0;
            }
            while( angle < 0.0 )
            {
                angle += 360.0;
            }
            
            printf( "测量点 %d: 角度=%.2f度, 距离=%dmm, 强度=%d\n", i+1, angle, distance, intensity );
        }
    }
    printf( "解析数据: 解析完成\n" );
}

void vTask2( void *pvParameters )
{
    printf( "Task 2: 开始运行\n" );

    for( ; ; )
    {
        /* Wait for notification from Task 1 */
        printf( "Task 2: 等待通知...\n" );
        ulTaskNotifyTake( pdTRUE, portMAX_DELAY );
        printf( "Task 2: 收到通知\n" );

        /* Process data */
        printf( "Task 2: 处理数据...\n" );
        
        /* Parse data */
        if( g_bufferIndex > 0 )
        {
            printf( "Task 2: 解析数据，长度=%d\n", g_bufferIndex );
            ParseData( (uint8_t*)g_rxBuffer, g_bufferIndex );
        }
        
        /* Clear global buffer */
        g_bufferIndex = 0;
        
        /* Clear processing flag */
        g_isProcessing = 0;
        
        /* Print simple message */
        printf( "Task 2: 数据处理完成\n" );
    }
}
