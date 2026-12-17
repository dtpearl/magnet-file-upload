# Changelog

One entry per deploy to the live theme (`nostalgic-neutal-1-0`,
id 135466418259), newest first. Commit subjects are the detail; `git log` has
the rest. Snippet `Version:` lines and the table in the README say what is
live right now.

## 2026-12-17  View cart button visible in the cart notification

Commit 2133a56.

- What shipped: the styles snippet set white text on every element with
  the theme's `button` class, which hid the View cart label (an outline
  button with a white fill) on product pages. The rule now applies to the
  Select photos button only. The label colour comes from the theme's
  Outline button setting on Scheme 1, which was changed to #121212 in the
  theme editor the same day.
- Pushed: `photo-upload-styles` (2026-12-17.4), checksum verified.
- Also pushed, later the same day: the theme's own `assets/base-custom-style.css`
  with one rule appended, a #e3d9ce fill (Scheme 3 background) on
  `#cart-notification-button`, so the outline button reads as a button
  without a border. The stylesheet's hover rule still wins (black fill,
  white text). Pulled, edited and pushed with the CLI; checksum verified;
  no copy kept in the repo.
- Also pushed, later again: new snippet `cart-count-refresh` (2026-12-17.1)
  and `layout/theme.liquid` with one render line added after the footer
  sections. On a Back/Forward arrival the snippet fetches the header's
  cart-icon-bubble section and swaps it in, so the count matches the cart
  instead of the browser's saved copy of the page. Both checksums verified;
  the layout is not kept in the repo.
- Not pushed: every other snippet, unchanged.

## 2026-12-15  Order previews, cart editing, phase refactor, copy pass

Commits 4bf1aac, b5a7791, 370406a, bb7eb66 (see each for scope).

- What shipped: drops anywhere in the modal with a clear over-limit message;
  order previews in the modal at confirmation, beside Add to Cart and on each
  cart line; one phase-driven render with two footer buttons; the cropper
  sized to the photo with a desktop floor; warmer copy throughout; and editing
  a pack from the cart, with a browser copy of the originals in IndexedDB and
  a Cloudinary fallback, saving to a fresh pack and repointing the cart line.
- Pushed: `photo-upload`, `photo-upload-styles`, `photo-upload-core`,
  `photo-preview`, `cart-photo-preview`, `photo-upload-replacement`, and
  `templates/cart.json` with its Custom Liquid setting changed to
  `{% render 'cart-quantity-control' %}{% render 'cart-photo-preview' %}`.
- How: Shopify CLI, `shopify theme push --path theme --store
  luxmagnetco.myshopify.com --theme 135466418259 --nodelete --allow-live
  --only snippets/<file>`; verified by Admin API `checksumMd5` against local
  `md5sum`.
- Not pushed: `cart-quantity-control` and `social-consent`, unchanged.

## 2026-11-30  Social media consent checkbox

Commits 172b233, cdebc1f, 1375ed1.

- What shipped: an optional checkbox above Add to Cart that puts
  `Social media consent: Yes` on the order, with an info tooltip.
- Pushed: `snippets/social-consent.liquid` and the theme's own
  `snippets/buy-buttons.liquid` (not kept in this repo) with the three
  render lines quoted in the README. A normal theme publish refused because
  the stored copy's `locales/*.schema.json` files differed from live;
  `--only` leaves those alone.

## 2026-11-18 to 2026-11-20  First snippet deploys

Commits f7173c8, ca66999, 6501d0f, 770659e, 2261c5e, dc15563.

- What shipped: bulk magnets sold in tiers with the cart quantity locked;
  modal scrollbar at the screen edge; centred modal headings; darker copy
  and outline buttons for contrast; smaller drop zone and larger count once
  photos are in; shorter camera-roll label on phones.
- These were the first changes made as theme snippets after the Custom
  Liquid blocks were replaced (parity proven at 71c552e on 2026-11-17).

## Before 2026-11-17  Custom Liquid blocks

The flow originally shipped as blocks pasted by hand into Custom Liquid
sections. Those files were kept in `custom-liquid/` until 2026-12-16 and
removed once the snippets had been live for a month; `git show 04acf6c:custom-liquid/`
lists them. A paste-in form can be regenerated from the snippets, see
[docs/paste-in-blocks.md](docs/paste-in-blocks.md).
