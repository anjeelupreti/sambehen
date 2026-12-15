import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * A streak goal: a length worth celebrating. Goals carry no money; the
 * operator decides any reward themselves, outside the app.
 */
export class StreakMilestoneDto {
  @ApiProperty({ example: 7, description: 'Days in a row that reach this goal.' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days!: number;
}

/** After the last goal: another goal every so many days, for as long as the streak lasts. */
export class StreakRepeatDto {
  @ApiProperty({ example: 30, description: 'Every this many days after the last goal.' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  every!: number;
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
    description: 'Streak goals, shortest first.',
  })
  milestones!: PlayerMilestoneDto[];

  @ApiProperty({ type: StreakRepeatDto, nullable: true })
  repeat!: StreakRepeatDto | null;

  @ApiProperty({ description: 'This check-in reached a streak goal (check-in response only).' })
  goalReached!: boolean;
}

export class CheckInCalendarDto {
  @ApiProperty({ example: '2026-12' })
  month!: string;

  @ApiProperty({ type: [String], description: 'Days checked in that month (YYYY-MM-DD).' })
  days!: string[];

  @ApiProperty({ type: [String], description: 'Days a streak goal was reached that month.' })
  goalDays!: string[];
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

  @ApiProperty({ type: StreakRepeatDto, nullable: true, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => StreakRepeatDto)
  repeat?: StreakRepeatDto | null;
}
