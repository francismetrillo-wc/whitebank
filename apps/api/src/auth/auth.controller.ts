import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AnyRole, CurrentUser, Public } from './access.decorators';
import { AuthService } from './auth.service';
import { SignInDto, type SignInResponse } from './sign-in.dto';
import type { AuthenticatedRequest, AuthenticatedUser } from './staff';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** One of the two public routes. Everything else needs the session it returns. */
  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body() body: SignInDto): Promise<SignInResponse> {
    const result = await this.auth.signIn(body.username, body.password);
    return {
      token: result.token,
      expiresAt: result.expiresAt.toISOString(),
      user: result.user,
    };
  }

  @AnyRole()
  @ApiBearerAuth()
  @Post('sign-out')
  @HttpCode(204)
  async signOut(@Req() request: AuthenticatedRequest): Promise<void> {
    await this.auth.signOut(request.sessionToken);
  }

  @AnyRole()
  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
