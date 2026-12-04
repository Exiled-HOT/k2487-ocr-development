# Backup OCR engine (experimental)
This is an independent implementation based on the review-interface branch. It is not a live release and has no production credentials or appointment backend. No original screenshot set was available to calibrate the icon catalog, so no pre-trained layout or measured recognition rate is claimed.

## Local setup
1. Check out backup-recognition-engine. Use Node 22 and run npm install in the repository (pinned direct dependencies; commit a reviewed lockfile before any deployment). This downloads OCR code and English language model once, not game images.
2. Run npm test.
3. From this folder run python -m http.server 8000 --bind 127.0.0.1 and open http://127.0.0.1:8000/.
4. Save a test Backpack profile, open Screenshot Import, and click Calibrate backup scanner. Upload an original screenshot. Draw a rectangle around complete evenly spaced cells; set row/column counts and the quantity strip boundary. Train examples for each visible item by selecting the field and denomination, including resource/speedup units. Use a unique identity per distinct stack type (including secured vs ordinary); reuse it for examples of the same stack. Save calibration.
5. Upload original screenshots with the same dimensions/aspect and grid layout. Click Scan screenshots. Check each proposed quantity against complete holdings, add missing items, resolve conflicts and confirm before saving. Changing device, zoom, layout, scroll alignment or partial rows may require recalibration.

## Implementation
16x16 RGB icon descriptors and conservative absolute-distance / runner-up margin matching. Only matched cells go through a cropped, enlarged grayscale single-line OCR pass. One local Tesseract worker per batch, terminated at the end. OCR quantity parsing rejects ambiguous strings and nonintegers; unreadable/low-confidence quantities block the affected aggregate. Duplicate item identity with the same count contributes once across overlapping screenshots. Conflicting counts block the affected field. Distinct item identities with explicit denominations sum using safe integer arithmetic. All results are flagged as potentially partial totals, so no automatic save. Unrecognized cells are skipped, never replaced with zero.

Tesseract assets are served from local node_modules (worker, core directory and eng model); no CDN fallback is configured. The isolated event page CSP is expanded to self-hosted scripts/worker/model requests and wasm execution only; no external connect origin is allowed. Do not deploy this CSP or local server configuration to production without review. Keep this local sandbox on loopback.

## Validation
Pure logic tests cover quantity parsing, grid geometry, template ambiguity, overlap deduplication, denomination aggregation and conflict blocking. Actual browser OCR, calibration accuracy, mobile layouts and speed targets are not yet validated. Before production, test real redacted screenshots with known totals across devices, improve icon templates, verify exact precision and time, and pin the dependency tree.

## References
Tesseract.js API: https://github.com/naptha/tesseract.js/blob/master/docs/api.md
Local hosting: https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md
Language package: https://www.npmjs.com/package/@tesseract.js-data/eng
