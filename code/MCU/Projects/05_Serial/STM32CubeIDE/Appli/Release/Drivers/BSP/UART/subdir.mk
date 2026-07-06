################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
C_SRCS += \
D:/Software_Package/Software_Package/Drivers/BSP/UART/uart.c 

OBJS += \
./Drivers/BSP/UART/uart.o 

C_DEPS += \
./Drivers/BSP/UART/uart.d 


# Each subdirectory must supply rules for building sources it contributes
Drivers/BSP/UART/uart.o: D:/Software_Package/Software_Package/Drivers/BSP/UART/uart.c Drivers/BSP/UART/subdir.mk
	arm-none-eabi-gcc "$<" -mcpu=cortex-m55 -std=gnu11 -DUSE_HAL_DRIVER -DSTM32N647xx -c -I../../../Appli/Core/Inc -I"D:/Software_Package/Software_Package/Projects/05_Serial/bsp/ld19_bsp" -I../../../Secure_nsclib -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Device/ST/STM32N6xx/Include -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/STM32N6xx_HAL_Driver/Inc/Legacy -I../../../../../STM32Cube_FW_N6_V1.0.0/Drivers/CMSIS/Include -I"D:/Software_Package/Software_Package/Drivers/BSP" -Os -ffunction-sections -fdata-sections -Wall -fstack-usage -fcyclomatic-complexity -mcmse -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@"

clean: clean-Drivers-2f-BSP-2f-UART

clean-Drivers-2f-BSP-2f-UART:
	-$(RM) ./Drivers/BSP/UART/uart.cyclo ./Drivers/BSP/UART/uart.d ./Drivers/BSP/UART/uart.o ./Drivers/BSP/UART/uart.su

.PHONY: clean-Drivers-2f-BSP-2f-UART

