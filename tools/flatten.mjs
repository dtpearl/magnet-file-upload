// Flattens the snippets into plain HTML blocks that could be pasted into
// Custom Liquid sections, for anyone who wants that form instead of theme
// snippets (see docs/paste-in-blocks.md for why and how). Nothing here is
// deployed by this repo; the output is a starting point, written to
// ../dist/blocks/.
//
// Each snippet is rendered on its own, with the nested renders a page snippet
// performs (styles, core, preview) subtracted so no block carries another's
// code. The fixture product id is put back as {{ product.id }} so a product
// block works on whichever product it is pasted into. Sizes are reported
// against Shopify's limit on a Custom Liquid setting value, which the core
// alone exceeds today: that is the part that needs splitting or trimming by
// hand, and this script will not pretend otherwise.

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { engine } from './render.mjs';
import { VARIANTS, productFor } from './fixtures.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'dist', 'blocks');
const LIMIT = 50_000;

const render = (name, ctx = {}) => engine.renderFile(name, ctx);
const without = (text, ...parts) => parts.reduce((t, p) => t.replace(p.trim(), ''), text);

await fs.mkdir(OUT, { recursive: true });

const blocks = [];
const styles = await render('photo-upload-styles');
const core = await render('photo-upload-core');
const preview = await render('photo-preview');
blocks.push(['photo-upload-styles.html', styles]);
blocks.push(['photo-upload-core.html', core]);
blocks.push(['photo-preview.html', preview]);

for (const key of Object.keys(VARIANTS)) {
  const product = productFor(key);
  const full = await render('photo-upload', { product });
  const body = without(full, styles, preview, core)
    .replaceAll(product.id, '{{ product.id }}');
  blocks.push([`photo-upload-${key}.html`, body]);
}

const replacement = await render('photo-upload-replacement');
blocks.push(['photo-upload-replacement.html', without(replacement, styles, core)]);
blocks.push(['cart-quantity-control.html', await render('cart-quantity-control')]);
blocks.push(['cart-photo-preview.html', without(await render('cart-photo-preview'), preview)]);
blocks.push(['social-consent.html', await render('social-consent', { section_id: '{{ section.id }}' })]);

let over = 0;
for (const [name, text] of blocks) {
  const trimmed = text.replace(/^\s*\n/gm, '').trim() + '\n';
  await fs.writeFile(path.join(OUT, name), trimmed);
  const size = Buffer.byteLength(trimmed);
  const flag = size > LIMIT ? '  OVER the Custom Liquid limit' : '';
  if (size > LIMIT) over++;
  console.log(`${String(size).padStart(7)}  ${name}${flag}`);
}
console.log(`\nwrote ${blocks.length} blocks to ${OUT}`);
if (over) console.log(`${over} block(s) exceed ${LIMIT} bytes and must be split or trimmed before pasting. See docs/paste-in-blocks.md.`);
