// Behaviour checks for the order previews, driven in headless Chromium
// against the Liquid harness:
//
//   - Confirm photos swaps the editing grid for the order preview, one tile
//     per magnet; Go back restores the grid
//   - after the save the small preview appears beside Add to Cart and the
//     modal keeps the preview through the "confirmed" state
//   - bulk shows one tile with the tier's magnet count
//   - "In your cart" on the product page lists the packs of that product
//   - the cart page draws a preview under every photo line and none under a
//     plain product, with an Edit photos link on each photo line
//   - Edit photos reopens the pack on the product page: from Cloudinary when
//     there is no browser copy (the frame is the whole upload, the cropper
//     says so), then saving uploads a fresh pack, repoints the cart line
//     through /cart/change.js and offers Back to cart
//   - a pack saved in this browser reopens from the browser copy
//
// Cloudinary's upload endpoint is intercepted, so nothing is uploaded; the
// preview images for the cart cases are fetched from Cloudinary for the real
// session in fixtures.mjs, so those two checks need the network.
//
//   npm run check-preview
//
// Needs the same Chromium setup as check-layout.mjs (see tools/README.md).
// Screenshots land in tools/.preview-shots/ for a look by eye.

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { PHOTO_SESSION } from './fixtures.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(TOOLS, '.chromium-libs', 'root', 'usr', 'lib', 'x86_64-linux-gnu');
if (fs.existsSync(LIB)) process.env.LD_LIBRARY_PATH = LIB + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '');
const SHOTS = path.join(TOOLS, '.preview-shots');
fs.mkdirSync(SHOTS, { recursive: true });

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('\n  playwright is not installed.\n    cd tools && npm install\n    npx playwright install chromium\n');
  process.exit(1);
}

const PORT = 8794;
const BASE = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, [path.join(TOOLS, 'serve.mjs'), '--port', String(PORT)], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/'); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

