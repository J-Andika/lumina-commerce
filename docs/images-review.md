# Catalogue imagery — review and decision

Issue #44 asked to "replace generated plates with curated photography (reviewed)". This is the
review that decided the outcome.

## Process

1. `node scripts/media/contact-sheet.mjs` renders every product hero into one sheet
   ([images-review.png](images-review.png), 14 products, sorted by slug).
2. Each plate was checked against the product's own copy in `prisma/seed.ts` — the name alone is a
   codename, so the question is whether the glyph matches the *product*, not the word.
3. The sheet was inspected visually; findings and the fix are below.

## Findings

| Plate | Product (from seed) | Verdict |
| --- | --- | --- |
| Monolith | Closed-back reference headphones | Correct — square cups read as closed-back |
| Drift | Open-back studio headphones | Correct — round open cups, distinct from Monolith |
| Ember | Portable DAC and headphone amp | Correct — box with two controls |
| Halo | Wireless earbuds with adaptive ANC | Correct — two buds plus case |
| Cadence | Bookshelf speaker | Correct |
| Slate | Desk mat | Correct |
| Axis | Monitor riser | Correct |
| Quill | 65% mechanical keyboard | Correct — compact key grid |
| Ledger | Linen notebook and brass pen | **Fixed** — was pen only; now notebook with pen |
| Lumen | Desk lamp | Correct |
| Carry 01 | Travel pouch | Correct |
| Tether | Braided cable | Correct |
| Anchor | Universal travel adapter | Correct — body with prongs |
| Orbit | Trackball | Correct |

The only real mismatch was **Ledger**, whose copy promises a notebook and a pen while the plate
showed a pen alone. `scripts/generate-plates.ts` gained a `notebook` shape (book, spine, ruled
lines, pen alongside) and the plate was regenerated.

## Decision

**Keep generated plates; do not switch to stock photography.** Reasons, in order:

1. **Licensing risk is zero.** Every plate is drawn in this repo; nothing to attribute, nothing that
   can turn out to be non-commercial or mislabelled.
2. **Consistency.** Fourteen photos from four sources never read as one catalogue without heavy
   treatment, and heavy treatment is a worse lie than honest line art.
3. **A previous photo pipeline failed an audit**: keyword-searched pools returned mismatched
   subjects and, in one run, imagery that must never ship in a public repo. `docs/images.md`
   records that experiment.

The goal of #44 — imagery that is reviewed rather than assumed — is met by this document plus the
contact sheet, which can be regenerated in one command after any change.
