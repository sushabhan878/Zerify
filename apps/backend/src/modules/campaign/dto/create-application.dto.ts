import { IsString, IsOptional, IsNumber, IsArray, IsUUID, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateApplicationDto {
  @IsOptional()
  @IsUUID()
  socialAccountId?: string;

  @IsOptional()
  @IsString()
  applicationMessage?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  proposedAmount?: number;

  @IsOptional()
  @IsString()
  proposedCurrency?: string = 'USD';

  @IsOptional()
  @IsString()
  contentIdea?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  portfolioUrls?: string[];
}
