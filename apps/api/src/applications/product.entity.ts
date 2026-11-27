import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/** A loan product and the limits it allows. Seeded; there is one. */
@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ type: 'text', unique: true })
  code!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({
    name: 'min_amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  minAmountCentavos!: number;

  @Column({
    name: 'max_amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  maxAmountCentavos!: number;

  @Column({ name: 'min_tenor_months', type: 'integer' })
  minTenorMonths!: number;

  @Column({ name: 'max_tenor_months', type: 'integer' })
  maxTenorMonths!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
