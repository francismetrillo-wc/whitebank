import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../auth/staff';
import { CaseHistoryService } from '../case-history/case-history.service';
import { diffFields } from '../case-history/field-changes';
import { Clock } from '../common/clock';
import { ApplicantEntity } from './applicant.entity';
import {
  applySentValues,
  createdSummary,
  EDITABLE_FIELDS,
  editableValuesOf,
  formatReference,
  SUBMITTED_SUMMARY,
  updatedSummary,
} from './application-history';
import { checkProductLimits, missingForSubmission } from './application-rules';
import type {
  CreateApplicationDto,
  UpdateApplicationDto,
} from './application.dto';
import { ApplicationEntity } from './application.entity';
import {
  type ApplicationSummaryView,
  type ApplicationView,
  TERMS_VERSION,
} from './application.types';
import { toApplicationSummary, toApplicationView } from './application.views';
import {
  applicationIncomplete,
  applicationNotFound,
  outsideProductLimits,
  unknownApplicant,
  unknownProduct,
  wrongState,
} from './applications.problems';
import { ProductEntity } from './product.entity';

/** The list is not paged in this release. It returns the newest of these. */
const LIST_LIMIT = 200;

/**
 * Creates, changes, submits and reads applications.
 *
 * A change to an existing application (update, submit) follows one pattern,
 * inside one database transaction:
 *   1. read the application with a row lock, so a second request for the
 *      same application waits here;
 *   2. check its status and the lending rules against what was just read;
 *   3. write the change;
 *   4. write the case-history entry;
 *   5. commit.
 * Creating one has no row to lock yet: it checks the rules, inserts the
 * application and writes its first history entry, in one transaction.
 * In every case, if anything fails, including the history entry, nothing
 * is stored.
 */
@Injectable()
export class ApplicationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly clock: Clock,
  ) {}

  async create(
    dto: CreateApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.dataSource.transaction(async (manager) => {
      const applicant = await manager.findOne(ApplicantEntity, {
        where: { id: dto.applicantId },
      });
      if (!applicant) throw unknownApplicant();

      const product = await manager.findOne(ProductEntity, {
        where: { code: dto.productCode },
      });
      if (!product) throw unknownProduct();

      const values = applySentValues(
        {
          requestedAmountCentavos: null,
          requestedTenorMonths: null,
          declaredMonthlyIncomeCentavos: null,
          monthlyObligationsCentavos: null,
          consentCreditBureau: false,
          consentDataProcessing: false,
          consentTerms: false,
        },
        dto,
      );
      const outsideLimits = checkProductLimits(product, values);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      const inserted = await manager.insert(ApplicationEntity, {
        ...values,
        reference: await this.nextReference(manager),
        applicantId: applicant.id,
        productId: product.id,
        status: 'DRAFT',
        createdByUserId: actor.id,
        createdAt: now,
        updatedAt: now,
      });
      const id = (inserted.identifiers[0] as { id: string }).id;

      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_CREATED',
        actor,
        fromStatus: null,
        toStatus: 'DRAFT',
        summary: createdSummary(product.name, applicant.fullName, values),
        occurredAt: now,
      });

      return this.load(manager, id);
    });
  }

  async update(
    id: string,
    dto: UpdateApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.dataSource.transaction(async (manager) => {
      const application = await this.lock(manager, id);
      if (application.status !== 'DRAFT') {
        throw wrongState(
          'This application has been submitted and can no longer be changed.',
        );
      }

      const before = editableValuesOf(application);
      const after = applySentValues(before, dto);
      const changes = diffFields(EDITABLE_FIELDS, before, after);
      // A save that changes nothing writes nothing: no update, no entry.
      if (changes.length === 0) return this.load(manager, id);

      const product = await manager.findOneByOrFail(ProductEntity, {
        id: application.productId,
      });
      const outsideLimits = checkProductLimits(product, after);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      await manager.update(ApplicationEntity, id, { ...after, updatedAt: now });
      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_UPDATED',
        actor,
        fromStatus: 'DRAFT',
        toStatus: 'DRAFT',
        summary: updatedSummary(changes),
        changes,
        occurredAt: now,
      });

      return this.load(manager, id);
    });
  }

  async submit(id: string, actor: AuthenticatedUser): Promise<ApplicationView> {
    return this.dataSource.transaction(async (manager) => {
      const application = await this.lock(manager, id);
      if (application.status !== 'DRAFT') {
        throw wrongState('This application has already been submitted.');
      }

      const missing = missingForSubmission(application);
      if (missing.length > 0) throw applicationIncomplete(missing);

      // The limits in force now, not the ones in force when it was saved.
      const product = await manager.findOneByOrFail(ProductEntity, {
        id: application.productId,
      });
      const outsideLimits = checkProductLimits(product, application);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      await manager.update(ApplicationEntity, id, {
        status: 'SUBMITTED',
        submittedByUserId: actor.id,
        submittedAt: now,
        termsVersion: TERMS_VERSION,
        updatedAt: now,
      });
      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_SUBMITTED',
        actor,
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        summary: SUBMITTED_SUMMARY,
        occurredAt: now,
      });

      return this.load(manager, id);
    });
  }

  async list(): Promise<ApplicationSummaryView[]> {
    const applications = await this.dataSource.manager.find(ApplicationEntity, {
      relations: { applicant: true, product: true },
      // References are issued in order, so they settle a tie on the time.
      order: { createdAt: 'DESC', reference: 'DESC' },
      take: LIST_LIMIT,
    });
    return applications.map(toApplicationSummary);
  }

  get(id: string): Promise<ApplicationView> {
    return this.load(this.dataSource.manager, id);
  }

  /**
   * Reads the application and locks its row until the transaction ends
   * (SELECT ... FOR UPDATE). Two requests changing the same application
   * therefore run one after the other, and the second sees what the first
   * did. TypeORM refuses this call outside a transaction.
   */
  private async lock(
    manager: EntityManager,
    id: string,
  ): Promise<ApplicationEntity> {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!application) throw applicationNotFound();
    return application;
  }

  private async load(
    manager: EntityManager,
    id: string,
  ): Promise<ApplicationView> {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id },
      relations: {
        applicant: true,
        product: true,
        createdBy: true,
        submittedBy: true,
      },
    });
    if (!application) throw applicationNotFound();
    return toApplicationView(
      application,
      await this.history.listFor(manager, id),
    );
  }

  private async nextReference(manager: EntityManager): Promise<string> {
    const rows = await manager.query<{ value: string }[]>(
      `SELECT nextval('application_reference_seq') AS value`,
    );
    return formatReference(Number(rows[0].value));
  }
}
