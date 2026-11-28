# Real screenshot QA — 2026-11-28

Eight original screenshots, 54 enabled labeled observations (including overlapping observations); three provisional item identities excluded. Native desktop Tesseract was tested with a Python mirror of the JS detection and crop algorithms. This is NOT a browser/Tesseract.js end-to-end test, not an independent holdout dataset, and does not measure mobile performance.

- 179 detected tiles across all screenshots (includes irrelevant items).
- 50/54 eligible labeled observations matched the expected icon, zero wrong accepted icon matches; three tiles not found, one rejected as ambiguous.
- Original grayscale crop: 10/50 raw quantities exact, 6 accepted at confidence >=45 (2 correct, 4 wrong).
- White glyph isolation, primary crop: 45/50 raw exact, 30 accepted at confidence >=45 (29 correct, 1 wrong).
- Two white glyph crops: 41 agreeing exact readings before filtering; 30 accepted with agreement and at least one confidence >=45, all 30 exact in this sample. 20 matched observations deferred, four eligible observations missed/rejected by tile matching. This is a conservative prototype, not validated production accuracy.
- Quantity consensus added to automatic tile mode, preserving existing manual mode. Unreadable matched identities block their field aggregate; skipped unmatched tiles may still cause incomplete totals, so review remains required. Do not automatically replace Backpack values without verifying complete holdings.
- Raw screenshots, personal holdings, and per-item test quantities remain local; no personal data included here.
- Browser engine integration, cross-device tests, additional item identities, and complete-field coverage remain open. Not ready for production.
