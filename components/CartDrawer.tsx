'use client';

import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Button, Dialog, SheetContent } from '@/components/ui/primitives';
import { formatINR } from '@/lib/format';
import { useCartStore } from '@/lib/store';

export function CartDrawer() {
  const { items, cartOpen, setCartOpen, updateQty, removeItem } = useCartStore();

  const subtotal = items.reduce(
    (sum, i) =>
      sum + i.unitPrice * i.quantity + (i.assemblyRequested ? i.assemblyFee || 0 : 0),
    0
  );

  return (
    <Dialog open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent
        title="Shopping Bag"
        description="Fulfilled directly by GamingPcWala Nehru Place with insured pan-India home delivery or showroom pickup."
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingBag className="h-10 w-10 text-[#3A3E49]" />
            <p className="mt-3 text-sm font-medium text-[#F1F3F5]">Your bag is empty</p>
            <p className="mt-1 text-xs text-[#9A9FA8]">
              Explore genuine PC components, signature prebuilt rigs, or build your custom PC.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link
                href="/prebuilts"
                onClick={() => setCartOpen(false)}
                className="inline-flex h-9 items-center rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white hover:bg-[#AE1925]"
              >
                Explore Prebuilt PCs
              </Link>
              <Link
                href="/shop"
                onClick={() => setCartOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-[#262930] bg-[#131417] px-4 text-xs font-medium text-[#F1F3F5] hover:bg-[#1A1C21]"
              >
                Shop Components
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3 border-b border-[#1E2026] pb-3 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#F1F3F5]">{item.name}</p>
                    <p className="mt-0.5 text-xs text-[#9A9FA8]">
                      {item.itemType === 'custom-build'
                        ? `${item.buildPartIds?.length || 0} parts${
                            item.assemblyRequested ? ' · Workshop Assembly Included' : ''
                          }`
                        : item.itemType === 'prebuilt'
                          ? 'Signature Prebuilt PC'
                          : 'PC Component'}
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F1F3F5]">
                      {formatINR(item.unitPrice * item.quantity)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end justify-between">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="p-1 text-[#8E94A0] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <div className="flex items-center gap-1 rounded-md border border-[#262930] bg-[#101114]">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="p-1.5 text-[#D4D7DD] hover:bg-[#1A1C21] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs tabular-nums text-[#F1F3F5]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="p-1.5 text-[#D4D7DD] hover:bg-[#1A1C21] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-[#22252C] pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#9A9FA8]">Total (incl. 18% GST)</span>
                <span className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                  {formatINR(subtotal)}
                </span>
              </div>

              <Link href="/checkout" onClick={() => setCartOpen(false)} className="block">
                <Button size="lg" className="w-full">
                  Proceed to Checkout (Delivery / Pickup)
                </Button>
              </Link>
            </div>
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
