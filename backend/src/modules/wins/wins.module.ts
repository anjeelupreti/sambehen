import { Module } from '@nestjs/common';
import { ReferralsModule } from '@modules/referrals/referrals.module';
import { PlayerWinsController, StaffWinsController } from './wins.controller';
import { WinsService } from './wins.service';

@Module({
  imports: [ReferralsModule],
  controllers: [StaffWinsController, PlayerWinsController],
  providers: [WinsService],
})
export class WinsModule {}
