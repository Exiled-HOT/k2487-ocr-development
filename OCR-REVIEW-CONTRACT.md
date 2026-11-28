# OCR review interface contract

This branch builds the upload/review experience, not a working recognition engine. No automatic item recognition is claimed. Run locally on localhost using README instructions and open Screenshot Import. Use **Try sample results** for a non-saveable demo; clear it to enter test quantities manually. The original crop tool is still available under Add item manually. Review UI is intentionally separate from the recognizer so both developers can work independently.

## Adapter
Supply a local script that defines window.K2487Recognition.scanBatch(images, options). Load it from event-lab.html before the inline script. The function is async. Inputs: images is an array of {file: File, hash: SHA-256 hex}; options.onProgress(done,total) may report progress. Output: array of {key, quantity, confidence}. Keys and limits are in ocr-review.js. quantity is a complete aggregate field total, integer in canonical units (speedup minutes, resource units, chest count); confidence is 0–1. The engine must aggregate distinct denominations/cells and resolve overlap before returning totals; the review layer never sums repeated aggregate candidates. Identical totals collapse, differing totals require manual resolution, low confidence and zero require verification. Unknown/invalid items are flagged as skipped. Use no external uploads; CSP currently allows only local scripts and images, no network fetch. Any local worker or model asset loading requiring a CSP change must be reviewed.

## Saving
One explicit Save to Backpack confirmation commits shared and private reviewed fields together via a single localStorage write. The module checks active profile and existing field limits, preserves all other data, converts speedup minutes to stored hours and rejects stale reviewed balances. Sample results are never saveable. The original manual crop path retains the older review-to-Backpack flow.

## Tests
Run node tests/ocr-review.test.cjs. Browser testing is still required: file selection/paste/drop, identical file hashing, duplicate review, mobile layout, save/cancel, reload Backpack, compare KvK results to manual entry, local storage error, adapter error and slow scan. No live appointments are accessible. Do not merge or deploy into production without review.
