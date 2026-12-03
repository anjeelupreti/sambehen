import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const AMOUNT_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

export class StreakMilestoneDto {
  @ApiProperty({ example: 7, description: 'Days in a row that earn this reward.' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days!: number;

  @ApiProperty({ type: String, example: '5.00', description: 'Bonus paid on reaching it.' })
  @IsString()
  @Matches(AMOUNT_PATTERN, { message: 'amount must be an amount like 5.00' })
  amount!: string;
}

export class PlayerMilestoneDto extends StreakMilestoneDto {
  @ApiProperty({ description: 'Already reached in the current streak.' })
  reached!: boolean;
}

export class CheckInStatusDto {
  @ApiProperty({ description: 'Off when the master has switched daily check-in off.' })
  enabled!: boolean;

  @ApiProperty({ type: String, format: 'date', description: "Today, in the business's timezone." })
  today!: string;

  @ApiProperty()
  checkedInToday!: boolean;

  @ApiProperty({
    description:
      'Days in a row so far. Counts yesterday’s streak until the day is over, so it is still worth checking in.',
    example: 12,
  })
  streakLength!: number;

  @ApiProperty({ example: 30 })
  longestStreak!: number;

  @ApiProperty({
    type: [PlayerMilestoneDto],
    description: 'Rewards by streak length, shortest first.',
  })
  milestones!: PlayerMilestoneDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The bonus this check-in just paid, on the check-in response only.',
  })
  rewarded!: string | null;
}

export class CheckInCalendarDto {
  @ApiProperty({ example: '2026-12' })
  month!: string;

  @ApiProperty({ type: [String], description: 'Days checked in that month (YYYY-MM-DD).' })
  days!: string[];

  @ApiProperty({ type: [String], description: 'Days a streak reward was paid that month.' })
  rewardDays!: string[];
}

export class CheckInSettingsDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({ type: [StreakMilestoneDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => StreakMilestoneDto)
  milestones!: StreakMilestoneDto[];
}
