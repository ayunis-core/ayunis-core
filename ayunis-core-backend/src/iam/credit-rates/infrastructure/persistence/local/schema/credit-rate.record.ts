import { Check, Column, Entity, Index, Unique } from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import {
  CREDIT_RATE_NAME_MAX_LENGTH,
  CREDITS_PER_EURO_DECIMAL_PLACES,
} from 'src/iam/credit-rates/domain/credit-rate.entity';

const decimalTransformer = {
  to: (value: number) => value,
  from: (value: string) => Number(value),
};

@Entity('credit_rates')
@Unique(['name'])
@Check(`"creditsPerEuro" > 0`)
@Index(['isDefault'], { unique: true, where: '"isDefault"' })
export class CreditRateRecord extends BaseRecord {
  @Column({ type: 'varchar', length: CREDIT_RATE_NAME_MAX_LENGTH })
  name: string;

  @Column({
    type: 'decimal',
    precision: 16,
    scale: CREDITS_PER_EURO_DECIMAL_PLACES,
    transformer: decimalTransformer,
  })
  creditsPerEuro: number;

  @Column({ type: 'boolean', default: false })
  isDefault: boolean;
}
