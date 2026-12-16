// Renders theme/snippets/*.liquid locally, with no Shopify store involved.
//
// Used two ways:
//   - as a library by serve.mjs, which re-renders on every request so a saved
//     edit shows up on refresh
//   - as a CLI to write static files:  node render.mjs --all --out ../dist

import { Liquid } from 'liquidjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { VARIANTS, productFor, CART } from './fixtures.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SNIPPETS = path.join(HERE, '..', 'theme', 'snippets');
// Stand-ins for theme snippets ours render but this repo does not hold
// (Dawn's icon-info). Looked up only after the real snippets.
export const THEME_STUBS = path.join(HERE, 'theme-stubs');

export const engine = new Liquid({
  root: [SNIPPETS, THEME_STUBS],
  extname: '.liquid',
  // Shopify errors loudly on a missing snippet rather than rendering a blank,
  // so surface it here too instead of silently producing an empty page.
  strictFilters: true,
  // Off by default, but pinned: with it on, serve.mjs would keep serving the
  // parse from first request and a saved edit would not show on refresh.
  cache: false,
});

// Shopify's money filter takes integer cents and formats per the store's
// setting. The stub keeps the surface rendering locally; its output is only
// ever read by eye here, never compared against the store.
engine.registerFilter('money', cents => '$' + (Number(cents) / 100).toFixed(2));

