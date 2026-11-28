import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  MAX_CENTAVOS,
  MAX_TENOR_MONTHS,
} from '../applications/application.dto';
import { REVIEW_REASON_CODES, type ReviewReasonCode } from './review-reasons';
import {
  RECOMMENDATION_OUTCOMES,
  type RecommendationOutcome,
} from './review-rules';

/** Text a person wrote, without the spaces around it. */
const trimmed = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/**
 * A loan officer's recommendation. These checks are about whether the
 * request is well formed. Whether the terms are allowed, and whether a
 * reason is needed, are lending rules and are decided in the service from
 * stored data (ADR-002 R5). Note that the request does not say whether it
 * is an override: the API works that out.
 */
export class RecommendDto {
  @ApiProperty({ enum: RECOMMENDATION_OUTCOMES })
  @IsIn(RECOMMENDATION_OUTCOMES)
  outcome!: RecommendationOutcome;

  @ApiPropertyOptional({
    type: Number,
    example: 12000000,
    description: 'Integer centavos. For an approval only.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_CENTAVOS)
  amountCentavos?: number;

  @ApiPropertyOptional({
    type: Number,
    example: 36,
    description: 'For an approval only.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_TENOR_MONTHS)
  tenorMonths?: number;

  @ApiPropertyOptional({ enum: REVIEW_REASON_CODES })
  @IsOptional()
  @IsIn(REVIEW_REASON_CODES)
  reasonCode?: ReviewReasonCode;

  @ApiPropertyOptional({ minLength: 10, maxLength: 500 })
  @IsOptional()
  @trimmed()
  @IsString()
  @Length(10, 500)
  rationale?: string;
}

/** An approver's decline: always with a reason and a note. */
export class DeclineDto {
  @ApiProperty({ enum: REVIEW_REASON_CODES })
  @IsIn(REVIEW_REASON_CODES)
  reasonCode!: ReviewReasonCode;

  @ApiProperty({ minLength: 10, maxLength: 500 })
  @trimmed()
  @IsString()
  @Length(10, 500)
  note!: string;
}

/** An approver's return of a case to the loan officer, with what is wanted. */
export class ReturnDto {
  @ApiProperty({ minLength: 10, maxLength: 500 })
  @trimmed()
  @IsString()
  @Length(10, 500)
  note!: string;
}
