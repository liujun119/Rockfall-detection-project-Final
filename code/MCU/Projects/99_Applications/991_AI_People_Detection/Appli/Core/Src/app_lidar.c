#include "main.h"
#include "app_lidar.h"
#include "ld19_bsp.h"

LD19_Point_T g_lidar_pkg[LD19_POINTS_PER_PACK] = {0};
extern LD19_Frame_T g_lidar_raw_frame;

TX_SEMAPHORE lidar_data_ready;

void app_lidar_process(void)
{
    uint16_t startAngle = g_lidar_raw_frame.start_angle;
    uint16_t endAngle = g_lidar_raw_frame.end_angle;

    float angleStep = 0;
    if (LD19_POINTS_PER_PACK > 1)
    {
        int32_t angleDiff = ((int32_t)endAngle + 36000 - (int32_t)startAngle) % 36000;
        angleStep = (float)angleDiff / (LD19_POINTS_PER_PACK - 1);
    }

    for (uint8_t i = 0; i < LD19_POINTS_PER_PACK; i++)
    {
        uint16_t distance = g_lidar_raw_frame.points[i].distance;
        uint8_t intensity = g_lidar_raw_frame.points[i].intensity;
        float angle = startAngle * 0.01f + angleStep * i * 0.01f;

        while (angle >= 360.0f)
        {
            angle -= 360.0f;
        }
        while (angle < 0.0f)
        {
            angle += 360.0f;
        }

        g_lidar_pkg[i].angle_deg = angle;
        g_lidar_pkg[i].distance = distance;
        g_lidar_pkg[i].intensity = intensity;
    }
}