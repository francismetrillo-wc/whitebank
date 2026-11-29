import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsString, Matches, Max, Min } from 'class-validator';
import {
  MAX_CENTAVOS,
  MAX_TENOR_MONTHS,
} from '../applications/application.dto';

/** A key or a reference from outside: 1 to 100 printable ASCII characters. */
export const PRINTABLE_ASCII_1_TO_100 = /^[\x20-\x7E]{1,100}$/;

/**
 * An application as the borrower's app sends it: complete, in one request.
 *
 * Every field is required, because an application from the app is never a
 * draft. The checks here are the ones a staff member's draft gets, about
 * whether a value is well formed and nothing else (ADR-002 R5). Whether an
 * amount or a tenor is allowed, and whether each consent was given, is
 * decided in the service from stored data, by the rules that decide a staff
 * member's application.
 */
export class ChannelApplicationDto {
  @ApiProperty({
    example: 'CUS-0001',
    description: "The core's reference for the customer.",
  })
  @IsString()
  @Matches(PRINTABLE_ASCII_1_TO_100, {
    message: 'customerReference must be 1 to 100 printable ASCII characters',
  })
  customerReference!: string;

  @ApiProperty({ example: 15000000, description: 'Integer centavos.' })
  @IsInt()
  @Min(0)
  @Max(MAX_CENTAVOS)
  requestedAmountCentavos!: number;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  @Max(MAX_TENOR_MONTHS)
  requestedTenorMonths!: number;

  @ApiProperty({
    example: 7800000,
    description: 'Integer centavos. More than zero.',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_CENTAVOS)
  declaredMonthlyIncomeCentavos!: number;

  @ApiProperty({
    example: 1200000,
    description: 'Integer centavos. Zero means none.',
  })
  @IsInt()
  @Min(0)
  @Max(MAX_CENTAVOS)
  monthlyObligationsCentavos!: number;

  @ApiProperty()
  @IsBoolean()
  consentCreditBureau!: boolean;

  @ApiProperty()
  @IsBoolean()
  consentDataProcessing!: boolean;

  @ApiProperty()
  @IsBoolean()
  consentTerms!: boolean;
}

/**
 * A report that a customer's bank statements are given. The customer is
 * named so that lending can refuse a report about another customer's
 * application; lending asks the customer profile service about its own
 * applicant, whoever is named here (ADR-005 R9).
 */
export class ChannelStatementsDto {
  @ApiProperty({
    example: 'CUS-0002',
    description: "The core's reference for the customer.",
  })
  @IsString()
  @Matches(PRINTABLE_ASCII_1_TO_100, {
    message: 'customerReference must be 1 to 100 printable ASCII characters',
  })
  customerReference!: string;
}
