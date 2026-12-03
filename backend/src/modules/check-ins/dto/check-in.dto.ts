import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, Matches } from 'class-validator';

const AMOUNT_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

export class CheckInStatusDto {
  @ApiProperty({ description: 'Off when the master has switched daily check-in off.' })
  enabled!: boolean;

  @ApiProperty()
  checkedInToday!: boolean;

  @ApiProperty({ description: 'Days done in the current 7-day cycle, 0-7.', example: 3 })
  streakDay!: number;

  @ApiProperty({ description: 'Consecutive days checked in, past cycles included.', example: 10 })
  streakLength!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Bonus for completing day 7; null when it is badge only.',
  })
  rewardAmount!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The bonus this check-in just paid, on the check-in response only.',
  })
  rewarded!: string | null;
}

export class CheckInSettingsDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({ type: String, example: '5.00', description: 'Bonus on day 7. 0 for none.' })
  @IsString()
  @Matches(AMOUNT_PATTERN, { message: 'rewardAmount must be an amount like 5.00' })
  rewardAmount!: string;
}
