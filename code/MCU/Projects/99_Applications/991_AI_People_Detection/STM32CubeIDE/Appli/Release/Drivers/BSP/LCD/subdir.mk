################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
C_SRCS += \
D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/LCD/bsp_lcd.c 

OBJS += \
./Drivers/BSP/LCD/bsp_lcd.o 

C_DEPS += \
./Drivers/BSP/LCD/bsp_lcd.d 


# Each subdirectory must supply rules for building sources it contributes
Drivers/BSP/LCD/bsp_lcd.o: D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/LCD/bsp_lcd.c Drivers/BSP/LCD/subdir.mk
	arm-none-eabi-gcc "$<" -mcpu=cortex-m55 -std=gnu11 -DUSE_HAL_DRIVER -DSTM32N647xx -DBSP_UART_RX_DISABLE -DTX_SINGLE_MODE_SECURE -DTX_INCLUDE_USER_DEFINE_FILE -DTX_HAS_PARALLEL_NETWORKS=0 -DTX_EXECUTION_PROFILE_ENABLE -DLL_ATON_PLATFORM=LL_ATON_PLAT_STM32N6 -DLL_ATON_OSAL=LL_ATON_OSAL_THREADX -DLL_ATON_SW_FALLBACK -c -I../../../Appli/Core/Inc -I../../../Secure_nsclib -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Device/ST/STM32N6xx/Include -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc/Legacy -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Include -I"D:/Software_Package/Software_Package/Drivers/BSP/NORFlash" -I"D:/Software_Package/Software_Package/Drivers/BSP/HyperRAM" -I"D:/Software_Package/Software_Package/Drivers/BSP/LED" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/LCD" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/BUS" -I"D:/Software_Package/Software_Package/Drivers/BSP/UART" -I"D:/Software_Package/Software_Package/STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/DSP/Include" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/ports/cortex_m55/gnu/inc" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/common/inc" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/utility/execution_profile_kit" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_ISP/isp/Inc" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_ISP/evision/Inc" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_ISP" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA/sensors" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA/sensors/imx335" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_CAMERA" -I"D:/Software_Package/Software_Package/Middlewares/AI/Inc" -I"D:/Software_Package/Software_Package/Middlewares/AI/Npu/ll_aton" -I"D:/Software_Package/Software_Package/Middlewares/AI/Npu/Devices/STM32N6XX" -I"D:/Software_Package/Software_Package/Middlewares/STM32_VISION_MODELS_PP/Inc" -I"D:/Software_Package/Software_Package/STM32Cube_FW_N6_V1.0.0/Utilities/lcd" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Model" -Os -ffunction-sections -fdata-sections -Wall -fstack-usage -fcyclomatic-complexity -mcmse -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@"

clean: clean-Drivers-2f-BSP-2f-LCD

clean-Drivers-2f-BSP-2f-LCD:
	-$(RM) ./Drivers/BSP/LCD/bsp_lcd.cyclo ./Drivers/BSP/LCD/bsp_lcd.d ./Drivers/BSP/LCD/bsp_lcd.o ./Drivers/BSP/LCD/bsp_lcd.su

.PHONY: clean-Drivers-2f-BSP-2f-LCD

