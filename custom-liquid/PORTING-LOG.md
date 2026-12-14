# Porting log: theme/snippets → custom-liquid

`theme/snippets/` is where changes are made. `custom-liquid/` is frozen at the
point the two were proven identical by `npm run verify`:

    parity commit: 71c552e  (2026-11-17)

Nothing in `custom-liquid/` is edited after that commit. If the pasted Custom
Liquid blocks ever need to catch up, this file plus git is enough to do it
without re-deriving anything.

## How to see what needs porting

| Want | Run (from the repo root unless noted) |
| --- | --- |
| Every snippet change since parity, as source | `git diff 71c552e -- theme/snippets` |
| One entry's change, as source | `git show <commit> -- theme/snippets` |
| What a browser would receive differently, per block | `cd tools && npm run drift` |
| The same, saved to a file | `cd tools && npm run drift -- --out ../dist/drift.diff` |

`npm run drift` renders both sides exactly as `npm run verify` does and prints a
unified diff of the rendered output for each target (four shapes, cart,
replacement). It ignores the differences the consolidation introduced on
purpose: whitespace, HTML comments, version stamps, JS quote style and trailing
commas. What remains is the change to carry across.

Rendered means `{{ product.id }}` shows up as the fixture id (`square-test`,
`rect-test`, `bulk-sq-test`, `bulk-rect-test`). Translate it back to
`{{ product.id }}` when pasting into a block.

## Which snippet maps to which block

| Snippet | Blocks to update |
| --- | --- |
| `photo-upload-styles.liquid` | `photo-upload-styles.html`, and the hand-maintained CSS copy in `test.html` |
| `photo-upload-core.liquid` | `photo-upload-core.html` |
| `photo-upload.liquid` (markup body) | all four of `photo-upload-square.html`, `photo-upload-rectangle.html`, `photo-upload-bulk-square.html`, `photo-upload-bulk-rectangle.html`; the `case` block at the top says which values each one gets |
| `photo-upload.liquid` (cart button control, bottom of file) | `cart-button-control.html` |
| `photo-upload-replacement.liquid` | `photo-upload-replacement.html` |
| `cart-quantity-control.liquid` | `cart-quantity-control.html` |
| `social-consent.liquid` | none: written after parity, it has no block. Its entry below says how to build one |

Two things only the blocks have: the 50 KB ceiling on a Custom Liquid setting
value, and a copy of the shared CSS in `test.html`. A change that fits a snippet
may not fit a block.

## Keeping this log

Every commit that touches `theme/snippets/` adds an entry under **Entries**, in
the same commit. `npm run verify` fails when the snippets differ from
`custom-liquid/` and this file has no entries, so a forgotten entry is caught
on the first run. Newest entry at the bottom.

Entry format:

```
### 2026-11-30  abc1234  One-line summary, same as the commit subject

- Snippets: photo-upload.liquid, photo-upload-core.liquid
- Blocks: photo-upload-bulk-square.html, photo-upload-bulk-rectangle.html, photo-upload-core.html
- What changed: two or three sentences a person could work from without the diff.
- Porting notes: anything not mechanical. A Liquid variable that becomes a
  different literal in each block, a change that must land in all four shape
  blocks, a CSS rule that also goes in test.html, anything that may not fit 50 KB.
```

The commit hash is what makes an entry complete: `git show <hash> -- theme/snippets`
is the exact change, so the prose only has to say what and why.

## Entries

### 2026-11-18  f7173c8  Sell bulk magnets in tiers and lock their cart quantity

- Snippets: photo-upload.liquid, cart-quantity-control.liquid
- Blocks: photo-upload-bulk-square.html, photo-upload-bulk-rectangle.html,
  cart-button-control.html, cart-quantity-control.html
- What changed: the two bulk products now carry a "Number of magnets" option
  whose values are whole sheets (45/90/180/270/450 square, 30/60/120/180/300
  rectangle). The product snippet builds a JSON map of variant id to magnet
  count and per-magnet price, renders a note under Select photo with the
  selected tier's per-magnet price, and the cart button control reads the
  chosen variant at upload, on every variant change and at submit, writing its
  count to `_magnets_per_unit` and the "Photos" property. The cart snippet
  locks every photo line, not just packs, since the tier is now the quantity
  and the theme's quantity selector is removed from the bulk template. The same
  snippet also fixes a bug the blocks still have: the reveal rule for unlocked
  steppers was less specific than the hide rules and never won, so every
  stepper in the cart stayed hidden. The verdict is now part of the hide
  selector and there is no reveal rule.
