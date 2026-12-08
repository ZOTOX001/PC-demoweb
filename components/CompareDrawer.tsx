'use client';

import { Trash2 } from 'lucide-react';
import { Button, Dialog, DialogContent } from '@/components/ui/primitives';
import { formatINR } from '@/lib/format';
import { useCompareStore } from '@/lib/store';

export function CompareDrawer() {
  const { entries, open, setOpen, removeEntry, clear } = useCompareStore();

  const allSpecKeys = Array.from(new Set(entries.flatMap((e) => Object.keys(e.specs))));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title="Side-by-Side Comparison"
        description="Compare up to 3 hardware components or prebuilt rigs."
        className="max-w-4xl"
      >
        {entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#9A9FA8]">
            Select up to 3 components or prebuilt rigs from GamingPcWala to compare specs side by
            side.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={clear}>
                Clear Comparison
              </Button>
            </div>
            <div className="overflow-x-auto rounded-lg border border-[#262930]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#262930] bg-[#101114]">
                    <th className="w-36 px-4 py-3 font-semibold text-[#9A9FA8]">Specification</th>
                    {entries.map((entry) => (
                      <th key={entry.id} className="min-w-[180px] px-4 py-3 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-[#8E94A0]">
                              {entry.brand} · {entry.category}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-[#F1F3F5]">
                              {entry.name}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeEntry(entry.id)}
                            aria-label="Remove from comparison"
                            className="p-1 text-[#8E94A0] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2026]">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-[#9A9FA8]">Price (INR)</td>
                    {entries.map((e) => (
                      <td
                        key={e.id}
                        className="px-4 py-2.5 font-mono text-sm font-semibold tabular-nums text-[#F1F3F5]"
                      >
                        {formatINR(e.price)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-[#9A9FA8]">Availability</td>
                    {entries.map((e) => (
                      <td key={e.id} className="px-4 py-2.5 font-mono tabular-nums text-[#D4D7DD]">
                        {e.stock > 0 ? `${e.stock} in stock` : 'Out of stock'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-[#9A9FA8]">Warranty</td>
                    {entries.map((e) => (
                      <td key={e.id} className="px-4 py-2.5 text-[#D4D7DD]">
                        {e.warranty}
                      </td>
                    ))}
                  </tr>
                  {allSpecKeys.map((key) => (
                    <tr key={key}>
                      <td className="px-4 py-2.5 font-medium capitalize text-[#9A9FA8]">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </td>
                      {entries.map((e) => (
                        <td key={e.id} className="px-4 py-2.5 font-mono text-[#D4D7DD]">
                          {e.specs[key] !== undefined ? String(e.specs[key]) : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
