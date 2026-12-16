# Paste-in blocks instead of theme snippets

The code in this repo is deployed as theme snippets, added through the
theme's **Edit code** or pushed with the Shopify CLI. That is the simplest
form to install and the only one this repo tests. This page is for the case
where someone wants the other form: the same code pasted into **Custom
Liquid** sections and blocks in the theme editor.

## Why anyone would want that

Custom Liquid content lives in the template's settings, not in the theme's
files. When a theme from the Theme Store is updated to a new version, the
settings carry over and the files do not. So pasted blocks survive a theme
update, while snippets added through Edit code have to be added again
afterwards. If you expect to take theme updates and do not want to redo the
install each time, the paste-in form is worth the extra effort below.

## What stands in the way

- **A Custom Liquid value is capped at 50 KB.** The core snippet alone is
  well over that. It has to be split across two or more blocks in a fixed
  order, or trimmed of features (the order previews and the edit-from-cart
  flow are the largest), before it can be pasted.
- **Paste order matters.** Styles, then the preview renderer, then the core,
  then the product markup. The snippets get this right by rendering their
  own dependencies; pasted blocks rely on you.
- **Every product template needs its own copy.** This store has two. A
  change pasted into one and not the other goes unnoticed until a customer
  finds it.
- **Nothing in this repo tests the pasted form.** The harness renders the
  snippets. Once you have split or trimmed anything, you are testing by hand
  on the storefront.

## How to generate the blocks

From `tools/`:

    npm install
    npm run flatten

This writes one HTML file per block to `dist/blocks/` and prints each one's
size, flagging any over the limit:

| Block | Paste into |
| --- | --- |
| `photo-upload-styles.html` | A Custom Liquid block on both product templates, first |
| `photo-preview.html` | Both product templates, second; also the cart template if you want cart tiles |
| `photo-upload-core.html` | Both product templates, third. **Over the limit: split it** |
| `photo-upload-<shape>.html` | The product template for that shape, after the core, next to Add to Cart. `{{ product.id }}` is already restored |
| `photo-upload-replacement.html` | The replacement page, after styles and core |
| `cart-quantity-control.html` | The cart template, above the items |
| `cart-photo-preview.html` | The cart template, after the quantity control and the preview renderer |
| `social-consent.html` | Both product templates, just above the Buy buttons block; see the note below |

The shape blocks are rendered for one shape each, so the Liquid that chooses
the shape has already run. Paste the square block into the square product's
template, and so on. If one template serves several shapes, keep the
snippets instead; the flat form cannot choose at render time.

## Splitting the core

Shopify evaluates each block separately, so a script split across two blocks
works only if the first block leaves what the second needs on `window`. The
core is one module that assigns `window.PhotoUploader` at the end. Splitting
it means:

1. Find a boundary where everything above is self-contained: the module-level
   helpers (`PackStore`, the Cloudinary constants, `imageSize`, `closeModal`)
   are one natural first block.
2. Close the first block's `<script>` and expose what the second half uses
   on a namespace, for example `window.PhotoUploaderParts = { PackStore, ... }`.
3. Start the second block by reading those back, then paste the rest of the
   module.

Trimming is the alternative. Removing the order preview and the edit flow
takes out the `photo-preview` dependency, the `PackStore`, the cart repointing
and the preview rendering in the core, and the preview markup in the product
block. That is a fork of the code, not a configuration: the harness checks
will fail against it, and you keep it in step by hand.

## The social consent block

As a snippet, `social-consent` is rendered from inside the theme's product
form. A Custom Liquid block sits outside the form, so add
`form="product-form-{{ section.id }}"` to the checkbox or it will never be
submitted. The flattened block already uses `{{ section.id }}` where the
snippet took a `section_id` argument.

## Keeping it in step

The blocks are a build output. When the snippets change, run `npm run
flatten` again, redo any split or trim, and paste every block again into
every template that carries it. Keep the `Version:` comment at the top of
each pasted block so you can see at a glance which one has fallen behind.
