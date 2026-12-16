import { indicativePrice, estimateTotal } from './quotation';
import { Store } from './types';

export function getWhatsAppDigits(store?: Pick<Store, 'whatsappNumber' | 'phone'> | null): string {
  const raw = store?.whatsappNumber || '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : '';
}

export function getPhoneHref(phone?: string): string | undefined {
  const cleaned = phone?.replace(/[^0-9+]/g, '');
  if (!cleaned) return undefined;
  return `tel:${cleaned.startsWith('+') ? cleaned : `+${cleaned}`}`;
}

export function buildWhatsAppUrl(
  message: string,
  store?: Pick<Store, 'whatsappNumber' | 'phone'> | null
): string | undefined {
  const digits = getWhatsAppDigits(store);
  if (!digits) return undefined;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildProductQuoteMessage(params: {
  title: string;
  price: number;
  sku?: string;
  quantity?: number;
  isPrebuilt?: boolean;
}): string {
  const kind = params.isPrebuilt ? 'Prebuilt PC' : 'PC Component';
  const skuPart = params.sku ? ` (SKU: ${params.sku})` : '';
  return [
    `Hello, I'd like a quote & delivery confirmation for this ${kind}:`,
    `${params.quantity ?? 1} × ${params.title}${skuPart}`,
    `Estimated item total: ${indicativePrice(params.price * (params.quantity ?? 1))}`,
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
    `Hello, please share your best quote & delivery timeline for my custom PC build:`,
    `Build: ${params.buildName}`,
    '',
    ...params.parts.map(
      (p) => `- ${p.category.toUpperCase()}: ${p.name} (${indicativePrice(p.price)})`
    ),
    ...(params.assemblyRequested
      ? [`- Professional Assembly & 72h Burn-in: ${indicativePrice(params.assemblyFee)}`]
      : []),
    '',
    `Estimated Total: ${estimateTotal(params.grandTotal, params.parts.some(part => !part.price))}`,
    `Fulfilment: Insured Pan-India Home Delivery / Showroom Pickup`,
  ];
  return lines.join('\n');
}
