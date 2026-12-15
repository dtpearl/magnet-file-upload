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

### 2026-12-15  4bf1aac  Catch drops anywhere in the modal and say what happened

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

### 2026-12-15  b5a7791  Stop saying "upload" before checkout

- Snippets: photo-upload.liquid, photo-upload-core.liquid
- Blocks: all four shape blocks, photo-upload-core.html
- What changed: the customer is about to be able to see and change their
  photos from the cart until they check out, so the modal no longer talks
  about uploading, which from now on is reserved for the checkout step.
  The modal heading reads "Select your photos" while the set is being built
  and "Check your photos" once it is complete; both strings sit on the
  heading as `data-title-select` and `data-title-check` (bulk singular set
  in Liquid) and `updateUploadUI` swaps them. The picker button is "Choose
  from camera roll or PC" / "Choose from camera roll". The footer buttons
  are "Remove all photos" and "Confirm photos" ("Confirm photo" on bulk);
  the confirmation asks only "Are your photos looking good?" with "Yes,
  confirm", and the "Once uploaded they cannot be changed" sentence is
  gone from the modal - it belongs at checkout once cart editing exists.
  Progress reads "Saving 1 of 6...", the button "Saving...", success
  "Photos confirmed!", failure "Something went wrong saving photo N. Please
  try again." (and the button returns to its default label rather than a
  literal "Upload"). The product page button becomes "Photos confirmed",
  the disabled Add to Cart tooltip "Please select and confirm your photos
  first", and the pack note "One photo set per pack". Element ids, classes
  and the `photosUploaded` event are unchanged. The replacement page is
  post-order and keeps its upload wording.
- Porting notes: copy only, plus the two data attributes on the heading and
  the `modalTitleEl` block at the top of `updateUploadUI` in
  photo-upload-core.html, and the version stamps.

### 2026-12-16  b5a7791  Order previews in the modal, beside Add to Cart, and in the cart

- Snippets: photo-preview.liquid (new), cart-photo-preview.liquid (new),
  photo-upload.liquid, photo-upload-core.liquid, photo-upload-styles.liquid
- Blocks: none for the two new snippets (newer than the port, like
  social-consent); the changes to the three existing snippets would land in
  all four shape blocks, photo-upload-core.html and photo-upload-styles.html
