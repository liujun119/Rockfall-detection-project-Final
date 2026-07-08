#include "main.h"
#include "app_lidar.h"
#include "ld19_bsp.h"

LD19_Point_T g_lidar_pkg[LD19_POINTS_PER_PACK] = {0};
extern LD19_Frame_T g_lidar_raw_frame;

TX_SEMAPHORE lidar_data_ready;
TX_SEMAPHORE obstacle_detected_semaphore;
TX_MUTEX obstacle_mutex;
app_lidar_obstacle_t detected_obstacle;

#define OBSTACLE_MIN_DISTANCE 50
#define OBSTACLE_MAX_DISTANCE 5000
#define OBSTACLE_MIN_INTENSITY 30
#define OBSTACLE_ANGLE_THRESHOLD 5.0f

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

    app_lidar_detect_obstacle();
}

void app_lidar_detect_obstacle(void)
{
    int isDanger = 0;

    float min_distance = OBSTACLE_MAX_DISTANCE;
    float min_angle = 0;
    float total_width = 0;
    int obstacle_points = 0;
    float max_intensity = 0;

    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //这里写检测的算法
    //

    if (isDanger)
    {
        // 记录检测到的障碍物信息
        tx_mutex_get(&obstacle_mutex, TX_WAIT_FOREVER);
        detected_obstacle.distance = min_distance;
        detected_obstacle.angle_deg = min_angle;
        detected_obstacle.width_deg = total_width;
        detected_obstacle.height_cm = (max_intensity / 100.0f) * 200.0f;
        detected_obstacle.intensity = (uint8_t)max_intensity;
        tx_mutex_put(&obstacle_mutex);

        // 通知主程序有障碍物检测到
        tx_semaphore_put(&obstacle_detected_semaphore);      
    }
}