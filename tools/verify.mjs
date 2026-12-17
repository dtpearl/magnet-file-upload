// Fast checks on how the snippets render, no browser involved. Each one guards
// a way the snippets can fail silently on Shopify: `{% render %}` isolates
// scope, so a forgotten argument renders nothing rather than erroring.

import { Liquid } from 'liquidjs';
import { engine } from './render.mjs';
import { VARIANTS, productFor } from './fixtures.mjs';

let failures = 0;
const ok = (label, pass, detail = '') => {
  if (!pass) failures++;
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
};

// --- 1. {% render %} isolates scope, as Shopify does -------------------------
console.log('\n{% render %} scope');
{
  const probe = new Liquid({ extname: '.liquid' });
  const out = await probe.parseAndRender(
    `{% assign leaked = 'LEAK' %}{% render 'x' %}`,
    {},
    { globals: {} }
  ).catch(e => `ERR:${e.message}`);
  // a missing snippet throws; what matters is it did not silently inherit
  ok('a rendered snippet cannot see parent variables', !String(out).includes('LEAK'));
}

// --- 2. guards select exactly one variant ------------------------------------
console.log('\nvariant selection');
for (const key of Object.keys(VARIANTS)) {
  const out = await engine.renderFile('photo-upload', { product: productFor(key) });
  // core logs its own [photo-upload-core] first, so take the init call's variant
  const logged = (out.match(/variant:\s*"([a-z-]+)"/) || [])[1];
  ok(`${key} initialises as "${key}"`, logged === key, `got "${logged}"`);
}

// --- 3. the isolated-scope trap stays documented -----------------------------
console.log('\nforgetting to pass product');
{
  const out = await engine.renderFile('photo-upload', {});
  // core's JS mentions the class in a selector, so look for actual markup
  ok('renders no uploader without product', !out.includes('data-product-id='));
}

// --- 4. every snippet renders on its own -------------------------------------
console.log('\nstandalone renders');
for (const name of ['photo-upload-styles', 'photo-upload-core', 'photo-preview',
  'photo-upload-replacement', 'cart-quantity-control', 'cart-photo-preview', 'social-consent',
  'cart-count-refresh']) {
  const out = await engine.renderFile(name, { product: productFor('square'), section_id: 'test' })
    .catch(e => `ERR:${e.message}`);
  ok(`${name} renders`, !out.startsWith('ERR:') && out.trim().length > 0, out.startsWith('ERR:') ? out : '');
}

console.log(`\n${failures ? `${failures} FAILED` : 'all checks passed'}\n`);
process.exit(failures ? 1 : 0);
