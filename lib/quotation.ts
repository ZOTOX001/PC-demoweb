import { formatINR } from './format';

export const PRICE_NOTICE = 'Prices are indicative and subject to market fluctuations and availability. Request a quotation for the latest pricing.';

export function indicativePrice(amount: number) {
  return amount > 0 ? `Est. ${formatINR(amount)}` : 'Request Price';
}

export function estimateTotal(amount: number, incomplete = false) {
  if (incomplete) return amount > 0 ? `${indicativePrice(amount)} for priced items + unpriced items` : 'Request Price';
  return indicativePrice(amount);
}
