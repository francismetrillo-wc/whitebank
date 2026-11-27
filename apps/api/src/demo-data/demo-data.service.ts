import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicantEntity } from '../applications/applicant.entity';
import { ProductEntity } from '../applications/product.entity';
import { hashPassword } from '../auth/password';
import { UserEntity } from '../auth/user.entity';
import type { EnvironmentVariables } from '../config/env.validation';
import { DEMO_APPLICANTS } from './demo-applicants';
import { DEMO_PRODUCT } from './demo-product';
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
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(ApplicantEntity)
    private readonly applicants: Repository<ApplicantEntity>,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedUsers();
    await this.seedProduct();
    await this.seedApplicants();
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

  async seedProduct(): Promise<void> {
    await this.products.upsert(DEMO_PRODUCT, ['code']);
    this.logger.log(`Seeded the ${DEMO_PRODUCT.name} product`);
  }

  async seedApplicants(): Promise<void> {
    await this.applicants.upsert([...DEMO_APPLICANTS], ['reference']);
    this.logger.log(`Seeded ${DEMO_APPLICANTS.length} demo applicants`);
  }
}
