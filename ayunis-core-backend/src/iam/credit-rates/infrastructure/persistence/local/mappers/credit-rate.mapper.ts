import { Injectable } from '@nestjs/common';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { CreditRateRecord } from 'src/iam/credit-rates/infrastructure/persistence/local/schema/credit-rate.record';

@Injectable()
export class CreditRateMapper {
  toRecord(creditRate: CreditRate): CreditRateRecord {
    const record = new CreditRateRecord();
    record.id = creditRate.id;
    record.name = creditRate.name;
    record.creditsPerEuro = creditRate.creditsPerEuro;
    record.isDefault = creditRate.isDefault;
    record.createdAt = creditRate.createdAt;
    record.updatedAt = creditRate.updatedAt;
    return record;
  }

  toDomain(record: CreditRateRecord): CreditRate {
    return new CreditRate({
      id: record.id,
      name: record.name,
      creditsPerEuro: record.creditsPerEuro,
      isDefault: record.isDefault,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }
}
