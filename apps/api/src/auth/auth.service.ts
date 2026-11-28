import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { Clock } from '../common/clock';
import { Edition } from '../config/edition';
import type { EnvironmentVariables } from '../config/env.validation';
import { invalidCredentials } from './auth.problems';
import { hashPassword, verifyPassword } from './password';
import { SessionEntity } from './session.entity';
import { type AuthenticatedUser, CHANNEL_ROLE } from './staff';
import { UserEntity } from './user.entity';

/** A session ends eight hours after sign-in, or at sign-out. */
export const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;

/**
 * Compared against when the username does not exist, so that an unknown
 * username costs the same hashing work as a wrong password and the response
 * time does not reveal which usernames exist.
 */
const hashForUnknownUser = hashPassword(randomBytes(16).toString('hex'));

export interface SignInResult {
  /** Returned once, to the caller. Only its hash is stored. */
  token: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(SessionEntity)
    private readonly sessions: Repository<SessionEntity>,
    private readonly clock: Clock,
    private readonly edition: Edition,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async signIn(username: string, password: string): Promise<SignInResult> {
    const user = await this.users.findOne({ where: { username } });
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? (await hashForUnknownUser),
    );
    if (!user || !passwordMatches) throw invalidCredentials();

    const now = this.clock.now();
    // Housekeeping: a session that has expired is of no use to anyone.
    await this.sessions.delete({ expiresAt: LessThanOrEqual(now) });

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
    await this.sessions.insert({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt,
    });

    return { token, expiresAt, user: toAuthenticatedUser(user) };
  }

  /** The user a token belongs to, or null if it is unknown or has expired. */
  async authenticate(token: string): Promise<AuthenticatedUser | null> {
    const session = await this.sessions.findOne({
      where: { tokenHash: hashToken(token) },
      relations: { user: true },
    });
    if (!session) return null;
    // Expired from the stated moment on: at exactly expiresAt it is refused.
    if (session.expiresAt.getTime() <= this.clock.now().getTime()) return null;

    return toAuthenticatedUser(session.user);
  }

  /**
   * The channel identity, when the token is the channel's credential, or
   * null (ADR-005 R5). Only in edition 2.0: in edition 1.0 no token is a
   * credential. The comparison is of two digests of equal length, in
   * constant time, so that neither the credential nor its length can be
   * learned from how long a refusal takes.
   */
  async authenticateChannel(token: string): Promise<AuthenticatedUser | null> {
    if (!this.edition.hasBorrowerJourney) return null;
    const credential = this.config.get('CHANNEL_API_KEY', { infer: true });
    if (!credential) return null;
    const same = timingSafeEqual(
      createHash('sha256').update(token).digest(),
      createHash('sha256').update(credential).digest(),
    );
    if (!same) return null;
    const user = await this.users.findOne({ where: { role: CHANNEL_ROLE } });
    return user ? toAuthenticatedUser(user) : null;
  }

  async signOut(token: string): Promise<void> {
    await this.sessions.delete({ tokenHash: hashToken(token) });
  }
}

/** Sessions are looked up by this hash, so a leaked database holds no usable token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Copies only what the rest of the API may see. The password hash stays behind. */
function toAuthenticatedUser(user: UserEntity): AuthenticatedUser {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    authorityLimitCentavos: user.authorityLimitCentavos,
  };
}
