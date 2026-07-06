################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
C_SRCS += \
D:/Software_Package/Software_Package/Drivers/BSP/ld19_bsp/ld19_bsp.c 

OBJS += \
./Drivers/BSP/ld19_bsp/ld19_bsp.o 

C_DEPS += \
./Drivers/BSP/ld19_bsp/ld19_bsp.d 


# Each subdirectory must supply rules for building sources it contributes
Drivers/BSP/ld19_bsp/ld19_bsp.o: D:/Software_Package/Software_Package/Drivers/BSP/ld19_bsp/ld19_bsp.c Drivers/BSP/ld19_bsp/subdir.mk
	arm-none-eabi-gcc "$<" -mcpu=cortex-m55 -std=gnu11 -DUSE_HAL_DRIVER -DSTM32N647xx -c -I../../../Appli/Core/Inc -I"D:/Software_Package/Software_Package/Projects/05_Serial/bsp/ld19_bsp" -I../../../Secure_nsclib -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Device/ST/STM32N6xx/Include -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc/Legacy -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Include -I"D:/Software_Package/Software_Package/Drivers/BSP" -Os -ffunction-sections -fdata-sections -Wall -fstack-usage -fcyclomatic-complexity -mcmse -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@"

clean: clean-Drivers-2f-BSP-2f-ld19_bsp

clean-Drivers-2f-BSP-2f-ld19_bsp:
	-$(RM) ./Drivers/BSP/ld19_bsp/ld19_bsp.cyclo ./Drivers/BSP/ld19_bsp/ld19_bsp.d ./Drivers/BSP/ld19_bsp/ld19_bsp.o ./Drivers/BSP/ld19_bsp/ld19_bsp.su

.PHONY: clean-Drivers-2f-BSP-2f-ld19_bsp

