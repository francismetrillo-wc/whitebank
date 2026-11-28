import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/**
 * One instalment of a loan's repayment schedule, exactly as the core
 * returned it. Rows are only ever inserted; a database trigger refuses any
 * UPDATE, DELETE or TRUNCATE.
 */
@Entity('repayment_instalments')
export class RepaymentInstalmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'loan_account_id', type: 'uuid' })
  loanAccountId!: string;

  /** 1 for the first instalment. */
  @Column({ type: 'integer' })
  number!: number;

  /** ISO date. */
  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({
    name: 'principal_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  principalCentavos!: number;

  @Column({
    name: 'interest_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  interestCentavos!: number;

  @Column({
    name: 'amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  amountCentavos!: number;
}
