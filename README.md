# magnet-file-upload

The photo-upload flow for luxmagnetco.myshopify.com: customers choose and crop
photos on the product page, the crops upload to Cloudinary, and the order line
carries the pack that the print dashboard reads. Built as Shopify theme
snippets, tested locally, deployed with the Shopify CLI.

## Repository layout

| Path | What it is |
| --- | --- |
| `theme/snippets/` | The storefront code. **The only place changes are made.** |
| `notifications/` | Hand copies of admin-side templates that Shopify has no API for. Edited here, pasted back into the admin. |
| `tools/` | Local Liquid harness: render, test and deploy the snippets with no store involved. See [tools/README.md](tools/README.md). |
| `docs/` | Guides that are not needed day to day, such as [generating paste-in Custom Liquid blocks](docs/paste-in-blocks.md). |
| `CHANGELOG.md` | One entry per deploy to the live theme. |

The companion print dashboard lives in a sibling repo, `../magnet-dashboard`.
It reads each order line's `_session_id` and `_pack_number` and lists exactly
that Cloudinary folder, so the properties and the folder layout below are a
contract between the two repos.

## The snippets

| Snippet | Holds | Goes on |
| --- | --- | --- |
| `photo-upload-styles` | Every CSS rule in the project | pulled in automatically |
| `photo-upload-core` | All shared JS | pulled in automatically |
| `photo-preview` | The order preview renderer (magnet tiles), own CSS and JS | pulled in automatically |
| `photo-upload` | All four shapes + cart button control + order previews | both product templates |
| `photo-upload-replacement` | The replacement page | the replacement page |
| `cart-quantity-control` | Quantity lock | cart template |
| `cart-photo-preview` | Photo tiles and the Edit photos link under each magnet line | cart template |
| `social-consent` | Optional "feature my order on social media" checkbox | the theme's `buy-buttons` snippet |
| `cart-count-refresh` | Header cart count corrected after Back/Forward | the theme layout |

`photo-upload` and `photo-upload-replacement` pull in the styles, preview and
core themselves, so there is no paste order to get wrong. Snippets are theme
files, so the 50 KB ceiling on a Custom Liquid setting value does not apply.

### Call sites

| Where | Line |
| --- | --- |
| Both product templates (a Custom Liquid block next to Add to Cart) | `{% render 'photo-upload', product: product %}` |
| Cart template, above the items (a Custom Liquid block) | `{% render 'cart-quantity-control' %}{% render 'cart-photo-preview' %}` |
| Replacement page | a section, see below |
| `snippets/buy-buttons.liquid`, above `<div class="product-form__buttons">` | see below |

> **`{% render %}` has an isolated scope.** Unlike the deprecated `{% include %}`
> it does not inherit the parent's variables, so `product` must be passed in.
> Omit it and nothing renders: no output, no error. `npm run verify` has a
> regression test for exactly this.

The social consent lines in the theme's own `buy-buttons.liquid` (not kept in
this repo) are:

```liquid
{%- if request.page_type == 'product' -%}
  {%- render 'social-consent', section_id: section_id -%}
{%- endif -%}
```

Re-add them if the theme is ever replaced or updated, or the checkbox
disappears without any error. Ticking it puts `Social media consent: Yes` on
the order; no line means no consent.

### The replacement page as a section

Sections appear in the theme editor and can be added to templates by dragging;
snippets cannot. Edit code → **Sections** → "Add a new section" named
`photo-upload-replacement`, containing:

```liquid
{% render 'photo-upload-replacement' %}

{% schema %}
{
  "name": "Photo replacement",
  "presets": [{ "name": "Photo replacement" }]
}
{% endschema %}
```

The `presets` array is what makes it appear under **Add section**. In the
theme editor, open the page, use **Create template** so it is not added
site-wide, and add the section. It looks sparse in the editor because it needs
`?session=…&product=…&variant=…` to render slots; a `designMode` guard stops
it redirecting you out of the editor.

## Installing on a theme

Browser only, no CLI needed:

1. Online Store → Themes → **duplicate the theme first**
2. On the duplicate: ⋯ → **Edit code**
3. **Snippets** → "Add a new snippet" for each file in `theme/snippets/`. Name
   them without the extension: `photo-upload-styles`, not
   `photo-upload-styles.liquid`
4. Add the call sites above
5. Preview the duplicate, then publish

