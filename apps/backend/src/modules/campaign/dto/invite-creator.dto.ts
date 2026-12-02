import { IsNumber, IsString, IsNotEmpty, IsOptional, IsEnum, IsDateString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentModel } from '@prisma/client';

export class InviteCreatorDto {
  @IsString()
  @IsNotEmpty()
  influencerProfileId: string;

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
}
