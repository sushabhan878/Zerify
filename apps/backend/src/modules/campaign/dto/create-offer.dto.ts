import { IsNumber, IsString, IsOptional, IsEnum, IsDateString, IsBoolean, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentModel } from '@prisma/client';

export class CreateOfferDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  compensationAmount: number;

  @IsOptional()
  @IsString()
  compensationCurrency?: string = 'USD';

  @IsOptional()
  @IsEnum(PaymentModel)
  compensationPaymentModel?: PaymentModel = PaymentModel.FIXED;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsDateString()
  responseDeadline?: string;

  @IsOptional()
  @IsString()
  customNotes?: string;

  @IsOptional()
  @IsBoolean()
  isCounterOffer?: boolean;
}

export class AcceptOfferDto {
  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}
