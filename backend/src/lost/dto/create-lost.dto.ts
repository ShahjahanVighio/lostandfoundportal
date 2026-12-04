import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateLostDto {
  @IsNotEmpty()
  title: string;

  @IsNotEmpty()
  description: string;

  @IsNotEmpty()
  location: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  isUrgent?: boolean | string;

  @IsOptional()
  @IsString()
  eventDate?: string;

  @IsOptional()
  lat?: number | string;

  @IsOptional()
  lng?: number | string;

  @IsOptional()
  @IsString()
  rewardNote?: string;
}
