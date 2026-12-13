import { registerAs } from '@nestjs/config';

export const subscriptionsConfig = registerAs('subscriptions', () => ({
  pricePerSeatMonthly: Number(process.env.SUBSCRIPTIONS_PRICE_PER_SEAT_MONTHLY),
  pricePerSeatYearly: Number(process.env.SUBSCRIPTIONS_PRICE_PER_SEAT_YEARLY),
  trialCredits: Number(process.env.TRIAL_CREDITS) || 15_000_000,
}));