- What changed: the customer now sees what will print at three points.
  `photo-preview` is one renderer, standalone CSS and JS on
  `window.PhotoPreview`: one tile per magnet at the magnet's physical ratio
  showing the whole crop, with the printed face marked by the same dashed
  blue box and shaded wrap margin the editing grid draws (pure CSS, inset
  by (55-50)/2/55 on squares and (83-78)/2/83 by (59-54)/2/59 on
  rectangles), orientation from the crop or from the image's own pixels,
  and on bulk one tile carrying the tier's "x 45" badge. The tiles sit in square cells on the editing grid's own
  column rule (200px minimum, 260px on touch, one 320px column on bulk), so
  the preview keeps the rows the customer arranged the set in; the small
  size is a fixed three-up miniature of the same sheet. `cloudinaryUrl` builds a resized delivery URL for a pack
  slot and `fromCartItem` turns a /cart.js line into a preview from its
  `_session_id`, `_pack_number`, `_photo_count` and the variant= in
  `_replacement_url`.
  In the modal, "Confirm photos" now sets `preview-mode` on the modal: the
  editing grid and its notes are hidden (`!important`, because
  `updateUploadUI` sets their display inline) and the `order-preview` block
  shows the tiles under "Your order preview" with the confirmation question
  below; "Go back" restores the grid, "Yes, confirm" saves with the preview
  still showing, and the "confirmed" state keeps it until Done. That state
  also offers "Edit photos" (`edit-photos-btn`, own class beside the
  remove button's styling, toggled with the hidden attribute): back to the
  grid, the saved pack stops counting - `photosEditing` makes the cart
  button control gate Add to Cart and strip the form's properties - and
  confirming again runs the same save, which now lands on a fresh pack:
  `resolveUploadTarget` takes the modal's last save and never reuses its
  number, because an unsigned upload to an existing public id keeps the old
  photo rather than replacing it. The form is repointed by the usual
  `photosUploaded`. A later edit from the cart is the same save with the
  cart line repointed instead of the form.
  Each tile in the modal's preview is a button (`onTileClick` on the
  renderer) that opens the cropper for that photo: before the save the
  preview stays up and `closeEditModal` redraws it on apply, with the
  confirmation question still showing; after the save it goes through
  `startEditing` first, so the pack stops counting and the customer
  confirms again from the grid. Leaving preview mode redraws the grid's
  outlines, which a rebuild while hidden had measured at 0x0. The product
  page button follows the state:
  "Select photos" while the set is short, "Check photos" once it is full
  and not yet confirmed, "Photos confirmed" after the save.
  On the product page, two boxes sit under the pack note, directly above the
  social consent checkbox and Add to Cart: "Your order preview" (the pack
  just confirmed, small tiles, a "View larger" link that opens the modal)
  and "In your cart" (every pack of this product in /cart.js, drawn from
  Cloudinary, refreshed after add to cart so the pack moves from the first
  box to the second).
  On the cart page, `cart-photo-preview` maps /cart.js lines to Dawn's
  `tr.cart-item` rows by position, as cart-quantity-control does, and
  appends the tiles and a note ("Check these before you check out. To change
  a photo, remove this pack and add a new one.") to each photo line's
  `.cart-item__details`; a MutationObserver re-applies after Dawn re-renders
  the rows. New call site: the cart template's Custom Liquid section becomes
  `{% render 'cart-quantity-control' %}{% render 'cart-photo-preview' %}`.
- Harness: the cart route now renders Dawn-shaped rows and both cart
  snippets; the cart fixture carries product ids and the photo properties
  of a real session (order #1011) so the tiles render locally;
  `npm run check-preview` drives all of the above in headless Chromium with
  the Cloudinary upload endpoint intercepted. check-tiers waits on
  DOMContentLoaded rather than load, since the cart page now fetches images.
- Porting notes: the new snippets have no block form; a Custom Liquid block
  would simply be each file's contents. In the shape blocks add the
  `order-preview` div after the thumbnail grid and the two product-page
  boxes after `pack-status`, and render photo-preview before the core. The
  core gains the preview helpers above `updateUploadUI`, the three element
  lookups, the preview-mode calls in the confirm, cancel, success and reset
  paths, and `refreshCartPreviews()` on init and reset. The stylesheet gains
  the `.order-preview*` rules before `.post-selection-info` and two sizes
  in the 769px breakpoint.

### 2026-12-17  b5a7791  One phase, one render, one event, two footer buttons

- Snippets: photo-upload-core.liquid, photo-upload.liquid, photo-upload-styles.liquid
- Blocks: photo-upload-core.html, all four shape blocks, photo-upload-styles.html
- What changed: the modal's state was implied by a class, four flags and
  label swaps in a dozen places, with three events keeping the cart button
  control's own copy in step. It is now one named phase - empty, selecting,
  ready, review, saving, confirmed - and one `render()` that writes every
  label, button, section and preview from it. `mode` holds review, saving
  and confirmed; the first three phases follow the photo count. The phase
  goes on the modal as `data-phase` and the stylesheet decides which
  sections show (upload area, grid, post-selection notes, order preview,
  the question under it), replacing the inline display writes and the
  `!important` rules. Labels are one table passed to `PhotoUploader.init`
  as `labels`, built in Liquid so the bulk singular is decided once; the
  product page button's text now sits in a `.select-photos-label` span so
  its icon survives the rewrite.
  The footer is two buttons relabelled by phase: `modal-secondary-btn`
  (Remove all photos in the grid, Edit photos in the review and confirmed
  phases) and `modal-primary-btn` (Confirm photos, Yes, confirm, Saving...,
  Done). The separate `upload-confirm` panel, its "Go back" and "Yes,
  confirm" buttons and the `edit-photos-btn` are gone: the review is a
  phase, not a confirmation panel, and "Go back" is "Edit photos". The
  remove-one and remove-all confirmations keep their panels and buttons.
  The three events (`photosUploaded`, `photosEditing`, `photosReset`) are
  one `photosState` event carrying the phase and, on confirmed, the save;
  the cart button control writes the properties on confirmed and strips
  them on anything else, with `added` on the post-add reset marking that a
  pack is in the cart. check-tiers dispatches the new event.
- Porting notes: this is a rewrite of the modal's state handling in the
  core (`init` from the state block through `render`, `save`,
  `leaveReview`, `editFromPreview` and `resetUploader`), the footer and
  labels in each shape block, the `photosState` listener in the cart button
  control, and the phase rules in the stylesheet. Port it as a whole or not
  at all.

### 2026-12-17  b5a7791  Crop container hugs the photo and keeps a desktop floor

- Snippets: photo-upload-core.liquid, photo-upload-styles.liquid
- Blocks: photo-upload-core.html, photo-upload-styles.html
- What changed: the cropper's container was full width at a fixed 500px
  that flex shrank to the 240px phone floor on a laptop's 650-700px of
  viewport, so a photo sat small between grey bars with the crop box on
  top of it. The core now sizes `.crop-container` from the photo's shape
  before Cropper is built and on resize, clearing it on close: landscape
  takes the stylesheet's height and the width that needs (capped at the
  modal width); portrait takes a taller box, up to 1.4x that height or
  three quarters of the viewport, so a phone photo is not squeezed under
  Cropper's 200px minimum width. From 769px the
  height is `min(500px, 64vh)` with a 400px floor, and the modal scrolls
  for the rest. check-layout fails a desktop crop under 400px.
- Porting notes: `fitCropContainer` and its resize listener sit above
  `startCropping` in the core, with one call at the top of the image's
  onload and one reset line in `closeEditModal`; the stylesheet gains a
  `.crop-container` rule in the 769px breakpoint.
- Deployed (covers the four b5a7791 entries above): pushed to the live
  theme (nostalgic-neutal-1-0, 135466418259) on 2026-12-15 with
  `shopify theme push --path theme --store luxmagnetco.myshopify.com
  --theme 135466418259 --nodelete --allow-live --only snippets/<file>` for
  photo-upload, photo-upload-styles, photo-upload-core, photo-preview and
  cart-photo-preview, then `templates/cart.json` the same way with its
  Custom Liquid setting changed to `{% render 'cart-quantity-control' %}{%
  render 'cart-photo-preview' %}`. Verified by Admin API checksums against
  local md5sum. Not pushed: photo-upload-replacement, cart-quantity-control
  and social-consent, which were already live and unchanged.

### 2026-12-17  370406a  Warmer copy: unreadable files, the cropped-set note, the cropper, and the grid's primary button

- Snippets: photo-upload.liquid, photo-upload-core.liquid,
  photo-upload-styles.liquid, photo-upload-replacement.liquid
- Blocks: all four shape blocks, photo-upload-core.html,
  photo-upload-styles.html, photo-upload-replacement.html
- What changed: the unreadable-file message is now a bold headline and a
  line of plain words - "Oops, we couldn't open "IMG_7099.HEIC"" / "This
  one's in a photo format your browser can't read. Save it as a JPEG or
  PNG and pop it back in. We can't wait to see it on a magnet!" - with a
  plural form naming the files ("A", "B" and "C"); filenames are inserted
  as text nodes. The note under the full grid reads "We've cropped your 9
  photos to fit square magnets." (bulk: "your photo"), "Keep faces and
  important details inside the blue dotted lines. Anything outside them
  wraps around the edge of the magnet." and "Tap any photo to adjust it.",
  which also replaces the bulk-only "Click your photo to resize or crop"
  line and its two style rules. `shape_word` for rectangles is "rectangle"
  rather than "rectangular". The grid's primary button is "Looks good,
  continue" (`primaryConfirm`). The cropper's subtitle is "Drag to move
  your photo. Drag a corner to make it bigger or smaller." and its note
  "Everything inside the dotted line shows on the front of your magnet.
  The rest wraps around the edges, so keep faces and important details
  inside.", in both the product modal and the replacement page. The order
  preview's hint uses the same "dotted line" and "Tap" wording.
  Also in the same pass, agreed one by one: the picker button is "Choose
  from your camera roll or computer" / "Choose from your camera roll"; the
  over-limit lines are "Oops, that's 3 photos but there's only room for 1
  more. Pop in just 1 and you're set." (from empty: "...but this pack
  takes 6. Pop in up to 6 and you're set.") and the full-pack line "This
  pack is full. Remove a photo first if you'd like to swap one in." (the
  chose/dropped distinction is gone, so `addFilesToFileInput` takes one
  argument again); the remove confirmations read "Remove this photo?
  You'll need to choose another to complete your set." with Keep it / Yes,
  remove and "Remove all 9 photos and start again?" with Keep them / Yes,
  start again (bulk: "Remove this photo and choose a different one?" with
  Keep it / Yes, remove); the review asks "Happy with how they'll print?"
  with "Yes, these are the ones" (bulk singular); the save states are
  "Oops, photo 3 didn't upload. Give it another go." and "Photos confirmed!
  Add them to your cart when you're ready.", and the progress reverts to
  "Uploading..." / "Uploading 1 of 6..." - "Saving" dated from the dropped
  idea of holding the upload until checkout, and the photos do upload at
  this step; the disabled Add to Cart
  tooltip is "Choose and confirm your photos first"; the replacement page
  says "Tap a photo to replace it ... Tap Undo ... to bring the original
  back." and fails with "Oops, that didn't upload. Give it another go."
  Kept as they were: the cart line note, the "rectangular" captions and
  the "Safe Print Area" label.
