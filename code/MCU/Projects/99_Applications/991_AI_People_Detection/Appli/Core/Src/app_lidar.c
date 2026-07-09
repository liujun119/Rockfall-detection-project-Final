#include "main.h"
#include "app_lidar.h"
#include "ld19_bsp.h"
#include <stdio.h>
#include <math.h>

#define PI 3.1415926535f

// ==================== 算法与防区参数配置 ====================
#define LIDAR_MIN_ANGLE        0.0f    // 防区起始角度
#define LIDAR_MAX_ANGLE        140.0f  // 防区结束角度
#define LIDAR_ANGLE_STEP       0.5f    // 步长
#define DEFENSE_ZONE_SIZE      281     // (140 / 0.5) + 1

#define MIN_FOREIGN_OBJ_THRES  150     // 异物触发阈值：15cm = 150mm
#define MAX_OBJECTS_COUNT      5       // 单轮最多支持检测的异物数量
//测试距离
#define TEST_ROOM_RADIUS_LIMIT 2000

// ==================== 变量与数据结构 ====================
uint16_t g_defense_zone_map[DEFENSE_ZONE_SIZE] = {0}; // 当前轮扫描地图
uint16_t g_background_map[DEFENSE_ZONE_SIZE] = {0};   // 学习到的动态背景地图
uint8_t  g_map_updated_flag[DEFENSE_ZONE_SIZE] = {0};  // 标记该位置是否有被雷达扫到过

// 单个异物属性结构体
typedef struct {
    uint16_t min_distance;   // 最近点距离 (mm)
    float    center_angle;   // 异物中心位置 (度)
    float    object_size;    // 异物几何宽度 (mm)
} SingleObject_T;

SingleObject_T g_detected_objects[MAX_OBJECTS_COUNT];
uint8_t g_objects_num = 0; // 当前检测到的异物总数

// 引用外部雷达原始数据结构与信号量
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

// ==================== 函数前置声明 ====================
void app_lidar_notify_obstacle_detected(float min_distance, float min_angle, float total_width, float max_intensity);


/**
 * @brief 背景地图插值修补（解决未扫描到点的盲区问题）
 */
static void app_lidar_repair_background(void)
{
    for (int i = 0; i < DEFENSE_ZONE_SIZE; i++)
    {
        if (g_background_map[i] == 0)
        {
            int left = i - 1;
            int right = i + 1;
            while (left >= 0 && g_background_map[left] == 0) left--;
            while (right < DEFENSE_ZONE_SIZE && g_background_map[right] == 0) right++;

            if (left >= 0 && right < DEFENSE_ZONE_SIZE) {
                g_background_map[i] = (g_background_map[left] + g_background_map[right]) / 2;
            } else if (left >= 0) {
                g_background_map[i] = g_background_map[left];
            } else if (right < DEFENSE_ZONE_SIZE) {
                g_background_map[i] = g_background_map[right];
            }
        }
    }
}

/**
 * @brief 提取并记录单个异物属性（使用余弦定理计算真实Size）
 */
static void app_lidar_extract_object(int16_t start_idx, int16_t end_idx, uint16_t min_dist)
{
    if (g_objects_num >= MAX_OBJECTS_COUNT) return;

    // 1. 计算两个切点的角度
    float start_angle = LIDAR_MIN_ANGLE + start_idx * LIDAR_ANGLE_STEP;
    float end_angle = LIDAR_MIN_ANGLE + end_idx * LIDAR_ANGLE_STEP;

    // 2. 异物中心位置：两切点角度相加除以 2
    g_detected_objects[g_objects_num].center_angle = (start_angle + end_angle) / 2.0f;
    g_detected_objects[g_objects_num].min_distance = min_dist;

    // 3. 采用余弦定理精确计算异物几何宽度
    float r1 = (g_defense_zone_map[start_idx] > 0) ? (float)g_defense_zone_map[start_idx] : (float)g_background_map[start_idx];
    float r2 = (g_defense_zone_map[end_idx] > 0) ? (float)g_defense_zone_map[end_idx] : (float)g_background_map[end_idx];
    float delta_angle_rad = (end_angle - start_angle) * (PI / 180.0f);

    // 余弦定理：W = sqrt(r1^2 + r2^2 - 2*r1*r2*cos(delta_angle))
    float size_sq = (r1 * r1) + (r2 * r2) - (2.0f * r1 * r2 * cosf(delta_angle_rad));

    if (size_sq > 0.0f) {
        g_detected_objects[g_objects_num].object_size = sqrtf(size_sq);
    } else {
        // 数学保底
        g_detected_objects[g_objects_num].object_size = (float)min_dist * delta_angle_rad;
    }

    g_objects_num++;
}