// A minimal product page. Deliberately not a theme: just enough chrome for the
// snippets to attach to, so anything that breaks here is the snippets' doing.
function page({ title, body, nav = '', note = '' }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <!-- The store theme (Dawn, settings read from the live theme on 2026-11-20)
         sets Cardo 400/700 for body and headings, 15px with 0.06rem tracking and
         a 1.8 line-height. Google Fonts serves the same open-source face in the
         same three cuts Shopify loads (400, 400 italic, 700), so the snippets
         are measured in the type they will actually wear. -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cardo:ital,wght@0,400;0,700;1,400&display=swap" />
    <style>
      * { box-sizing: border-box; }
      body { font-family: Cardo, serif; font-weight: 400; font-size: 15px;
             letter-spacing: 0.06rem; line-height: 1.8;
             margin: 0; padding: 24px 16px 64px; background: #fff; color: #333; }
      /* Harness chrome stays in the system font so it never passes for the store. */
      .harness-bar, .harness-note, .harness-form {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        letter-spacing: 0; line-height: 1.4; }
      .harness-bar { background: #fff7e0; border-bottom: 1px solid #f0d59b; color: #805400;
                     padding: 10px 16px; font-size: 13px; text-align: center;
                     margin: -24px -16px 24px; }
      .harness-bar a { color: #805400; margin: 0 6px; }
      .harness-note { max-width: 900px; margin: 0 auto 20px; padding: 10px 14px;
                      border: 1px dashed #c9bdb0; border-radius: 8px; font-size: 13px; color: #6b7280; }
      .harness-form { max-width: 900px; margin: 0 auto 24px; padding: 12px 16px;
                      border: 1px dashed #c9bdb0; border-radius: 8px; display: flex;
                      align-items: center; gap: 12px; flex-wrap: wrap; }
      .stage { max-width: 900px; margin: 0 auto; }
    </style>
  </head>
  <body>
    <div class="harness-bar">Local Liquid harness - rendered from theme/snippets, no Shopify. ${nav}</div>
    ${note ? `<div class="harness-note">${note}</div>` : ''}
    <div class="stage">${body}</div>
  </body>
</html>
`;
}

const nav = () =>
  ['<a href="/">index</a>', ...Object.keys(VARIANTS).map(k => `<a href="/${k}">${k}</a>`),
   '<a href="/cart">cart</a>', '<a href="/replacement">replacement</a>'].join('');

// Stand-in for the Shopify product form. The cart button control looks for
// [name="add"] inside a form near .file-upload-container, and reads the chosen
// variant from [name="id"]. Dawn uses a hidden input and fires change on it;
// a <select> here does the same natively, so the tier can be switched by hand.
function productForm(product) {
  const variants = product.variants
    ? `<label style="font-size:12px;color:#6b7280">Variant
         <select name="id">${product.variants.map(v =>
           `<option value="${v.id}">${v.title} - $${(v.price / 100).toFixed(2)}</option>`).join('')}
         </select></label>`
    : `<input type="hidden" name="id" value="${product.id}-default" />`;
  return `
  <div class="harness-form">
    <form id="test-product-form" class="product-form" onsubmit="return false">
      ${variants}
      <button type="submit" class="product-form__submit" name="add">Add to cart</button>
    </form>
    <span style="font-size:12px;color:#6b7280">Stand-in Shopify product form.</span>
  </div>`;
}

export async function renderVariant(key) {
  const product = productFor(key);
  const body = productForm(product) + (await engine.renderFile('photo-upload', { product }));
  return page({
    title: `${VARIANTS[key].label} - Liquid harness`,
    body,
    nav: nav(),
    note: `<strong>${VARIANTS[key].label}</strong> - ${VARIANTS[key].blurb}.
           Rendered via <code>{% render 'photo-upload', product: product %}</code>
           with <code>image_uploader_shape = ${VARIANTS[key].shape}</code>.`,
  });
}

// The cart template carries both cart snippets in one Custom Liquid section
// above the items. The rows below follow Dawn's main-cart-items markup as far
// as the snippets read it: <cart-items> holding <tr class="cart-item"> rows
// with a .cart-item__details cell (name, then one .product-option per
// visible property) and a quantity-input in the quantity cell.
export async function renderCart() {
  const body = (await engine.renderFile('cart-quantity-control', { cart: CART }))
    + (await engine.renderFile('cart-photo-preview', { cart: CART }));
  const rows = CART.items.map(i => `
        <tr class="cart-item">
          <td class="cart-item__media" style="width:72px;vertical-align:top">
            <div style="width:64px;height:64px;background:#e3d9cf;border-radius:6px"></div>
          </td>
          <td class="cart-item__details" style="vertical-align:top;padding:0 12px">
            <a class="cart-item__name" style="font-weight:700">${i.title}</a>
            ${i.properties.Photos ? `<div class="product-option" style="font-size:13px">Photos: ${i.properties.Photos}</div>` : ''}
          </td>
          <td class="cart-item__quantity" style="vertical-align:top;width:140px">
            <quantity-input class="quantity" style="display:block">
              <button name="minus" type="button">-</button>
              <input class="quantity__input" type="number" value="${i.quantity}" min="0" />
              <button name="plus" type="button">+</button>
            </quantity-input>
          </td>
        </tr>`).join('');
  return page({
    title: 'Cart - Liquid harness',
    nav: nav(),
    note: `Both cart snippets, above Dawn-shaped rows, with <code>/cart.js</code>
           served from the fixtures. The stepper is hidden on every line that carries
           <code>_photo_count</code>; products without photos keep theirs. The photo previews
           load from Cloudinary for the real session in the fixture, so they need the network.`,
    body: body + `<cart-items><table class="cart-items" style="width:100%;border-collapse:separate;border-spacing:0 12px">
      <tbody>${rows}</tbody></table></cart-items>`,
  });
}

export async function renderReplacement() {
  return page({
    title: 'Replacement - Liquid harness',
    nav: nav(),
    note: `Replacement page. It reads <code>session</code>, <code>product</code> and
           <code>variant</code> from the query string and redirects to / without them, so
           this harness sets <code>Shopify.designMode</code> to hold it in place. Slots stay
           empty unless the session points at real Cloudinary uploads.`,
    body: `<script>window.Shopify = window.Shopify || {}; window.Shopify.designMode = true;</script>`
      + (await engine.renderFile('photo-upload-replacement', {})),
  });
}

export async function renderIndex() {
  const rows = Object.entries(VARIANTS).map(([k, v]) =>
    `<li><a href="/${k}"><strong>${v.label}</strong></a> - ${v.blurb}</li>`).join('');
  return page({
    title: 'Liquid harness',
    nav: nav(),
    body: `<h1>Local Liquid harness</h1>
      <p>Every page below is rendered from <code>theme/snippets/*.liquid</code> on request.
         Save a snippet, refresh, see the change - nothing is uploaded to Shopify.</p>
      <ul>${rows}</ul>
      <ul><li><a href="/cart">Cart</a> - quantity control</li>
          <li><a href="/replacement">Replacement</a> - replacement page</li></ul>`,
  });
}

export const ROUTES = {
  '/': renderIndex,
  '/cart': renderCart,
  '/replacement': renderReplacement,
  ...Object.fromEntries(Object.keys(VARIANTS).map(k => [`/${k}`, () => renderVariant(k)])),
};

// CLI
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const out = outIdx === -1 ? null : args[outIdx + 1];
  if (args.includes('--all')) {
    if (!out) { console.error('--all needs --out <dir>'); process.exit(1); }
    await fs.mkdir(out, { recursive: true });
    for (const [route, fn] of Object.entries(ROUTES)) {
      const name = route === '/' ? 'index' : route.slice(1);
      await fs.writeFile(path.join(out, `${name}.html`), await fn());
      console.log(`wrote ${path.join(out, `${name}.html`)}`);
    }
  } else {
    const key = args[0] || 'square';
    process.stdout.write(await renderVariant(key));
  }
}