Or push from this machine with the CLI: `cd tools && npm run deploy`, which
uploads only the listed snippets. Details, flags and the reasons for them are
in [tools/README.md](tools/README.md#deploying-with-the-shopify-cli).

Snippets added through Edit code do not survive a theme version update; the
call sites in Custom Liquid blocks do. If that matters, see
[docs/paste-in-blocks.md](docs/paste-in-blocks.md) for the fully pasted form.

## Local testing

    cd tools
    npm install
    npm run dev        # http://127.0.0.1:8080

Renders `theme/snippets` on every request, so editing a snippet and refreshing
is the whole loop; nothing is uploaded to Shopify.

| Command | Checks |
| --- | --- |
| `npm run verify` | Liquid behaviour: scope isolation, variant selection, every snippet renders. No browser. |
| `npm run check` | The upload flow across 10 viewports in headless Chromium: overflow, touch targets, crop container, scroll lock. |
| `npm run check-tiers` | Bulk tiers and the cart quantity lock put the right numbers on the line item. |
| `npm run check-preview` | Order previews in the modal, beside Add to Cart and on the cart, including the edit-from-cart round trip. |
| `npm run check-email` | The photo block in the order confirmation email renders for magnet lines and nothing else. No browser. |

The browser checks need a one-off `npm run setup-libs` on Linux, which needs no
root. Details in [tools/README.md](tools/README.md).

## Before deploying

Two behaviours are verified only in Blink (headless Chromium and Edge). On iOS
every browser is WebKit, and desktop device emulation never changes the
rendering engine or simulates a collapsing URL bar. **Test these on a physical
iPhone after a deploy that touches the modal:**

1. **Scroll lock.** Open a product page and scroll down a little, so the
   product title is just off the top but the Select photos button is still
   visible. Tap it, add a few photos so the modal can scroll, then swipe up
   and down inside it, including hard swipes at the very top and bottom: the
   page behind must not move. Close the modal. **The page should be exactly
   where it was.** If it has jumped to the top, or will not scroll at all,
   that is the failure. Also open the cart drawer, close it, then open the
   photo modal and repeat, in case both apply a lock.
2. **`100dvh`.** Scroll slightly so Safari's URL bar collapses, then open the
   modal and scroll to the footer. The primary button must be reachable, not
   pinned under the bottom toolbar. A small shift as the toolbar collapses is
   expected; content permanently hidden behind it is not.
3. **Replacement page undo.** Needs a real order. Open a replacement URL on a
   phone and check the Undo pill is comfortably tappable and does not collide
   with the Keep/Replaced badge in the opposite corner.

## Live versions

Each snippet carries a `Version:` line in its header. This table says what is
on the live theme; update the row in the same commit as the bump.

| Snippet | Current version |
| --- | --- |
| [photo-upload-styles.liquid](theme/snippets/photo-upload-styles.liquid) | 2026-12-17.4 |
| [photo-upload-core.liquid](theme/snippets/photo-upload-core.liquid) | 2026-12-17.3 |
| [photo-preview.liquid](theme/snippets/photo-preview.liquid) | 2026-12-17.1 |
| [photo-upload.liquid](theme/snippets/photo-upload.liquid) | 2026-12-17.3 |
| [photo-upload-replacement.liquid](theme/snippets/photo-upload-replacement.liquid) | 2026-12-17.1 |
| [cart-quantity-control.liquid](theme/snippets/cart-quantity-control.liquid) | 2026-11-18.1 |
| [cart-photo-preview.liquid](theme/snippets/cart-photo-preview.liquid) | 2026-12-17.1 |
| [social-consent.liquid](theme/snippets/social-consent.liquid) | 2026-11-30.3 |
| [cart-count-refresh.liquid](theme/snippets/cart-count-refresh.liquid) | 2026-12-17.1 |

To see what changed between versions, use `git log <file>` on any snippet.
Deploys are recorded in [CHANGELOG.md](CHANGELOG.md).

## Admin-side pieces

Shopify has no API for notification templates, so
[notifications/order-confirmation-email.liquid](notifications/order-confirmation-email.liquid)
is a hand copy of Settings → Notifications → Order confirmation, with a photo
block on each magnet line. Edit it here, then paste the whole file over the
admin editor's code box. See [notifications/README.md](notifications/README.md).

## The replacement page

Customers edit their photos before checkout, in the modal and with Edit
photos from the cart. The replacement page is ours to hand out: its URL is
written to the hidden `_replacement_url` line property and shown in the print
dashboard, and we send it to a customer when we spot a problem with their
photos. The dashboard (`../magnet-dashboard`) records every full export and
flags an order whose photos changed after it, so a replacement that arrives
after a print file was made is caught.
