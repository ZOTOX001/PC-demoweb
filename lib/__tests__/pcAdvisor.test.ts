import { expect, it } from 'vitest';
import { createSeedDatabase } from '../seed-data';
import { chatPreferences, localAdvice, readBudget, type AdvisorInventory } from '../pcAdvisor';
import { aiRecommendSchema } from '../validation';
const db = createSeedDatabase();
const store = db.stores[0];
const inventory: AdvisorInventory = {
  fee: store.assemblyFee,
  prebuilts: db.prebuilts.filter((p) => p.storeId === store.id),
  rules: db.referenceData,
  items: db.inventory
    .filter((i) => i.storeId === store.id)
    .map((inventory) => ({ inventory, part: db.parts.find((p) => p.id === inventory.partId)! })),
};
const guided = (budgetINR: number) =>
  aiRecommendSchema.parse({
    mode: 'guided',
    storeSlug: store.slug,
    guided: { purpose: 'gaming', budgetINR },
  });
it.each([
  ['₹1,25,000', 125000],
  ['1.2 lakh', 120000],
  ['80k', 80000],
  ['4k gaming under 85k', 85000],
  ['1080p RTX 4060', undefined],
])('reads %s as a budget only when appropriate', (text, amount) =>
  expect(readBudget(text)).toBe(amount)
);
it('combines chat messages without using the example amount from the advisor', () => {
  expect(
    chatPreferences([
      { role: 'user', content: 'For gaming' },
      { role: 'assistant', content: 'Try 80k' },
    ]).budgetINR
  ).toBeUndefined();
  expect(
    chatPreferences([
      { role: 'user', content: 'For gaming' },
      { role: 'user', content: '1 lakh' },
    ])
  ).toMatchObject({ budgetINR: 100000, purpose: 'gaming' });
});
it('offers a complete gaming build with assembly in budget', () => {
  const result = localAdvice(guided(85000), inventory);
  expect(result.source).toBe('local');
  const build = result.options[0];
  expect(build.selectedSlots.gpu).toBeTruthy();
  expect(build.compatibilityReport.warnings.map((w) => w.id)).not.toContain('psu-gpu-rec');
  expect(build.compatibilityReport.errors).toHaveLength(0);
  expect(build.totalPrice + inventory.fee).toBeLessThanOrEqual(85000);
  expect(build.parts.every((p) => p.stockQty > 0)).toBe(true);
  expect(build.totalPrice).toBe(build.parts.reduce((sum, p) => sum + p.price, 0));
});
it('does not offer a custom PC when storage is unavailable', () => {
  expect(
    localAdvice(guided(85000), {
      ...inventory,
      items: inventory.items.filter((i) => i.part.category !== 'storage'),
    }).options
  ).toHaveLength(0);
});
it('explains when no complete build fits the requested price', () => {
  const result = localAdvice(guided(25000), inventory);
  expect(result.options).toHaveLength(0);
  expect(result.assistantMessage).toContain('assembly');
});
