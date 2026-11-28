import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { AuthenticatedUser } from './staff';

export class SignInDto {
  @ApiProperty({ example: 'paolo.tan' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  username!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password!: string;
}

export interface SignInResponse {
  /** Send as `Authorization: Bearer <token>` on every later request. */
  token: string;
  /** ISO 8601, UTC. */
  expiresAt: string;
  user: AuthenticatedUser;
}
