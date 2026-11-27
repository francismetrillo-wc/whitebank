import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * The largest amount a request may carry: ₱1,000,000,000.00. Far above any
 * product limit, and far below what a `bigint` column or a JavaScript
 * number can hold exactly. Above it, the value is malformed (400).
 */
export const MAX_CENTAVOS = 100_000_000_000;
/** One hundred years. Far above any product limit; fits an `integer` column. */
export const MAX_TENOR_MONTHS = 1200;

/**
 * The values of a draft. Every one is optional: a missing field is left
 * alone (or left empty on creation) and `null` clears it.
 *
 * These checks are about whether a value is well formed: a whole number,
 * not negative, not absurdly large. Whether a well-formed amount or tenor
 * is allowed is the product's business and is decided in the service from
 * stored data (ADR-002 R5).
 *
 * That is why an amount or a tenor of zero is let through here, to be
 * refused by the product's limits with the limit named (422), and not as a
 * malformed value (400). It can never be within the limits: the database
 * requires every product's minimum amount and minimum tenor to be above
 * zero (`products_amount_range_is_valid`, `products_tenor_range_is_valid`).
 */
class DraftValuesDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 15000000,
    description: 'Integer centavos.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTAVOS)
  requestedAmountCentavos?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 24 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_TENOR_MONTHS)
  requestedTenorMonths?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 7800000,
    description: 'Integer centavos. More than zero.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_CENTAVOS)
  declaredMonthlyIncomeCentavos?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 1200000,
    description: 'Integer centavos. Zero means none.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTAVOS)
  monthlyObligationsCentavos?: number | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @IsOptional()
  @IsBoolean()
  consentCreditBureau?: boolean | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @IsOptional()
  @IsBoolean()
  consentDataProcessing?: boolean | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @IsOptional()
  @IsBoolean()
  consentTerms?: boolean | null;
}

export class CreateApplicationDto extends DraftValuesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  applicantId!: string;

  @ApiProperty({ example: 'PL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  productCode!: string;
}

/** The applicant and the product are not here, so they cannot be changed. */
export class UpdateApplicationDto extends DraftValuesDto {}
