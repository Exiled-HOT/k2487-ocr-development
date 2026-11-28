# Backpack screenshot recognition — engineer handoff

## Goal
Upload or paste several Kingshot Backpack screenshots, automatically recognize the item and quantity, show a compact editable review, then transfer confirmed inventory values. Preserve existing calculator accuracy and a simple mobile workflow.

## Current limitations
The existing browser-only importer accepts PNG/JPEG/WebP, up to 8 images and 20 MB each; it supports selecting a crop and native TextDetector when available. TextDetector is not portable. Item identity, denomination/multiplier and quantity are manually selected. It does not automatically identify inventory icons or reliably associate them with quantities. Review entries replace overlapping totals rather than silently summing them. No screenshots are uploaded by the current importer.

## Proposed implementation
- Evaluate locally hosted Tesseract.js or another client-side OCR library with an appropriate license. Pin dependencies; do not add external uploads or uncontrolled CDN requests. The event page currently has a restrictive CSP (connect-src none); any required CSP changes must be reviewed, minimal and limited to local assets.
- Segment game inventory cells, identify icons with a versioned template/metadata catalog, crop and recognize quantity labels and resource/speedup denominations.
- Normalize counts and denominations using integer arithmetic. Track source image/cell and confidence; ask the user to confirm unknown or low-confidence cells. Avoid double counting overlapping screenshots. Distinguish different items that feed the same aggregate.
- Keep review editable and explicit; no inventory mutation until confirmation. If a partial import is confirmed, preserve all unreviewed fields. Never overwrite saved values with a guessed zero.
- Support desktop and mobile; handle varying screen sizes, scaling, language, and screenshots with compressed labels. Keep manual entry as fallback.

## Existing inventory contract
Browser localStorage key in production: `k2487-prep-v1`; here: `k2487-ocr-dev-prep-v1`. The active profile is `state.profile`, and `state.backpacks[playerKey(profile)]` stores the inventory; profile key uses trimmed lowercased name and uppercased alliance. Shared values: `held` (Truegold), `hammers`, `speedups` (hours in storage), `upgrade.resources`, `upgrade.chests`, plus gold in `state.extraGold[id]`. Additional private HoG fields are stored in `hogInventory`. Import review values are canonical integer quantities; regular speedup review quantities are in minutes, converted by Backpack into days/hours. Private Master speedups are minutes.

Review keys: held, hammers, Bread, Wood, Stone, Iron, gold, Construction, Research, Training, General, chest0–chest5, dust, tempered, Master, common, advanced, rare, epic, mythic, widgets, mithril, emblems, manuscripts. See actual code for exact labels, limits and data types. Existing handoff uses the pending review key `k2487-ocr-dev-import-review` (production `k2487-hog-import-review`) with {profile, values}, and Backpack prefill requires an explicit Save Backpack. Private HoG values are saved after confirmation on import. Preserve these boundaries or propose a reviewed compatible migration.

## Acceptance checklist
- Synthetic and redacted screenshot fixtures: known icon/quantity pairs; ambiguous icons; cropped cells; duplicate screenshots; overlapping pages; compressed and mobile screenshots.
- Numeric tests: 5m/1h/1d speedups, 500M resources, decimal K/M/B abbreviations, multiple denominations, comma/period formatting, zero and invalid input, overflow/upper bounds. No float rounding errors or invented quantities.
- Review tests: correction, rejection, unknown items, duplicates, cancel without mutation, partial save preserving existing balances, active-profile isolation.
- Regression: compare KvK totals and construction affordability against manual entry for identical confirmed inventories; verify saved HoG quantities and projections. The automatic event schedule is a planning estimate, not a live game feed.
- Verify no external network traffic or real appointment mutations; confirm mobile layout and accessible controls.

## Deliverables
A focused PR with implementation, automated tests, sample fixtures without personal information, README updates, dependency/license notes, accuracy results and known limitations. Explain how to reproduce recognition locally. Do not modify production scoring rules or deploy anything to the live website.