const results = [];
const check = (label, cond, detail = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${label}${cond ? '' : '  ' + detail}`); if (!cond) process.exitCode = 1; };

// Canvas-generated JPEGs pushed through the real file input. Odd-numbered
// photos are portrait so a rectangle set exercises both tile shapes.
const inject = (page, n) => page.evaluate(async (n) => {
  const dt = new DataTransfer();
  for (let i = 0; i < n; i++) {
    const portrait = i % 2 === 1;
    const c = document.createElement('canvas');
    c.width = portrait ? 900 : 1200; c.height = portrait ? 1200 : 900;
    const x = c.getContext('2d');
    x.fillStyle = ['#47b', '#b74', '#4b7', '#74b', '#b47', '#7b4'][i % 6]; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff'; x.font = 'bold 160px sans-serif'; x.fillText(String(i + 1), 60, 200);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    dt.items.add(new File([b], `p${i + 1}.jpg`, { type: 'image/jpeg' }));
  }
  const inp = document.querySelector('.hidden-file-input');
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}, n);
const thumbs = (page, n) => page.waitForFunction(n => document.querySelectorAll('.main-thumbnail-container .main-thumbnail').length === n, n, { timeout: 30000 });

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // No real uploads: the save step gets an empty success from here. The
  // public ids each save asked for are kept, to prove an edit lands on a
  // fresh pack rather than over the top of the one before.
  const uploadedIds = [];
  await ctx.route('https://api.cloudinary.com/**', route => {
    const m = /name="public_id"\r\n\r\n([^\r]+)/.exec(route.request().postData() || '');
    if (m) uploadedIds.push(m[1]);
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // --- rectangle: confirm step, go back, save, small preview, in your cart
  await page.goto(`${BASE}/rectangle`, { waitUntil: 'domcontentloaded' });
  const modalId = await page.evaluate(() => document.querySelector('.select-photos-modal').id);
  await page.evaluate(m => PhotoUploader.openModal(m), modalId);
  await inject(page, 5); await thumbs(page, 5); await page.waitForTimeout(300);
  const btn5 = await page.evaluate(() => document.querySelector('.select-photos-button').textContent.trim());
  await inject(page, 1); await thumbs(page, 6); await page.waitForTimeout(400);
  const btn6 = await page.evaluate(() => document.querySelector('.select-photos-button').textContent.trim());
  check('product button says Select photos short of the set and Check photos at the full set', btn5 === 'Select photos' && btn6 === 'Check photos', JSON.stringify({ btn5, btn6 }));

  await page.click('#modal-primary-btn');
  await page.waitForTimeout(400);
  const r1 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    const tiles = [...modal.querySelectorAll('.order-preview .photo-preview__tile')];
    return {
      previewMode: ['review','saving','confirmed'].includes(modal.dataset.phase),
      previewShown: getComputedStyle(modal.querySelector('.order-preview')).display !== 'none',
      gridHidden: getComputedStyle(modal.querySelector('.main-thumbnail-container')).display === 'none',
      tiles: tiles.length,
      faces: tiles.map(t => t.dataset.face),
      title: modal.querySelector('.modal-title').textContent.trim(),
      caption: modal.querySelector('.order-preview .photo-preview__caption')?.textContent,
      confirmShown: getComputedStyle(modal.querySelector('.order-preview__question')).display !== 'none',
    };
  });
  check('confirm step enters preview mode and hides the grid', r1.previewMode && r1.previewShown && r1.gridHidden, JSON.stringify(r1));
  check('preview has one tile per photo', r1.tiles === 6 && r1.caption === '6 rectangular magnets', JSON.stringify(r1));
  const safe = await page.evaluate(() => [...document.querySelectorAll('.order-preview .photo-preview__tile')].map(t => { const s = t.querySelector('.photo-preview__safe'); const r = s.getBoundingClientRect(), tr = t.getBoundingClientRect(); return s && r.width > 0 && r.width < tr.width && r.height < tr.height; }));
  check('every preview tile carries the printed-face outline inside it', safe.length === 6 && safe.every(Boolean), JSON.stringify(safe));
  check('tiles follow each crop\'s orientation', r1.faces.join(',') === 'landscape,portrait,landscape,portrait,landscape,landscape', r1.faces.join(','));
  check('confirmation question is shown with the preview', r1.confirmShown && r1.title === 'Check your photos', JSON.stringify(r1));
  await page.screenshot({ path: path.join(SHOTS, 'modal-preview-desktop.png') });

  // a tile in the pre-save preview opens the cropper for that photo; apply redraws the preview
  await page.evaluate(() => document.querySelectorAll('.order-preview .photo-preview__tile')[2].click());
  await page.waitForTimeout(1200);
  const t1 = await page.evaluate(() => ({ cropOpen: document.querySelector('#edit-photos-modal').classList.contains('active'), src: !!document.querySelector('#image-to-crop').src, previewMode: ['review','saving','confirmed'].includes(document.querySelector('.select-photos-modal').dataset.phase) }));
  check('preview tile opens the cropper for that photo', t1.cropOpen && t1.src && t1.previewMode, JSON.stringify(t1));
  await page.click('#crop-apply');
  await page.waitForFunction(() => !document.querySelector('#edit-photos-modal').classList.contains('active'), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  const t2 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    return { previewMode: ['review','saving','confirmed'].includes(modal.dataset.phase), tiles: modal.querySelectorAll('.order-preview .photo-preview__tile').length, confirmShown: getComputedStyle(modal.querySelector('.order-preview__question')).display !== 'none', buttons: modal.querySelectorAll('.order-preview [role="button"]').length };
  });
  check('after apply the preview is redrawn with the question still up', t2.previewMode && t2.tiles === 6 && t2.confirmShown && t2.buttons === 6, JSON.stringify(t2));

  await page.click('#modal-secondary-btn');
  await page.waitForTimeout(200);
  const r2 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    return { previewMode: ['review','saving','confirmed'].includes(modal.dataset.phase), gridShown: getComputedStyle(modal.querySelector('.main-thumbnail-container')).display !== 'none' };
  });
  check('go back restores the editing grid', !r2.previewMode && r2.gridShown, JSON.stringify(r2));
  await page.waitForTimeout(300);
  const outlines = await page.evaluate(() => [...document.querySelectorAll('.main-thumbnail-img-container')].map(c => { const b = c.querySelector('.safe-area-border'); return b ? b.getBoundingClientRect().width : 0; }));
  check('the grid has its safe-area outlines after go back (even after a re-crop from the preview)', outlines.length === 6 && outlines.every(w => w > 0), JSON.stringify(outlines));

  await page.click('#modal-primary-btn'); await page.waitForTimeout(200);
  await page.click('#modal-primary-btn');
  await page.waitForFunction(() => document.querySelector('#upload-complete').classList.contains('active'), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  const r3 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    const mini = document.querySelector('.order-preview-mini');
    return {
      previewMode: ['review','saving','confirmed'].includes(modal.dataset.phase),
      done: document.querySelector('#modal-primary-btn').textContent.trim(),
      complete: modal.querySelector('#upload-complete p').textContent.trim(),
      miniHidden: mini.hidden,
      miniTiles: mini.querySelectorAll('.photo-preview__tile').length,
      miniCaption: mini.querySelector('.photo-preview__caption')?.textContent,
      selectBtn: document.querySelector('.select-photos-button').textContent.trim(),
    };
  });
  check('preview stays through the confirmed state', r3.previewMode && r3.done === 'Done' && r3.complete === "Photos confirmed! Add them to your cart when you're ready.", JSON.stringify(r3));
  const loaded = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('.order-preview img, .order-preview-mini img')];
    await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = r; i.onerror = r; })));
    return { total: imgs.length, ok: imgs.filter(i => i.naturalWidth > 0).length };
  });
  check('both previews show real images after the save (object URLs still valid)', loaded.total === 12 && loaded.ok === 12, JSON.stringify(loaded));
  check('small preview appears beside Add to Cart after the save', !r3.miniHidden && r3.miniTiles === 6 && r3.miniCaption === '6 rectangular magnets', JSON.stringify(r3));
  await page.screenshot({ path: path.join(SHOTS, 'modal-confirmed-desktop.png') });

  // --- edit after the save: back to the grid, change one photo, confirm again
  const firstPacks = [...new Set(uploadedIds.map(id => id.split('/')[2]))];
  const props = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#test-product-form input[name^="properties["]')].map(i => [i.name.slice(11, -1), i.value])));
  const p1 = await props();
  check('first save writes the pack number to the form', firstPacks.length === 1 && p1._pack_number === String(Number(firstPacks[0].slice(5))), JSON.stringify({ firstPacks, p1 }));
  const e0 = await page.evaluate(() => ({ secondary: document.querySelector('#modal-secondary-btn').textContent.trim(), primary: document.querySelector('#modal-primary-btn').textContent.trim() }));
  check('confirmed state offers Edit photos and Done', e0.secondary === 'Edit photos' && e0.primary === 'Done', JSON.stringify(e0));
  // a tile in the confirmed preview is an edit: back to the grid, cropper open, pack no longer counting
  await page.evaluate(() => document.querySelectorAll('.order-preview .photo-preview__tile')[0].click());
  await page.waitForTimeout(1200);
  const t3 = await page.evaluate(() => ({ cropOpen: document.querySelector('#edit-photos-modal').classList.contains('active'), previewMode: ['review','saving','confirmed'].includes(document.querySelector('.select-photos-modal').dataset.phase), addDisabled: document.querySelector('button[name="add"]').disabled, selectBtn: document.querySelector('.select-photos-button').textContent.trim() }));
  check('tile in the confirmed preview opens the cropper and un-confirms the pack', t3.cropOpen && !t3.previewMode && t3.addDisabled && t3.selectBtn === 'Check photos', JSON.stringify(t3));
  await page.click('#crop-cancel');
  await page.waitForFunction(() => !document.querySelector('#edit-photos-modal').classList.contains('active'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  // back to the confirmed state for the Edit photos button check: confirm again
  await page.click('#modal-primary-btn'); await page.waitForTimeout(200);
  await page.click('#modal-primary-btn');
  await page.waitForFunction(() => document.querySelector('#upload-complete').classList.contains('active'), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  uploadedIds.length = 0; uploadedIds.push(...['x/y/' + (await props())._pack_number.padStart(2, '0').replace(/^/, 'pack-')]);
  await page.click('#modal-secondary-btn');
  await page.waitForTimeout(300);
  const e1 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    return {
      previewMode: ['review','saving','confirmed'].includes(modal.dataset.phase),
      gridShown: getComputedStyle(modal.querySelector('.main-thumbnail-container')).display !== 'none',
      confirmBtn: document.querySelector('#modal-primary-btn').textContent.trim(),
      secondary: document.querySelector('#modal-secondary-btn').textContent.trim(),
      addDisabled: document.querySelector('button[name="add"]').disabled,
      miniHidden: document.querySelector('.order-preview-mini').hidden,
      selectBtn: document.querySelector('.select-photos-button').textContent.trim(),
      props: Object.keys(Object.fromEntries([...document.querySelectorAll('#test-product-form input[name^="properties["]')].map(i => [i.name, 1]))).length,
    };
  });
  check('Edit photos returns to the grid with Looks good, continue', !e1.previewMode && e1.gridShown && e1.confirmBtn === 'Looks good, continue' && e1.secondary === 'Remove all photos', JSON.stringify(e1));
  check('editing after a save re-gates Add to Cart and strips the properties', e1.addDisabled && e1.props === 0 && e1.miniHidden && e1.selectBtn === 'Check photos', JSON.stringify(e1));
  // swap the last photo: remove it, add one
  await page.evaluate(() => { const btns = document.querySelectorAll('.thumbnail-action-btn[title="Remove"]'); btns[btns.length - 1].click(); });
  await page.waitForTimeout(200);
  await page.click('#remove-one-confirm-btn');
  await thumbs(page, 5);
  await inject(page, 1); await thumbs(page, 6); await page.waitForTimeout(400);
  await page.click('#modal-primary-btn'); await page.waitForTimeout(200);
  await page.click('#modal-primary-btn');
  await page.waitForFunction(() => document.querySelector('#upload-complete').classList.contains('active'), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  const packsUsed = [...new Set(uploadedIds.map(id => id.split('/')[2]))];
  const p2 = await props();
  check('re-confirm saves a fresh pack and repoints the form', packsUsed.length === 2 && packsUsed[1] > packsUsed[0] && p2._pack_number === String(Number(packsUsed[1].slice(5))) && p2._session_id === p1._session_id, JSON.stringify({ packsUsed, p1, p2 }));
  const e2 = await page.evaluate(() => ({ addDisabled: document.querySelector('button[name="add"]').disabled, miniTiles: document.querySelector('.order-preview-mini').querySelectorAll('.photo-preview__tile').length, secondary: document.querySelector('#modal-secondary-btn').textContent.trim() }));
  check('after the re-confirm Add to Cart is open again and the small preview is back', !e2.addDisabled && e2.miniTiles === 6 && e2.secondary === 'Edit photos', JSON.stringify(e2));

  await page.evaluate(m => PhotoUploader.closeModal(m), modalId);
  await page.waitForTimeout(200);

  const r4 = await page.evaluate(async () => {
    const cartBox = document.querySelector('.order-preview-cart');
    const imgs = [...cartBox.querySelectorAll('img')];
    await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = r; i.onerror = r; })));
    return { hidden: cartBox.hidden, packs: cartBox.querySelectorAll('.order-preview-cart__pack').length, tiles: cartBox.querySelectorAll('.photo-preview__tile').length, loaded: imgs.filter(i => i.naturalWidth > 0).length };
  });
  check('"In your cart" lists this product\'s pack from /cart.js', !r4.hidden && r4.packs === 1 && r4.tiles === 6, JSON.stringify(r4));
  if (r4.loaded !== 6) results.push(`NOTE  only ${r4.loaded}/6 cart preview images loaded from Cloudinary (network?)`);
  await page.evaluate(() => document.querySelector('.order-preview-mini').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(SHOTS, 'product-page-previews.png') });

  // --- bulk: one tile, tier badge
  await page.goto(`${BASE}/bulk-rectangle`, { waitUntil: 'domcontentloaded' });
  const bulkModal = await page.evaluate(() => document.querySelector('.select-photos-modal').id);
  await page.evaluate(m => PhotoUploader.openModal(m), bulkModal);
  await inject(page, 1); await thumbs(page, 1); await page.waitForTimeout(400);
  await page.click('#modal-primary-btn'); await page.waitForTimeout(300);
  const b1 = await page.evaluate(() => {
    const modal = document.querySelector('.select-photos-modal.active');
    return { tiles: modal.querySelectorAll('.order-preview .photo-preview__tile').length, badge: modal.querySelector('.order-preview .photo-preview__badge')?.textContent, caption: modal.querySelector('.order-preview .photo-preview__caption')?.textContent };
  });
  check('bulk preview is one tile with the tier count', b1.tiles === 1 && b1.badge === '× 30' && b1.caption === '1 photo on 30 rectangular magnets', JSON.stringify(b1));
  await page.screenshot({ path: path.join(SHOTS, 'modal-preview-bulk.png') });

  // --- phone: the preview fits
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.route('https://api.cloudinary.com/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push(e.message));
  await pp.goto(`${BASE}/rectangle`, { waitUntil: 'domcontentloaded' });
  await pp.evaluate(m => PhotoUploader.openModal(m), modalId);
  await inject(pp, 6); await thumbs(pp, 6); await pp.waitForTimeout(400);
  await pp.click('#modal-primary-btn'); await pp.waitForTimeout(400);
  const ph = await pp.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, tiles: document.querySelectorAll('.order-preview .photo-preview__tile').length }));
  check('phone: preview renders without horizontal overflow', ph.overflow <= 0 && ph.tiles === 6, JSON.stringify(ph));
  await pp.evaluate(() => document.querySelector('.order-preview').scrollIntoView());
  await pp.screenshot({ path: path.join(SHOTS, 'modal-preview-phone.png') });
  await phone.close();

  // --- cart page
  await page.goto(`${BASE}/cart`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => [...document.querySelectorAll('tr.cart-item')].every(r => r.hasAttribute('data-cart-photo-preview')), null, { timeout: 5000 });
  const c = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('.cart-photo-preview img')];
    await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = r; i.onerror = r; })));
    return [...document.querySelectorAll('tr.cart-item')].map(r => ({
      verdict: r.getAttribute('data-cart-photo-preview'),
      tiles: r.querySelectorAll('.photo-preview__tile').length,
      badge: r.querySelector('.photo-preview__badge')?.textContent ?? null,
      inDetails: !!r.querySelector('.cart-item__details .cart-photo-preview'),
      loaded: [...r.querySelectorAll('.cart-photo-preview img')].filter(i => i.naturalWidth > 0).length,
    }));
  });
  check('cart: pack line gets six tiles under its details', c[0].verdict === 'shown' && c[0].tiles === 6 && c[0].inDetails, JSON.stringify(c[0]));
  check('cart: bulk line gets one tile with the tier count', c[1].verdict === 'shown' && c[1].tiles === 1 && c[1].badge === '× 60', JSON.stringify(c[1]));
  check('cart: plain product gets nothing', c[2].verdict === 'none' && c[2].tiles === 0, JSON.stringify(c[2]));
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('tr.cart-item')].map(r => r.querySelector('.cart-photo-preview__edit')?.getAttribute('href') ?? null));
  const expectHref = `/rectangle?variant=rect-test-default&edit_session=${PHOTO_SESSION}&edit_pack=1&edit_line=pack1`;
  check('cart: Edit photos links name the pack and the line', hrefs[0] === expectHref && hrefs[1] && hrefs[1].includes('edit_pack=2') && hrefs[2] === null, JSON.stringify(hrefs));
  if (c[0].loaded !== 6) results.push(`NOTE  only ${c[0].loaded}/6 cart line images loaded from Cloudinary (network?)`);
  await page.screenshot({ path: path.join(SHOTS, 'cart-page.png'), fullPage: true });


  // --- Edit photos from the cart: reopen from Cloudinary, save, repoint the line
  const changes = [];
  page.on('request', r => { if (r.url().endsWith('/cart/change.js')) changes.push(JSON.parse(r.postData() || '{}')); });
  const idsBefore = uploadedIds.length;
  await page.goto(`${BASE}${expectHref}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.select-photos-modal.active') && document.querySelectorAll('.main-thumbnail-container .main-thumbnail').length === 6, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const o1 = await page.evaluate(() => ({
    from: document.querySelector('.select-photos-modal').dataset.loadedFrom,
    phase: document.querySelector('.select-photos-modal').dataset.phase,
    note: document.querySelector('.editing-note').hidden ? null : document.querySelector('.editing-note').textContent,
    product: document.querySelector('.select-photos-button').textContent.trim(),
    primary: document.querySelector('#modal-primary-btn').textContent.trim(),
    addDisabled: document.querySelector('button[name="add"]').disabled,
  }));
  check('Edit photos reopens the pack from Cloudinary when there is no browser copy', o1.from === 'cloudinary' && o1.phase === 'ready' && /versions you uploaded/.test(o1.note || '') && o1.product === 'Check photos' && o1.primary === 'Looks good, continue' && o1.addDisabled, JSON.stringify(o1));
  await page.evaluate(() => document.querySelector('.main-thumbnail').click());
  await page.waitForTimeout(1200);
  const o2 = await page.evaluate(() => ({ cropOpen: document.querySelector('#edit-photos-modal').classList.contains('active'), noteShown: !document.querySelector('.crop-info--reopened').hidden }));
  check('cropper on an uploaded crop says it is adjusting the uploaded version', o2.cropOpen && o2.noteShown, JSON.stringify(o2));
  await page.click('#crop-cancel');
  await page.waitForFunction(() => !document.querySelector('#edit-photos-modal').classList.contains('active'), null, { timeout: 15000 });
  await page.waitForTimeout(200);
  await page.click('#modal-primary-btn'); await page.waitForTimeout(300);
  await page.click('#modal-primary-btn');
  await page.waitForFunction(() => document.querySelector('.select-photos-modal').dataset.phase === 'confirmed', null, { timeout: 60000 });
  await page.waitForTimeout(300);
  const packsNow = [...new Set(uploadedIds.slice(idsBefore).map(id => id.split('/')[2]))];
  const o3 = await page.evaluate(() => ({
    primary: document.querySelector('#modal-primary-btn').textContent.trim(),
    complete: document.querySelector('#upload-complete p').textContent.trim(),
    miniHidden: document.querySelector('.order-preview-mini').hidden,
    addDisabled: document.querySelector('button[name="add"]').disabled,
    props: document.querySelectorAll('#test-product-form input[name^="properties["]').length,
  }));
  check('saving an edited pack uploads a fresh pack number', packsNow.length === 1 && packsNow[0] === 'pack-03', JSON.stringify(packsNow));
  check('the cart line is repointed at the fresh pack', changes.length === 1 && changes[0].id === 'pack1' && changes[0].properties && changes[0].properties._pack_number === '3' && changes[0].properties._session_id === PHOTO_SESSION, JSON.stringify(changes));
  check('an edited pack offers Back to cart and never reaches the product form', o3.primary === 'Back to cart' && /Photos updated/.test(o3.complete) && o3.miniHidden && o3.addDisabled && o3.props === 0, JSON.stringify(o3));
  await page.screenshot({ path: path.join(SHOTS, 'edit-from-cart-confirmed.png') });
  await page.click('#modal-primary-btn');
  await page.waitForURL('**/cart', { timeout: 15000 });
  await page.waitForFunction(() => [...document.querySelectorAll('tr.cart-item')].every(r => r.hasAttribute('data-cart-photo-preview')), null, { timeout: 5000 });
  const o4 = await page.evaluate(() => ({ src: document.querySelector('tr.cart-item .cart-photo-preview img')?.getAttribute('src') ?? '', href: document.querySelector('tr.cart-item .cart-photo-preview__edit')?.getAttribute('href') ?? '' }));
  check('Back to cart lands on the cart, which now shows the fresh pack', /pack-03\/01\.jpg/.test(o4.src) && /edit_pack=3/.test(o4.href), JSON.stringify(o4));

  // --- the pack just saved reopens from the browser copy
  await page.goto(`${BASE}${o4.href}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.select-photos-modal.active') && document.querySelectorAll('.main-thumbnail-container .main-thumbnail').length === 6, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  const o5 = await page.evaluate(async () => {
    const stored = await new Promise((resolve) => {
      const req = indexedDB.open('luxmagnetco-packs', 1);
      req.onsuccess = () => { const db = req.result; const g = db.transaction('packs').objectStore('packs').getAll(); g.onsuccess = () => { resolve(g.result.map(r => ({ key: r.key, originals: r.originals?.length, crops: r.crops?.length, frames: r.cropData?.length }))); db.close(); }; g.onerror = () => resolve(null); };
      req.onerror = () => resolve(null);
    });
    return { from: document.querySelector('.select-photos-modal').dataset.loadedFrom, note: document.querySelector('.editing-note').textContent, stored };
  });
  check('a pack saved in this browser reopens from the browser copy, with originals and frames', o5.from === 'store' && /Tap a photo to adjust it/.test(o5.note) && Array.isArray(o5.stored) && o5.stored.some(r => r.key.endsWith('/3') && r.originals === 6 && r.crops === 6 && r.frames === 6), JSON.stringify(o5));

  check('no page errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.kill();
}
console.log('\n  Order preview checks against the Liquid-rendered pages\n');
console.log(results.map(r => '  ' + r).join('\n'));
console.log(process.exitCode ? '\n  FAILED\n' : `\n  all preview checks passed - screenshots in ${path.relative(process.cwd(), SHOTS) || '.'}\n`);
