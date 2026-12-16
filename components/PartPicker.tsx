import { useState } from 'react';
import { Search } from 'lucide-react';
import { HardwareImage } from './HardwareImage';
import { Button, Dialog, DialogContent, Input, Select } from './ui/primitives';
import { indicativePrice, estimateTotal } from '@/lib/quotation';
import { projectedTotal, slotHint, type BuildSlot } from '@/lib/builderGuide';
import { formatINR } from '@/lib/format';
import type { SelectedPartsMap, CandidateEvaluation } from '@/lib/compatibility-engine';
import type {
  CaseSpecs,
  CoolerSpecs,
  CpuSpecs,
  GpuSpecs,
  MotherboardSpecs,
  Part,
  PsuSpecs,
  RamSpecs,
  StorageSpecs,
  StorePartItem,
} from '@/lib/types';
function quickSpecLine(part: Part): string {
  switch (part.category) {
    case 'cpu': {
      const s = part.specs as CpuSpecs;
      return `${s.socket} · ${s.cores}C/${s.threads}T · ${s.boostClock}GHz · ${s.tdp}W TDP${s.integratedGPU ? ' · Built-in graphics' : ' · Needs a graphics card'}`;
    }
    case 'motherboard': {
      const s = part.specs as MotherboardSpecs;
      return `${s.socket} · ${s.chipset} · ${s.formFactor} · ${s.ramType} · ${s.m2Slots} M.2`;
    }
    case 'ram': {
      const s = part.specs as RamSpecs;
      return `${s.type} · ${s.capacityGB}GB (${s.kitCount}x) · ${s.speedMHz}MHz ${s.latency}`;
    }
    case 'gpu': {
      const s = part.specs as GpuSpecs;
      return `${s.vramGB}GB VRAM · ${s.lengthMM}mm · ${s.tdp}W · ${s.powerConnectors}`;
    }
    case 'storage': {
      const s = part.specs as StorageSpecs;
      return `${s.type} · ${s.capacityGB >= 1000 ? `${s.capacityGB / 1000}TB` : `${s.capacityGB}GB`} · ${s.readSpeed} MB/s`;
    }
    case 'psu': {
      const s = part.specs as PsuSpecs;
      return `${s.wattage}W · ${s.efficiencyRating} · ${s.modular}`;
    }
    case 'case': {
      const s = part.specs as CaseSpecs;
      return `${s.formFactorSupport.join('/')} · Max GPU ${s.maxGPULengthMM}mm · Max Cooler ${s.maxCoolerHeightMM}mm`;
    }
    case 'cooler': {
      const s = part.specs as CoolerSpecs;
      return s.type === 'AIO'
        ? `AIO ${s.radiatorSize}mm · ${s.tdpRating}W TDP · ${s.supportedSockets.join('/')}`
        : `Air ${s.heightMM}mm · ${s.tdpRating}W TDP · ${s.supportedSockets.join('/')}`;
    }
    default:
      return part.description;
  }
}

export type Choice = { item: StorePartItem; evaluation: CandidateEvaluation };
type Props = {
  row: BuildSlot;
  choices: Choice[];
  parts: SelectedPartsMap;
  lines: StorePartItem[];
  fee: number;
  budget: number;
  onClose: () => void;
  onPick: (item: StorePartItem) => void;
};

export function PartPicker({ row, choices, parts, lines, fee, budget, onClose, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [descending, setDescending] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [confirm, setConfirm] = useState('');
  const matches = choices.filter(({ item: { part } }) =>
    [part.name, part.brand, part.model, quickSpecLine(part)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
  const visible = matches
    .filter((c) => reveal || c.evaluation.compatible)
    .sort(
      (a, b) =>
        Number(b.evaluation.compatible) - Number(a.evaluation.compatible) ||
        (descending ? -1 : 1) * (a.item.inventory.price - b.item.inventory.price)
    );
  const hidden = matches.filter((c) => !c.evaluation.compatible).length;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="part-picker light-workspace-dialog max-w-3xl"
        title={'Choose ' + row.short}
        description={slotHint(row, parts)}
      >
        <div className="picker-controls">
          <div className="relative">
            <Search className="absolute left-3 top-3" size={16} />
            <Input
              type="search"
              aria-label="Search parts"
              placeholder="Search parts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select
            aria-label="Sort by price"
            value={descending ? 'high' : 'low'}
            onChange={(e) => setDescending(e.target.value === 'high')}
          >
            <option value="low">Lowest price first</option>
            <option value="high">Highest price first</option>
          </Select>
        </div>
        <div className="picker-caption">
          <span role="status">
            {matches.length - hidden} {lines.length ? 'compatible' : 'listed'}
          </span>
          {(hidden > 0 || reveal) && (
            <button
              type="button"
              aria-pressed={reveal}
              onClick={() => {
                setReveal(!reveal);
                setConfirm('');
              }}
            >
              {reveal
                ? 'Hide incompatible parts'
                : hidden === 1
                  ? 'Why is 1 hidden?'
                  : 'Why are ' + hidden + ' hidden?'}
            </button>
          )}
        </div>
        <div className="picker-list" key={query + descending + reveal}>
          {!visible.length && (
            <div className="py-8 text-center text-sm">
              {!matches.length && query ? (
                <>
                  <p>No results for “{query}”</p>
                  <button className="underline mt-3" onClick={() => setQuery('')}>
                    Clear search
                  </button>
                </>
              ) : choices.length ? (
                'No matches fit. Check the hidden parts to see which selection to change.'
              ) : (
                'No more units available. Try another category.'
              )}
            </div>
          )}
          {visible.map(({ item, evaluation }) => {
            const { part, inventory } = item;
            const projected = projectedTotal(item, lines, fee);
            const current = row.slot !== 'storage' && parts[row.slot]?.id === part.id;
            const needsConfirm = !evaluation.compatible && confirm !== part.id;
            return (
              <article key={part.id} className="picker-option">
                <div className="part-photo">
                  <HardwareImage category={row.slot} src={part.image} alt="" />
                </div>
                <div className="part-description">
                  <h3>{part.name}</h3>
                  <p>{quickSpecLine(part)}</p>
                  {row.slot === 'cpu' && (
                    <p>
                      {(part.specs as CpuSpecs).includesCooler
                        ? 'Cooler included'
                        : 'Requires a separate cooler'}
                    </p>
                  )}

                  {!evaluation.compatible && (
                    <p className="part-problem">{evaluation.reasons.join(' · ')}</p>
                  )}
                </div>
                <div className="picker-price">
                  <strong>{indicativePrice(inventory.price)}</strong>
                  <small className={inventory.price > 0 && projected > budget ? 'part-problem' : ''}>
                    {!inventory.price || lines.some(line => !line.inventory.price)
                      ? estimateTotal(projected, true)
                      : projected > budget
                      ? indicativePrice(projected) + ' total · ' + formatINR(projected - budget) + ' over'
                      : indicativePrice(projected) + ' total'}
                  </small>
                  <Button
                    size="sm"
                    disabled={current}
                    variant={evaluation.compatible ? 'primary' : 'outline'}
                    onClick={() => (needsConfirm ? setConfirm(part.id) : onPick(item))}
                  >
                    {current
                      ? 'Selected'
                      : evaluation.compatible
                        ? 'Select'
                        : needsConfirm
                          ? 'Review conflict'
                          : 'Select anyway'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
