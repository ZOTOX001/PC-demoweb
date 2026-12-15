import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { HardwareImage } from '../../components/HardwareImage';
import { BuildSheet } from '../../components/BuildSheet';
import { createSeedDatabase } from '../seed-data';
import { formatINR } from '../format';

it('uses a representative processor photo instead of the shared motherboard placeholder', () => {
  const html = renderToStaticMarkup(
    React.createElement(HardwareImage, {
      category: 'cpu',
      src: '/images/cpu-mobo-studio.jpg',
      alt: 'Processor',
    })
  );
  expect(html).toContain('Representative CPU photo');
  expect(html).not.toContain('cpu-mobo-studio');
});
it('keeps seller-supplied component photographs', () => {
  const html = renderToStaticMarkup(
    React.createElement(HardwareImage, {
      category: 'gpu',
      src: '/images/shop-card.jpg',
      alt: 'Graphics card',
    })
  );
  expect(html).toContain('shop-card.jpg');
  expect(html).not.toContain('hardware-sheet');
});
it('shows the selected part price, with no invented price breakdown for bundles', () => {
  const part = createSeedDatabase().parts[0];
  const chosen = renderToStaticMarkup(
    React.createElement(BuildSheet, { lines: [{ part, price: 19499 }] })
  );
  expect(chosen).toContain(formatINR(19499));
  const bundled = renderToStaticMarkup(React.createElement(BuildSheet, { lines: [{ part }] }));
  expect(bundled).toContain(part.model);
  expect(bundled).not.toContain('₹');
});
