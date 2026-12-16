import { Check, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { HardwareImage } from './HardwareImage';
import { Button, SimpleTooltip } from './ui/primitives';
import { buildSlots, slotHint, selectedItems, type BuildSlot } from '@/lib/builderGuide';
import type { SelectedPartsMap } from '@/lib/compatibility-engine';
import type { StorePartItem } from '@/lib/types';
import type { Choice } from './PartPicker';
import { indicativePrice } from '@/lib/quotation';
import { JARGON_GLOSSARY } from '@/lib/format';

type Props = {
  parts: SelectedPartsMap;
  inventory: Map<string, StorePartItem>;
  choices: Map<string, Choice[]>;
  next?: BuildSlot;
  hasParts: boolean;
  conflicts: Set<string>;
  onOpen: (row: BuildSlot) => void;
  onRemove: (row: BuildSlot, index: number) => void;
};

export function BuilderParts({
  parts,
  inventory,
  choices,
  next,
  hasParts,
  conflicts,
  onOpen,
  onRemove,
}: Props) {
  return (
    <section id="builder-components" aria-label="Components" className="builder-parts">
      {buildSlots.map((row) => {
        const { slot, label } = row;
        const selected = selectedItems(slot, parts);
        const available = choices.get(slot)?.filter((c) => c.evaluation.compatible) ?? [];
        const active = next?.slot === slot;
        const first = selected[0];
        const addingDrive = slot === 'storage' && first;
        const help = JARGON_GLOSSARY[slot];
        const button = addingDrive ? 'Add drive' : first ? 'Change' : 'Choose';
        return (
          <article key={slot} className="builder-row" data-active={active} id={'part-' + slot}>
            <div className="part-photo">
              <HardwareImage src={first?.image} category={slot} alt="" />
            </div>
            <div className="part-description">
              <div className="part-name">
                <h2>{label}</h2>
                <SimpleTooltip
                  trigger={
                    <button type="button" aria-label={'Explain ' + label}>
                      <HelpCircle size={15} />
                    </button>
                  }
                  content={help.summary}
                />
                {active && <span>{hasParts ? 'Next' : 'Start here'}</span>}
                {first && !conflicts.has(first.id) && <Check size={16} aria-label="Selected" />}
              </div>
              {!first && <p>{slotHint(row, parts)}</p>}
              {selected.map((part, index) => {
                const product = inventory.get(part.id);
                if (!product) return null;
                return (
                  <div key={part.id + index} className="part-selected">
                    <span>{part.model}</span>
                    <strong>{indicativePrice(product.inventory.price)}</strong>
                    <button
                      type="button"
                      className="no-print"
                      aria-label={'Remove ' + part.name}
                      onClick={() => onRemove(row, index)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
              {selected.some((part) => conflicts.has(part.id)) && (
                <p className="part-problem">Check this selection before requesting a quote</p>
              )}
            </div>
            <div className="part-actions no-print">
              {!first && (
                <div>
                  <strong>
                    {available.length
                      ? indicativePrice(available[0].item.inventory.price)
                      : 'No matches'}
                  </strong>
                  <small>
                    {available.length} {hasParts ? 'compatible' : 'listed'}
                  </small>
                </div>
              )}
              <Button
                variant={active ? 'primary' : 'outline'}
                aria-label={button + ' ' + row.short}
                onClick={() => onOpen(row)}
              >
                {!first && <Plus size={16} />}
                {button}
              </Button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
