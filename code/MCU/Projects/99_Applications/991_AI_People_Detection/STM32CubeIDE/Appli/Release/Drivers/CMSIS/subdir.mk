################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
C_SRCS += \
D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/Core/Src/system_stm32n6xx_s.c 

OBJS += \
./Drivers/CMSIS/system_stm32n6xx_s.o 

C_DEPS += \
./Drivers/CMSIS/system_stm32n6xx_s.d 


# Each subdirectory must supply rules for building sources it contributes
Drivers/CMSIS/system_stm32n6xx_s.o: D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/Core/Src/system_stm32n6xx_s.c Drivers/CMSIS/subdir.mk
	arm-none-eabi-gcc "$<" -mcpu=cortex-m55 -std=gnu11 -DUSE_HAL_DRIVER -DSTM32N647xx -DBSP_UART_RX_DISABLE -DTX_SINGLE_MODE_SECURE -DTX_INCLUDE_USER_DEFINE_FILE -DTX_HAS_PARALLEL_NETWORKS=0 -DTX_EXECUTION_PROFILE_ENABLE -DLL_ATON_PLATFORM=LL_ATON_PLAT_STM32N6 -DLL_ATON_OSAL=LL_ATON_OSAL_THREADX -DLL_ATON_SW_FALLBACK -c -I../../../Appli/Core/Inc -I../../../Secure_nsclib -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Device/ST/STM32N6xx/Include -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc/Legacy -I../../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Include -I"D:/Software_Package/Software_Package/Drivers/BSP/NORFlash" -I"D:/Software_Package/Software_Package/Drivers/BSP/HyperRAM" -I"D:/Software_Package/Software_Package/Drivers/BSP/LED" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/LCD" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Drivers/BSP/BUS" -I"D:/Software_Package/Software_Package/Drivers/BSP/UART" -I"D:/Software_Package/Software_Package/STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/DSP/Include" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/ports/cortex_m55/gnu/inc" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/common/inc" -I"D:/Software_Package/Software_Package/Middlewares/THREADX/utility/execution_profile_kit" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_ISP/isp/Inc" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_ISP/evision/Inc" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_ISP" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA/sensors" -I"D:/Software_Package/Software_Package/Middlewares/STM32_MW_CAMERA/sensors/imx335" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Appli/STM32_MW_CAMERA" -I"D:/Software_Package/Software_Package/Middlewares/AI/Inc" -I"D:/Software_Package/Software_Package/Middlewares/AI/Npu/ll_aton" -I"D:/Software_Package/Software_Package/Middlewares/AI/Npu/Devices/STM32N6XX" -I"D:/Software_Package/Software_Package/Middlewares/STM32_VISION_MODELS_PP/Inc" -I"D:/Software_Package/Software_Package/STM32Cube_FW_N6_V1.0.0/Utilities/lcd" -I"D:/Software_Package/Software_Package/Projects/99_Applications/991_AI_People_Detection/Model" -Os -ffunction-sections -fdata-sections -Wall -fstack-usage -fcyclomatic-complexity -mcmse -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@"

clean: clean-Drivers-2f-CMSIS

clean-Drivers-2f-CMSIS:
	-$(RM) ./Drivers/CMSIS/system_stm32n6xx_s.cyclo ./Drivers/CMSIS/system_stm32n6xx_s.d ./Drivers/CMSIS/system_stm32n6xx_s.o ./Drivers/CMSIS/system_stm32n6xx_s.su

.PHONY: clean-Drivers-2f-CMSIS

