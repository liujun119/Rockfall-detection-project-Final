################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
C_SRCS += \
D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/THREADX/utility/execution_profile_kit/tx_execution_profile.c 

OBJS += \
./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.o 

C_DEPS += \
./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.d 


# Each subdirectory must supply rules for building sources it contributes
Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.o: D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/THREADX/utility/execution_profile_kit/tx_execution_profile.c Middlewares/ThreadX/Execution_Profile_Kit/subdir.mk
	arm-none-eabi-gcc "$<" -mcpu=cortex-m55 -std=gnu11 -DUSE_HAL_DRIVER -DSTM32N647xx -DBSP_UART_RX_DISABLE -DTX_SINGLE_MODE_SECURE -DTX_INCLUDE_USER_DEFINE_FILE -DTX_HAS_PARALLEL_NETWORKS=0 -DTX_EXECUTION_PROFILE_ENABLE -DLL_ATON_PLATFORM=LL_ATON_PLAT_STM32N6 -DLL_ATON_OSAL=LL_ATON_OSAL_THREADX -DLL_ATON_SW_FALLBACK -c -I../../../Appli/Core/Inc -I../../../Secure_nsclib -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Device/ST/STM32N6xx/Include -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc/Legacy -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Include -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Drivers/BSP/NORFlash" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Drivers/BSP/HyperRAM" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Drivers/BSP/LED" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/LCD" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/BUS" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Drivers/BSP/UART" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/DSP/Include" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/THREADX/ports/cortex_m55/gnu/inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/THREADX/common/inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/THREADX/utility/execution_profile_kit" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_MW_ISP/isp/Inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_MW_ISP/evision/Inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_ISP" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_MW_CAMERA" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_MW_CAMERA/sensors" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_MW_CAMERA/sensors/imx335" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_CAMERA" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/AI/Inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/AI/Npu/ll_aton" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/AI/Npu/Devices/STM32N6XX" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Middlewares/STM32_VISION_MODELS_PP/Inc" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/STM32Cube_FW_N6_V1.0.0/Utilities/lcd" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Model" -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Drivers/BSP/ld19_bsp" -Os -ffunction-sections -fdata-sections -Wall -fstack-usage -fcyclomatic-complexity -mcmse -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@"

clean: clean-Middlewares-2f-ThreadX-2f-Execution_Profile_Kit

clean-Middlewares-2f-ThreadX-2f-Execution_Profile_Kit:
	-$(RM) ./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.cyclo ./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.d ./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.o ./Middlewares/ThreadX/Execution_Profile_Kit/tx_execution_profile.su

.PHONY: clean-Middlewares-2f-ThreadX-2f-Execution_Profile_Kit