- Porting notes: the tier map is Liquid over `product.options`,
  `product.variants`, `variant.price` and the `money` filter, and must go in
  both bulk blocks (the pack blocks are untouched). The cart button control
  changes are shape-independent and go in cart-button-control.html once. In
  cart-quantity-control.html the gate becomes "property present", the
  verdict string "pack" becomes "locked", and the <style> block is replaced
  wholesale (it uses :is(), fine in every browser Dawn supports).

### 2026-11-18  ca66999  Put the modal scrollbar at the screen edge

- Snippets: photo-upload-styles.liquid
- Blocks: photo-upload-styles.html, and the CSS copy in test.html
- What changed: on desktop `.modal-content` is the scroller, and its 720px
  max-width with auto margins placed its scrollbar mid-screen on a laptop.
  The max-width and margin are gone; the cap is now the horizontal padding,
  `max(32px, calc((100% - 720px) / 2 + 32px))`, so the element spans the modal
  and the content box is the same 656px, centred, as before.
- Porting notes: one rule, `.modal-content`, in the shared stylesheet. The
  mobile override at 768px is untouched.

### 2026-11-18  6501d0f  Centre the modal headings

- Snippets: photo-upload-styles.liquid
- Blocks: photo-upload-styles.html, and the CSS copy in test.html
- What changed: `.modal-title-container` gets `justify-content: center` and
  `.modal-title` gets `text-align: center`, so "Select your photos" and "Crop
  your photo" sit on the same centre line as the rest of the modal instead of
  hugging the left edge of the content column.
- Porting notes: two declarations added to existing rules, nothing removed. The `magnets` constant (45/30)
  remains only as the fallback for a bulk product with no tier option.

### 2026-11-20  770659e  Darken the modal copy and outline buttons for contrast

- Snippets: photo-upload-styles.liquid
- Blocks: photo-upload-styles.html, and the CSS copy in test.html
- What changed: the grey used for informational copy on the cream modal
  background (`#6b7280` on `#f0e5d9`) measured 3.9:1, under the 4.5:1 AA
  floor, and the outline button border (`#9ca3af`) 2.0:1. Every copy rule
  that used it moves to `#374151`, the existing heading colour (8.3:1):
  `.crop-info`, `.content-subtitle`, `.post-selection-info`,
  `.progress-text`, `.processing-text`, and the resting text of
  `.remove-all-files-btn` / `.confirm-cancel-btn`, whose border becomes
  `#6b7280`. Their hover state is unchanged. `.upload-text .or-text` goes
  from `#9ca3af` to `#4b5563`, and the inactive `.orientation-toggle-btn`
  from `#7d7268` to `#4b5563` with its hover lifted to `#374151` so the two
  states stay distinct.
