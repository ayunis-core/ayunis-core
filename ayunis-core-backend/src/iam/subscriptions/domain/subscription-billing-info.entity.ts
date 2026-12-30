import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

export interface SubscriptionBillingInfoParams {
  id?: UUID;
  createdAt?: Date;
  updatedAt?: Date;
  companyName: string;
  subText?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  country: string;
  vatNumber?: string;
}
export class SubscriptionBillingInfo {
  id: UUID;
  createdAt: Date;
  updatedAt: Date;
  companyName: string;
  subText?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  country: string;
  vatNumber?: string;

  constructor(params: SubscriptionBillingInfoParams) {
    this.id = params.id ?? randomUUID();
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
    this.companyName = params.companyName;
    this.street = params.street;
    this.houseNumber = params.houseNumber;
    this.subText = params.subText;
    this.postalCode = params.postalCode;
    this.city = params.city;
    this.country = params.country;
    this.vatNumber = params.vatNumber;
  }

  /** What appears on an invoice, without the record's identity. */
  details() {
    return {
      companyName: this.companyName,
      street: this.street,
      houseNumber: this.houseNumber,
      postalCode: this.postalCode,
      city: this.city,
      country: this.country,
      vatNumber: this.vatNumber,
      subText: this.subText,
    };
  }

  hasSameDetails(other: SubscriptionBillingInfo): boolean {
    const own = this.details();
    const others = other.details();
    return (Object.keys(own) as (keyof typeof own)[]).every(
      (field) => own[field] === others[field],
    );
  }
}
