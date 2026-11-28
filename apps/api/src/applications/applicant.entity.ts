import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/**
 * A person a loan can be applied for, and what the bank has on file for
 * them. Seeded and synthetic. The income and obligations here are only a
 * starting point for a form: an application stores its own declared figures.
 */
@Entity('applicants')
export class ApplicantEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  /** For example APL-0001. Stable across restarts; the seeding upserts on it. */
  @Column({ type: 'text', unique: true })
  reference!: string;

  @Column({ name: 'full_name', type: 'text' })
  fullName!: string;

  /** A calendar date, kept as text (1995-03-14) so no time zone can shift it. */
  @Column({ name: 'date_of_birth', type: 'date' })
  dateOfBirth!: string;

  @Column({ name: 'employer_name', type: 'text' })
  employerName!: string;

  @Column({ name: 'employed_since', type: 'date' })
  employedSince!: string;

  @Column({
    name: 'monthly_income_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  monthlyIncomeCentavos!: number;

  @Column({
    name: 'monthly_obligations_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  monthlyObligationsCentavos!: number;

  /** The core's own reference for this customer, for example CUS-0001. */
  @Column({
    name: 'core_customer_reference',
    type: 'text',
    nullable: true,
    unique: true,
  })
  coreCustomerReference!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
