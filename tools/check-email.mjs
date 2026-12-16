// Checks the photo block in notifications/order-confirmation-email.liquid
// without a store. The rest of that file is Shopify's default template and
// needs Shopify's email objects to render, so this lifts our block out by its
// marker comment and renders it alone with liquidjs against sample line
// items. Also asserts the three copies of the block (one per line item loop
// in the default template) are identical, since a fix applied to one is the
// easiest mistake to make there.

import { Liquid } from 'liquidjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { PHOTO_SESSION } from './fixtures.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(HERE, '..', 'notifications', 'order-confirmation-email.liquid');
const MARKER = 'luxmagnetco: the photos on this pack';
const END = '{% if line.selling_plan_allocation %}';

let failures = 0;
const ok = (label, pass, detail = '') => {
  if (!pass) failures++;
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
};

const text = await fs.readFile(TEMPLATE, 'utf8');

// --- 1. three identical copies ----------------------------------------------
console.log('\nblock copies');
const copies = [];
let from = 0;
for (;;) {
  const start = text.indexOf(MARKER, from);
  if (start === -1) break;
  const open = text.lastIndexOf('{% comment %}', start);
  const end = text.indexOf(END, start);
  copies.push(text.slice(open, end).trim());
  from = end;
}
ok('three copies, one per line item loop', copies.length === 3, `found ${copies.length}`);
ok('all copies identical', copies.every(c => c === copies[0]));
const block = copies[0] || '';

// --- 2. renders as expected ---------------------------------------------------
console.log('\nrendering');
const liquid = new Liquid({ strictFilters: true });
const render = async line => (await liquid.parseAndRender(block, { line })).replace(/\s+/g, ' ').trim();
const replacement = `https://luxmagnetco.com/pages/upload-your-photos?session=${PHOTO_SESSION}&product=123&variant=rectangle`;

const pack = await render({ properties: {
  _session_id: PHOTO_SESSION, _pack_number: '1', _photo_count: '6', _magnets_per_unit: '6', _replacement_url: replacement } });
ok('pack: caption counts the photos', pack.includes('Your 6 photos') && !pack.includes('photos,'));
ok('pack: six thumbnails in order', [1, 2, 3, 4, 5, 6].every(i =>
  pack.includes(`/shopify_uploads/${PHOTO_SESSION}/pack-01/0${i}.jpg`)) && !pack.includes('/07.jpg'));
ok('pack: thumbnails fall back when a photo is gone', pack.includes('d_placeholder'));
ok('pack: change link goes to the replacement page', pack.includes(`href="${replacement.replace(/&/g, '&amp;')}"`));

const bulk = await render({ properties: {
  _session_id: PHOTO_SESSION, _pack_number: '12', _photo_count: '1', _magnets_per_unit: '60', _replacement_url: replacement } });
ok('bulk: caption names the magnet count', bulk.includes('Your photo, on 60 magnets'));
ok('bulk: one thumbnail from a two-digit pack', bulk.includes('/pack-12/01.jpg') && !bulk.includes('/02.jpg'));

const noLink = await render({ properties: { _session_id: PHOTO_SESSION, _pack_number: '1', _photo_count: '9' } });
ok('no replacement url: thumbnails without the change link', noLink.includes('/09.jpg') && !noLink.includes('Change a photo'));

ok('plain product: renders nothing', (await render({ properties: {} })) === '');
ok('no properties at all: renders nothing', (await render({})) === '');

// --- 3. the whole file still parses ---------------------------------------------
console.log('\nwhole template');
try { new Liquid().parse(text); ok('parses as Liquid', true); }
catch (e) { ok('parses as Liquid', false, e.message); }

console.log(`\n${failures ? `${failures} FAILED` : 'all checks passed'}\n`);
process.exit(failures ? 1 : 0);
