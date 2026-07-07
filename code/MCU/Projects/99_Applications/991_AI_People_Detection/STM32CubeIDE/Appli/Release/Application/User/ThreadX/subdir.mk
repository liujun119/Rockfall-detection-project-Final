################################################################################
# Automatically-generated file. Do not edit!
# Toolchain: GNU Tools for STM32 (14.3.rel1)
################################################################################

# Add inputs and outputs from these tool invocations to the build variables 
S_UPPER_SRCS += \
D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App/tx_initialize_low_level.S 

OBJS += \
./Application/User/ThreadX/tx_initialize_low_level.o 

S_UPPER_DEPS += \
./Application/User/ThreadX/tx_initialize_low_level.d 


# Each subdirectory must supply rules for building sources it contributes
Application/User/ThreadX/tx_initialize_low_level.o: D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App/tx_initialize_low_level.S Application/User/ThreadX/subdir.mk
	arm-none-eabi-gcc -mcpu=cortex-m55 -DTX_SINGLE_MODE_SECURE -DTX_INCLUDE_USER_DEFINE_FILE -DTX_EXECUTION_PROFILE_ENABLE -c -I"D:/liujun/Lidar/railway-rockfall-detection/code/MCU/Projects/99_Applications/991_AI_People_Detection/Appli/ThreadX/App" -x assembler-with-cpp -MMD -MP -MF"$(@:%.o=%.d)" -MT"$@" --specs=nano.specs -mfpu=fpv5-d16 -mfloat-abi=hard -mthumb -o "$@" "$<"

clean: clean-Application-2f-User-2f-ThreadX

clean-Application-2f-User-2f-ThreadX:
	-$(RM) ./Application/User/ThreadX/tx_initialize_low_level.d ./Application/User/ThreadX/tx_initialize_low_level.o

.PHONY: clean-Application-2f-User-2f-ThreadX