- Porting notes: colour values only, nine rules, no selector or layout change.
  All in the shared stylesheet, so the block and the test.html copy get the
  same substitutions. Not touched, by decision rather than oversight: the
  brand `#95887a` fill under white text (3.5:1 on the Upload button, 2.6:1 on
  the product page's Select photos button because of its `opacity: 0.8`) and
  the disabled Upload button, which WCAG exempts.

### 2026-11-20  2261c5e  Shrink the drop zone and enlarge the count once photos are in

- Snippets: photo-upload-styles.liquid, photo-upload-core.liquid, photo-upload.liquid
- Blocks: photo-upload-styles.html (and the CSS copy in test.html),
  photo-upload-core.html, all four shape blocks
- What changed: with some photos selected but not yet the full set, the
  36px "drag & drop / your photos / or" headline was the largest thing in
  the modal while the "5/9 photos selected" line was unstyled body text.
  `updateUploadUI` now toggles `has-photos` on `.upload-area` when the
  count is between one and the maximum. In that state the count line,
  which gains the class `file-count-display`, moves to the top of the zone
  (flex `order: -1`) at 22px bold (26px desktop), and the headline folds to
  one 16px line (18px desktop) above the upload button. Empty and complete
  states are unchanged.
- Porting notes: the markup change is one class attribute on the
  `file-count-display-{{ product.id }}` div and must land in all four shape
  blocks. The JS is one `classList.toggle` line in `updateUploadUI` plus the
  version stamps (header and `console.log`). The CSS is new rules only,
  one block before `.upload-status` and three in the 769px breakpoint.

### 2026-11-20  dc15563  Shorter camera-roll button label on phones

- Snippets: photo-upload.liquid, photo-upload-styles.liquid
- Blocks: all four shape blocks; photo-upload-styles.html and the CSS copy
  in test.html
- What changed: "Upload from camera roll or PC" measures 306px at its 14px
  Cardo size and the button's text area is 294px on a 390px phone, so it
  wrapped to an orphaned "PC" on every phone. The label is now two spans,
  `upload-btn-wide` and `upload-btn-narrow`; the stylesheet hides the
  narrow one and swaps them below 768px, where the button reads "Upload
  from camera roll". `text-wrap: balance` on the button keeps any wrap that
  still happens even. Below 768px the button's side padding drops from
  32px to 16px, which is what gets the shorter label onto one line at 320px.
  The JS only listens for clicks on this button, so the spans change nothing
  there.
- Porting notes: the markup is the same two spans in all four shape blocks.
  The CSS is one new rule after `.upload-btn:hover` and three in the existing
  768px block.

### 2026-11-30  172b233  Add the social media consent checkbox snippet

- Snippets: social-consent.liquid (new)
- Blocks: none exist. See porting notes to create one.
- What changed: an optional, unticked checkbox above Add to Cart on every
  product page: "Yes, you can feature my magnets on your social media,
  including behind-the-scenes content of them being made." Ticked, it submits
  the line item property `Social media consent: Yes`, which reaches the cart
  and the order; unticked, nothing is sent, so no such line on an order means
  no consent. An info button opens a tooltip (hover, focus or tap; Escape or a
  tap elsewhere closes it) saying the order may be filmed while printed, cut
  and packed and once finished, that uploaded photos may be visible, that no
  name or personal details are shared, and how to withdraw (the `shop.email`
  address). The snippet carries its own CSS and JS and depends only on the
  theme's `icon-info` snippet.
- Where it runs: not from a Custom Liquid block. The theme's own
  `snippets/buy-buttons.liquid` (not kept in this repo) renders it inside the
  product form, directly above `<div class="product-form__buttons">`, behind
  `request.page_type == 'product'`, passing `section_id`. Both product
  templates (default and `bulk-order`) use that snippet, so all four products
  got it. The exact lines are in the README and the snippet's header. Deployed
  to the live theme (nostalgic-neutal-1-0, #135466418259) on 2026-11-30 by
  pushing only those two files with Shopify CLI:
  `shopify theme push --theme 135466418259 --only snippets/social-consent.liquid
  --only snippets/buy-buttons.liquid --nodelete --allow-live`. The normal theme
  publish refused because the stored copy's 21 `locales/*.schema.json` files
  differ from live's, and `--only` leaves those alone. The live
  `buy-buttons.liquid` is the theme's original plus those three lines. The
  live `social-consent.liquid` matches this repo apart from its header
  comment.
- Porting notes: to rebuild it as a Custom Liquid block, paste the snippet
  body into a Custom Liquid block placed just above the Buy buttons block, in
  both product templates. A Custom Liquid block sits outside the product form,
  so add `form="product-form-{{ section.id }}"` to the checkbox, or it will
  never be submitted. Replace `section_id` with `section.id` when building
  `sc_id`. Keep the header as `{% comment %}`, not `<!-- -->`: it quotes a
  `render` line that Liquid would still run inside an HTML comment.

### 2026-11-30  cdebc1f  Match the social consent checkbox to the product form's width and type

- Snippets: social-consent.liquid
- Blocks: none exist (see the entry above)
- What changed: `.social-consent` gets `max-width: 440px`, the width of
  everything else in the product form: the theme's `.product-form__input`,
  `.product-form__buttons` and `.recipient-form` (44rem, and 1rem is 10px at
  this theme's 100% body scale), plus photo-upload's `.select-photos-button`
  and `.pack-status`. Its text was a fixed 1.4rem (14px). It is now 14px, and
  18px from 769px up, following photo-upload-styles' desktop type scale and
  matching the `.pack-status-note` box directly above it. At 18px the checkbox
  gets a 0.45rem top margin and the info button 0.15rem, to sit on the taller
  first line. The tooltip text stays 1.3rem.
- Checked and not applied: the theme's body text (15px, 16px from 750px)
  applies to description copy, not the form callouts. The `.product--no-media`
  centring only applies to products without media, and all four have media.
  `.recipient-form` has a 2.5rem bottom margin, but the theme only renders it
  for gift cards, so the checkbox keeps its 1.5rem gap above Add to Cart.
- Deployed: pushed alone to the live theme with
  `shopify theme push --path theme --theme 135466418259 --only
  snippets/social-consent.liquid --nodelete --allow-live`, so live now matches
  this file, header included.
- Porting notes: none beyond the entry above. The CSS is self-contained in
  the snippet's own `<style>`.

### 2026-11-30  1375ed1  Shorten the social consent checkbox label

- Snippets: social-consent.liquid
- Blocks: none exist (see the first social-consent entry)
- What changed: the label was "Yes, you can feature my magnets on your social
  media, including behind-the-scenes content of them being made." It is now
  "I'm happy for my order to be featured on your social media." The shorter
  text reads at a glance next to the checkbox. The tooltip is unchanged and
  still carries the full detail: filming while printing, cutting and packing
  as well as finished, uploaded photos visible, no name or personal details,
  and how to withdraw. Agreement still means ticking the box after reading the
  label, with the detail one tap away, so the label must not promise less than
  the tooltip. It is worded as the whole order, which covers both. The
  property stays `Social media consent: Yes`, so earlier orders and new ones
  read the same in the admin.
- Deployed: pushed alone to the live theme with the same `shopify theme push
  --only snippets/social-consent.liquid --nodelete --allow-live` command;
  live matches this file.
- Porting notes: none. The change is one line of label text.

### 2026-12-15  (this commit)  Catch drops anywhere in the modal and say what happened

- Snippets: photo-upload-core.liquid, photo-upload.liquid, photo-upload-styles.liquid
- Blocks: photo-upload-core.html, all four shape blocks, photo-upload-styles.html
  (and the CSS copy in test.html)
- What changed: only `.upload-area` was a drop target. Once photos are in,
  the zone is one strip and the thumbnail grid is most of the modal, and in
  testing the extra photos were dropped on the grid. No handler there means
  the browser's default: it opened the image in the tab, leaving the product
  page and the five photos already chosen. The whole
  `select-photos-modal-{{ product.id }}` element is now the target
  (dragenter, dragover, dragleave, drop, filtered to drags carrying files).
  While there is room, `drag-active` goes on the modal and the stylesheet
  tints the zone and frames `.modal-content` with a dashed outline, so "drop
  anywhere here" is visible; a dragenter/dragleave counter stops the frame
  flickering as the pointer crosses children. The old `.upload-area.dragover`
  rule and handlers are gone. A window-level dragover/drop listener calls
  `preventDefault` whenever either modal is open, so a drop on the backdrop
  or on the crop modal can no longer navigate away either. At the maximum
  the drop is still caught but nothing lights up and the zone stays hidden;
  `addFilesToFileInput` writes to the footer line instead: "This pack is
  full: you already have 6 of 6 photos. Remove a photo first to swap one in."
  (bulk: "This pack takes 1 photo and you already have it. Remove it first
  to swap in another.").

  Separately, dropping or picking more photos than the pack has room for
  showed "You can only upload a maximum of 6 photos." as plain red body text
  under the button, which read as a footnote. The picker and the drop zone
  already shared `addFilesToFileInput`, so one message serves both. It names the action and the numbers: "You dropped
  3 photos, but only 1 more will fit: you already have 5 of 6. None were
  added - please choose just 1." With nothing selected yet: "You chose 9
  photos, but this pack takes 6. None were added - please choose up to 6."
  The picker says "chose", the drop zone "dropped". The batch is still
  refused whole rather than trimmed. The message is scrolled into view,
  and the file input is cleared so re-picking the same files fires
  `change` again. Both `.upload-status` elements carry `role="alert"` so
  screen readers announce whatever is written to them. `.upload-status`
  is now a boxed callout (tinted background, border, 8px radius, full width
  of the zone up to 480px) and takes the 18px desktop size; the same box
  styles the unreadable-file and upload-failed messages, which share the
  class.
- Porting notes: in photo-upload-core.html, replace the three `uploadArea`
  drag listeners with the `selectPhotosModal` block (it uses the existing
  `anyModalOpen` helper), replace `addFilesToFileInput` and its two callers
  (the drop handler passes "dropped", the change handler "chose"), add the
  `photos()` helper above it, and bump the version stamps. In each shape
  block add `role="alert"` to the two `upload-status` divs. In the
  stylesheet replace `.upload-area.dragover` with the two `drag-active`
  rules, replace the `.upload-status` and `.upload-status:empty` rules, and
  add `.upload-status` to the 18px list in the 769px breakpoint.
