import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  IsOptional,
  IsBoolean,
  IsIn,
  IsInt,
  IsUrl,
  Max,
  Min,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { BaseFilterDto } from '@common/dto/base-filter.dto';

/** Sortable columns for the games list. Documented so clients see the set. */
export const GAME_SORT_FIELDS = [
  'name',
  'code',
  'category',
  'isActive',
  'sortOrder',
  'createdAt',
] as const;

/**
 * Suggested categories. Not enforced as an enum: operators add their own
 * over time, and rejecting an unlisted one would block data entry. Listed
 * so the documentation shows the conventional set.
 */
export const GAME_CATEGORY_SUGGESTIONS = [
  'slots',
  'table',
  'live',
  'sports',
  'lottery',
  'arcade',
  'other',
] as const;

export class CreateGameDto {
  @ApiProperty({ example: 'Golden Dragon', maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiProperty({
    example: 'GOLD_DRAGON',
    maxLength: 50,
    description: 'Stable identifier used in imports and exports. Uppercased automatically.',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/^[A-Z0-9_-]+$/, {
    message: 'code may only contain uppercase letters, digits, underscore and hyphen',
  })
  @Transform(({ value }: { value: string }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  code!: string;

  @ApiPropertyOptional({
    maxLength: 80,
    example: 'slots',
    description: `Free text. Conventional values: ${GAME_CATEGORY_SUGGESTIONS.join(', ')}.`,
  })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  @IsOptional()
  imageUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 6,
    description: 'Screenshots shown under the game in the players’ list, in order.',
  })
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(2000, { each: true })
  @IsOptional()
  screenshots?: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description: 'Where players go to play or download it. Empty clears it.',
  })
  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Enter a full link starting with https://' },
  )
  @MaxLength(2000)
  playUrl?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description: "The operator's back office for the game. Masters only. Empty clears it.",
  })
  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Enter a full link starting with https://' },
  )
  @MaxLength(2000)
  adminUrl?: string | null;

  @ApiPropertyOptional({ description: 'Position in the players’ list, lowest first.' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Show the game in the carousel on the players’ Home tab.' })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;
}

export class UpdateGameDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({
    maxLength: 80,
    description: `Free text. Conventional values: ${GAME_CATEGORY_SUGGESTIONS.join(', ')}.`,
  })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  @IsOptional()
  imageUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 6,
    description: 'Screenshots shown under the game in the players’ list, in order.',
  })
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(2000, { each: true })
  @IsOptional()
  screenshots?: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description: 'Where players go to play or download it. Empty clears it.',
  })
  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Enter a full link starting with https://' },
  )
  @MaxLength(2000)
  playUrl?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description: "The operator's back office for the game. Masters only. Empty clears it.",
  })
  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Enter a full link starting with https://' },
  )
  @MaxLength(2000)
  adminUrl?: string | null;

  @ApiPropertyOptional({ description: 'Position in the players’ list, lowest first.' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Show the game in the carousel on the players’ Home tab.' })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @ApiPropertyOptional({
    description: 'Inactive games are rejected for new transactions but keep their history.',
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class GameFilterDto extends BaseFilterDto {
  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: `Conventional values: ${GAME_CATEGORY_SUGGESTIONS.join(', ')}.`,
  })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({
    enum: GAME_SORT_FIELDS,
    description: `Sortable columns: ${GAME_SORT_FIELDS.join(', ')}.`,
  })
  @IsIn(GAME_SORT_FIELDS as unknown as string[])
  @IsOptional()
  override sortBy?: string;
}

export class GameResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, nullable: true })
  imageUrl!: string | null;

  @ApiProperty({ type: [String] })
  screenshots!: string[];

  @ApiProperty({ type: String, nullable: true })
  playUrl!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masters only; null for other staff.' })
  adminUrl!: string | null;

  @ApiProperty()
  sortOrder!: number;

  @ApiProperty()
  isFeatured!: boolean;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;
}

/** A game as players see it in their app: no codes, no back-office link. */
export class PlayerGameDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, nullable: true })
  imageUrl!: string | null;

  @ApiProperty({ type: [String] })
  screenshots!: string[];

  @ApiProperty({ type: String, nullable: true })
  playUrl!: string | null;

  @ApiProperty()
  isFeatured!: boolean;
}