// ==================== 核心算法函数 ====================

/**
 * @brief 核心算法：分析防区、支持多目标提取、动态背景跟随、详细数据输出
 */
void app_lidar_analyze_defense_zone(void)
{
    static uint32_t total_frames = 0;
    total_frames++;

    // 1. 动态背景学习与维护机制
    if (total_frames <= 5)
    {
        // 开机前 5 圈：快速学习无异物背景（由于打靶处限幅，背景最远会被锁死在2米内教室环境）
        for (int i = 0; i < DEFENSE_ZONE_SIZE; i++)
        {
            if (g_defense_zone_map[i] > 0)
            {
                if (g_background_map[i] == 0) {
                    g_background_map[i] = g_defense_zone_map[i];
                } else {
                    g_background_map[i] = (g_background_map[i] * 3 + g_defense_zone_map[i]) / 4;
                }
            }
        }
        if (total_frames == 5) {
            app_lidar_repair_background();
        }
        // 背景建立期间只输出 0，保持串口干净
        printf("0\r\n");
        return;
    }
    else
    {
        // 5圈之后：超长周期动态更新背景
        for (int i = 0; i < DEFENSE_ZONE_SIZE; i++)
        {
            if (g_defense_zone_map[i] > 0 && g_background_map[i] > 0)
            {
                int32_t diff = (int32_t)g_background_map[i] - (int32_t)g_defense_zone_map[i];
                if (labs(diff) < MIN_FOREIGN_OBJ_THRES)
                {
                    g_background_map[i] = (uint16_t)(((uint32_t)g_background_map[i] * 255 + g_defense_zone_map[i]) >> 8);
                }
            }
        }
    }

    // 2. 多目标异物切点搜索
    g_objects_num = 0;
    int16_t start_idx = -1;
    uint16_t current_min_dist = 0xFFFF;

    for (int i = 0; i < DEFENSE_ZONE_SIZE; i++)
    {
        // 如果背景图尚未学到该点，跳过防止误判
        if (g_background_map[i] == 0) continue;

        uint16_t current_dist = g_defense_zone_map[i];

        // 核心纠正：如果当前帧漏检（为0），令其等于背景，差值delta=0，从而排除掉
        if (current_dist == 0) current_dist = g_background_map[i];

        int32_t delta = (int32_t)g_background_map[i] - (int32_t)current_dist;

        // 识别逻辑：数值比背景变短了 15cm 以上
        if (delta >= MIN_FOREIGN_OBJ_THRES)
        {
            if (start_idx == -1)
            {
                start_idx = i; // 锁定左切点
            }
            if (current_dist < current_min_dist)
            {
                current_min_dist = current_dist; // 刷新该物体的最近点
            }
        }
        else
        {
            // 数值恢复正常，说明找到了右切点
            if (start_idx != -1)
            {
                int16_t end_idx = i - 1;

                // 噪点过滤：连续打中不少于 3 个格子（也就是宽度 > 1.5° 约5cm）才算异物
                if ((end_idx - start_idx + 1) >= 3)
                {
                    app_lidar_extract_object(start_idx, end_idx, current_min_dist);
                }

                if (g_objects_num >= MAX_OBJECTS_COUNT) break;

                // 重置状态
                start_idx = -1;
                current_min_dist = 0xFFFF;
            }
        }
    }

    // 防区边界闭合截断修复
    if (start_idx != -1 && g_objects_num < MAX_OBJECTS_COUNT)
    {
        if ((DEFENSE_ZONE_SIZE - 1 - start_idx + 1) >= 3)
        {
            app_lidar_extract_object(start_idx, DEFENSE_ZONE_SIZE - 1, current_min_dist);
        }
    }

    // 3. 规范化串口数据输出
    if (g_objects_num > 0)
    {
        printf("1\r\n"); // 发现异物：先输出 1
        for (uint8_t k = 0; k < g_objects_num; k++)
        {
            printf("  [Obj %d] CenterAngle: %.1f deg, MinDist: %d mm, Size: %.1f mm\r\n",
                    k + 1,
                    g_detected_objects[k].center_angle,
                    g_detected_objects[k].min_distance,
                    g_detected_objects[k].object_size);
        }

        // 联动 OS 信号通知
        app_lidar_notify_obstacle_detected(
            (float)g_detected_objects[0].min_distance,
            g_detected_objects[0].center_angle,
            g_detected_objects[0].object_size,
            100.0f
        );
    }
    else
    {
        printf("0\r\n"); // 环境干净：只输出 0
    }

    // 清空防区动态更新图，准备下一圈接收
    for(int i = 0; i < DEFENSE_ZONE_SIZE; i++) {
        g_defense_zone_map[i] = 0;
    }
}

