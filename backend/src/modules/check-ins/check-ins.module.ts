import { Module } from '@nestjs/common';
import { CheckInSettingsController, PlayerCheckInController } from './check-ins.controller';
import { CheckInsService } from './check-ins.service';

@Module({
  controllers: [PlayerCheckInController, CheckInSettingsController],
  providers: [CheckInsService],
})
export class CheckInsModule {}
