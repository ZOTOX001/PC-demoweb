import { indicativePrice, estimateTotal, PRICE_NOTICE } from '@/lib/quotation';
import { CATEGORY_SHORT_LABELS } from '@/lib/format';
import type { Part } from '@/lib/types';

type Line = { part: Part; price?: number };

/** Show bundle specs without implying that standalone part prices add up to the bundle price. */
export function BuildSheet({ lines }: { lines: Line[] }) {
  return (
    <dl className="build-sheet">
      {lines.map(({ part, price }, index) => (
        <div key={part.id + '-' + index}>
          <dt>{CATEGORY_SHORT_LABELS[part.category]}</dt>
          <dd>{part.model}</dd>
          {price !== undefined && <dd>{indicativePrice(price)}</dd>}
        </div>
      ))}
    </dl>
  );
}