- Porting notes: copy only, plus removing the `bulk-click-instruction`
  paragraph and rules; the skipped-files block in `processNewFiles` is
  rewritten to build the two-line message from DOM nodes.
- Deployed: pushed to the live theme on 2026-12-15 with the same
  `shopify theme push ... --allow-live --only` command as the previews
  batch, for photo-upload, photo-upload-styles, photo-upload-core and
  photo-upload-replacement; verified by Admin API checksums.

### 2026-12-17  bb7eb66  Edit photos from the cart

- Snippets: photo-upload-core.liquid, photo-upload.liquid,
  photo-upload-styles.liquid, photo-preview.liquid, cart-photo-preview.liquid
- Blocks: photo-upload-core.html, all four shape blocks,
  photo-upload-styles.html; the two preview snippets have no block form
- What changed: a pack that is already a cart line can be reopened and
  changed. Each cart line's preview carries an "Edit photos" link (so does
  each pack under "In your cart" on the product page): the product page's
  own URL with `edit_session`, `edit_pack` and `edit_line`
  (`PhotoPreview.editUrl`). On load, the core reads those and reopens the
  pack in the modal, phase ready, with a note under the title saying it is
  editing the photos in the cart. The pack comes from one of two places. A
  browser copy, written to IndexedDB (`luxmagnetco-packs`, key
  `session/pack`) whenever a pack is confirmed: the full-frame originals,
  the crops, orientations and each crop's frame (`cropData`, Cropper's
  getData, recorded on Apply and for the default crop), so a reopened
  photo's cropper starts from the original with the frame the customer
  chose; records older than 14 days are pruned on the next product page
  load. Failing that (another browser, cleared storage, mismatched pack),
  the uploaded crops from Cloudinary, each the photo and the whole frame,
  with the note saying so and the cropper carrying a line that bigger
  reframes mean choosing the photo again. Saving an edited pack uploads a
  fresh pack as usual, then repoints the cart line through
  `/cart/change.js` (the line's properties with `_pack_number` replaced),
  shows "Photos updated! They're saved to your cart." and offers "Back to
  cart"; the small preview beside Add to Cart stays hidden and the product
  form never receives the pack (`photosState` carries `editing`, which the
  cart button control treats as not confirmed). Closing the modal after
  such a save resets the uploader and strips the edit parameters from the
  URL. If the line cannot be repointed, the customer is told the photos
  uploaded and asked to remove and re-add the pack.
- Harness: cart fixture lines carry `url`, `variant_id` and `key`;
  serve.mjs answers `/cart/change.js` in memory; check-preview drives the
  whole round trip against the real session in the fixture (reopen from
  Cloudinary, save to pack 3, line repointed, Back to cart lands on the cart
  showing pack 3, then the same pack reopens from the browser copy).
- Porting notes: in the core, `PackStore`, `imageSize` and the
  `photoModalClosed` event are module level; inside `init`, `cropData` and
  `editing` state, the frame recording in `createDefaultCrop`, the apply
  handler and the cropper's `ready`, `repointCartLine`,
  `loadPackFromCloudinary`, `loadPackForEditing`, the edit branch of `save`,
  the `photoModalClosed` listener, `resetUploader({ quiet })`, the editing
  labels in `render`, and the edit link handling after `refreshCartPreviews`.
  The shape blocks gain the `editing-note` paragraph, the
  `crop-info--reopened` paragraph and seven labels; the stylesheet the
  `.editing-note`, `.crop-info--reopened` and `.order-preview-cart__edit`
  rules.
- Deployed: pushed to the live theme on 2026-12-15 with the same
  `shopify theme push ... --allow-live --only` command for photo-upload,
  photo-upload-styles, photo-upload-core, photo-preview and
  cart-photo-preview; verified by Admin API checksums.