/**
 * @brief 雷达数据解析线程/回调主函数
 */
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

    static float last_packet_angle = 0.0f;

    for (uint8_t i = 0; i < LD19_POINTS_PER_PACK; i++)
    {
        uint16_t distance = g_lidar_raw_frame.points[i].distance;
        uint8_t intensity = g_lidar_raw_frame.points[i].intensity;
        float angle = startAngle * 0.01f + angleStep * i * 0.01f;

        while (angle >= 360.0f) angle -= 360.0f;
        while (angle < 0.0f)   angle += 360.0f;

        g_lidar_pkg[i].angle_deg = angle;
        g_lidar_pkg[i].distance = distance;
        g_lidar_pkg[i].intensity = intensity;

        // 数据打靶：填入 0 ~ 140 度的防区
        if (angle >= LIDAR_MIN_ANGLE && angle <= LIDAR_MAX_ANGLE)
        {
            int idx = (int)((angle - LIDAR_MIN_ANGLE) / LIDAR_ANGLE_STEP + 0.5f);
            if (idx >= 0 && idx < DEFENSE_ZONE_SIZE)
            {
                if (distance > 0)
                {
                    // 2米等比例限幅裁剪，保证教室远端杂波不扰乱学习
                    if (distance > TEST_ROOM_RADIUS_LIMIT)
                    {
                        g_defense_zone_map[idx] = TEST_ROOM_RADIUS_LIMIT;
                    }
                    else
                    {
                        g_defense_zone_map[idx] = distance;
                    }
                    g_map_updated_flag[idx] = 1;
                }
            }
        }

        // 判定一圈扫描完成的边界
        if (i == LD19_POINTS_PER_PACK - 1)
        {
            if ((angle < last_packet_angle) ||
                (last_packet_angle <= LIDAR_MAX_ANGLE && angle > LIDAR_MAX_ANGLE))
            {
                app_lidar_analyze_defense_zone();
            }
            last_packet_angle = angle;
        }
    }
}

void app_lidar_notify_obstacle_detected(float min_distance, float min_angle,
    float total_width, float max_intensity)
{
    tx_mutex_get(&obstacle_mutex, TX_WAIT_FOREVER);
    detected_obstacle.distance = min_distance;
    detected_obstacle.angle_deg = min_angle;
    detected_obstacle.width_deg = total_width;
    detected_obstacle.height_cm = (max_intensity / 100.0f) * 200.0f;
    detected_obstacle.intensity = (uint8_t)max_intensity;
    tx_mutex_put(&obstacle_mutex);

    tx_semaphore_put(&obstacle_detected_semaphore);
}
