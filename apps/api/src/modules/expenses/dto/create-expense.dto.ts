import {
  IsString,
  IsNumber,
  IsPositive,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
  IsDateString,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum SplitType {
  EQUALLY = 'EQUALLY',
  BY_PERCENTAGE = 'BY_PERCENTAGE',
  BY_AMOUNT = 'BY_AMOUNT',
  BY_SHARES = 'BY_SHARES',
}

export enum Category {
  FOOD = 'FOOD',
  TRANSPORT = 'TRANSPORT',
  ACCOMMODATION = 'ACCOMMODATION',
  ENTERTAINMENT = 'ENTERTAINMENT',
  SHOPPING = 'SHOPPING',
  HEALTH = 'HEALTH',
  UTILITIES = 'UTILITIES',
  OTHER = 'OTHER',
}

export class ShareInputDto {
  @ApiProperty()
  @IsString()
  userId: string;

  @ApiPropertyOptional({ description: 'Percentual (para BY_PERCENTAGE)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  percentage?: number;

  @ApiPropertyOptional({ description: 'Valor fixo (para BY_AMOUNT)' })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  amount?: number;

  @ApiPropertyOptional({ description: 'Número de partes (para BY_SHARES)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  shares?: number;
}

export class CreateExpenseDto {
  @ApiProperty({ example: 'Jantar no restaurante' })
  @IsString()
  description: string;

  @ApiProperty({ example: 150.0 })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ example: 'user_id_aqui' })
  @IsString()
  paidById: string;

  @ApiPropertyOptional({ enum: Category, default: 'OTHER' })
  @IsOptional()
  @IsEnum(Category)
  category?: Category;

  @ApiProperty({ enum: SplitType })
  @IsEnum(SplitType)
  splitType: SplitType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiProperty({ type: [ShareInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ShareInputDto)
  shares: ShareInputDto[];
}
