import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { hashPassword } from '../auth/password';
import { UserEntity } from '../auth/user.entity';
import type { EnvironmentVariables } from '../config/env.validation';
import { DEMO_USERS } from './demo-users';

/**
 * Puts the seeded demo data in place every time the API starts, after the
 * migrations have run. Each write is an upsert on a natural key, so starting
 * twice changes nothing and the one-command run needs no separate seed step.
 */
@Injectable()
export class DemoDataService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoDataService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedUsers();
  }

  async seedUsers(): Promise<void> {
    const password = this.config.get('DEMO_PASSWORD', { infer: true });
    const users = await Promise.all(
      DEMO_USERS.map(async (user) => ({
        ...user,
        // One shared demo password, each user with its own salt.
        passwordHash: await hashPassword(password),
      })),
    );
    await this.users.upsert(users, ['username']);
    this.logger.log(`Seeded ${users.length} demo staff users`);
  }
}
