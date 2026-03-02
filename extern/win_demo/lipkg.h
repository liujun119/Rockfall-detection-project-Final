#include <stdio.h>
#include "FreeRTOS.h"

// Packet structure definitions
#define PKG_HEADER 0x54
#define PKG_VER_LEN 0x2C
#define POINT_PER_PACK 12

// LiDAR frame type definition
#pragma pack(push, 1)
typedef struct {
    uint8_t header;       // 0x54
    uint8_t ver_len;      // 0x2C
    uint16_t speed;       // speed * 100
    uint16_t start_angle; // start angle * 100
    struct {
        uint16_t distance; // distance mm
        uint8_t intensity; // intensity
    } point[POINT_PER_PACK];
    uint16_t end_angle;   // end angle * 100
    uint16_t timestamp;   // timestamp ms
    uint8_t crc8;         // crc8
} LiDARFrameTypeDef;
#pragma pack(pop)

void ParseData(uint8_t* data);