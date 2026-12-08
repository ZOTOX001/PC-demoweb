import { formatINR } from './format';
import { Store } from './types';

export const DEFAULT_PHONE_DISPLAY = '+91 99900 11431';
export const DEFAULT_SECONDARY_PHONE = '+91 78383 92893';
export const DEFAULT_WHATSAPP_DIGITS = '919990011431';

export function getWhatsAppDigits(store?: Pick<Store, 'whatsappNumber' | 'phone'> | null): string {
  const raw = store?.whatsappNumber || store?.phone || DEFAULT_WHATSAPP_DIGITS;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits || DEFAULT_WHATSAPP_DIGITS;
}

export function getPhoneHref(phone?: string): string {
  const raw = phone || DEFAULT_PHONE_DISPLAY;
  const cleaned = raw.replace(/[^0-9+]/g, '');
  return `tel:${cleaned.startsWith('+') ? cleaned : `+${cleaned}`}`;
}

export function buildWhatsAppUrl(
  message: string,
  store?: Pick<Store, 'whatsappNumber' | 'phone'> | null
): string {
  const digits = getWhatsAppDigits(store);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildProductQuoteMessage(params: {
  title: string;
  price: number;
  sku?: string;
  isPrebuilt?: boolean;
}): string {
  const kind = params.isPrebuilt ? 'Prebuilt PC' : 'PC Component';
  const skuPart = params.sku ? ` (SKU: ${params.sku})` : '';
  return [
    `Hi GamingPcWala, I'd like a quote & delivery confirmation for this ${kind}:`,
    `${params.title}${skuPart}`,
    `Listed Price: ${formatINR(params.price)} (incl. GST)`,
    `Please share availability and home delivery timeline.`,
  ].join('\n');
}

export function buildCustomPcQuoteMessage(params: {
  buildName: string;
  parts: { category: string; name: string; price: number }[];
  assemblyRequested: boolean;
  assemblyFee: number;
  grandTotal: number;
}): string {
  const lines = [
    `Hi GamingPcWala, please share your best quote & delivery timeline for my custom PC build:`,
    `Build: ${params.buildName}`,
    '',
    ...params.parts.map(
      (p) => `- ${p.category.toUpperCase()}: ${p.name} (${formatINR(p.price)})`
    ),
    ...(params.assemblyRequested
      ? [`- Professional Assembly & 72h Burn-in: ${formatINR(params.assemblyFee)}`]
      : []),
    '',
    `Estimated Total: ${formatINR(params.grandTotal)} (incl. GST)`,
    `Fulfilment: Insured Pan-India Home Delivery / Nehru Place Pickup`,
  ];
  return lines.join('\n');
}
