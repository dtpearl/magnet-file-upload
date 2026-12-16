# Notification templates

Shopify's customer notification emails are Liquid, editable only in the
admin: **Settings → Notifications → Customer notifications → (template) →
Edit code**. There is no API for them, so the files here are hand copies.
Edit here, then paste the whole file over the admin editor's code box.

| File | Admin template | Ours |
| --- | --- | --- |
| `order-confirmation-email.liquid` | Order confirmation | A photo block on each magnet line, marked `luxmagnetco:` in a comment |

Everything else in the file is Shopify's default template as copied on
2026-12-16. Keep it that way: when Shopify changes its default, the diff
against this file shows what they changed, and our block is easy to lift
across.

## The photo block

Sits in the line item loop, after the visible line properties and before
the selling plan line. The default template renders the line items from
three loops (one layout for a single delivery method, one for a split cart,
and the pre-split legacy layout), so the block appears three times, each
copy identical. Change one, change all three.

For a line that carries the uploader's hidden properties it shows:

- A caption: "Your 6 photos", or "Your photo, on 60
  magnets" for bulk.
- One thumbnail per photo from Cloudinary, in pack order, scaled to fit a
  72px row. The URL is the print file itself with a display transformation,
  so what the customer sees is the crop that will print.
- "Spotted a mistake? Change a photo before we print.", linking to the
  line's `_replacement_url`: the existing replacement page, which already
  carries the session, product and variant it needs.

A line without those properties renders nothing extra.

### Expired photos

Cloudinary keeps uploads for 30 days. The URLs carry `d_placeholder`, so a
photo that has gone shows Cloudinary's generic question-mark image instead
of a broken image. Uploading an image to the cloud with the public id
`placeholder` replaces that with our own; nothing in the template changes.

## Checking a change

The admin editor has **Preview** and **Send test email**, both rendered
against a sample order that has no line item properties, so the block will
not appear in them. To see it, open a real order in the admin and use
**Resend email** on the order confirmation, or place a test order on the
password-protected store. Before pasting, from `tools/`:

    npm run check-email

renders the block alone against sample lines (a pack, a bulk pack, a plain
product), checks the three copies are identical, and parses the whole file.
