import { ArrayMaxSize, IsArray, IsOptional, IsString, IsNumber, IsBoolean, IsEnum, Min, Max } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { PaymentModel } from '@prisma/client';

export enum CampaignSortOption {
  BEST_MATCH = 'BEST_MATCH',
  NEWEST = 'NEWEST',
  HIGHEST_BUDGET = 'HIGHEST_BUDGET',
  LOWEST_BUDGET = 'LOWEST_BUDGET',
  DEADLINE = 'DEADLINE',
  MOST_RELEVANT = 'MOST_RELEVANT',
}

const splitList = ({ value }: { value: unknown }) => typeof value === 'string' ? value.split('|') : value;
const parseBoolean = ({ value }: { value: unknown }) => value === undefined ? undefined : value === true || value === 'true';

export class DiscoverCampaignsQueryDto {
  @IsOptional()
  @Transform(splitList)
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  ids?: string[];

  @IsOptional()
  @Transform(splitList)
  @IsArray()
  @ArrayMaxSize(80)
  @IsString({ each: true })
  industries?: string[];

  @IsOptional()
  @Transform(splitList)
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  deliverableTypes?: string[];

  @IsOptional()
  @Transform(splitList)
  @IsArray()
  @ArrayMaxSize(8)
  @IsEnum(PaymentModel, { each: true })
  paymentModels?: PaymentModel[];

  @IsOptional()
  @IsString()
  budgetCurrency?: string;

  @IsOptional()
  @Transform(parseBoolean)
  @IsBoolean()
  verifiedBrandsOnly?: boolean;

  @IsOptional()
  @Transform(parseBoolean)
  @IsBoolean()
  fundedOnly?: boolean;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  objective?: string;

  @IsOptional()
  @IsEnum(PaymentModel)
  paymentModel?: PaymentModel;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minBudget?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxBudget?: number;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minFollowers?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxFollowers?: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === true || value === 'true',
  )
  @IsBoolean()
  verifiedOnly?: boolean;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === true || value === 'true',
  )
  @IsBoolean()
  eligibleOnly?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minMatchScore?: number;

  @IsOptional()
  @IsEnum(CampaignSortOption)
  sort?: CampaignSortOption = CampaignSortOption.NEWEST;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50)
  limit?: number = 50;
}
