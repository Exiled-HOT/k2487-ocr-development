# Independent phone QA — 2026-11-28

Frozen desktop icon and digit catalogs; eleven 738 × 1600 screenshots from a different player. 55 manually labeled eligible complete occurrences (40 unique identities after overlap). All eleven analyzed offline, including unsupported bonus, gear and decorative tiles as negative examples. The current UI has an eight-image limit: only the relevant four screenshots (resources pages, speedups, materials) are necessary for the enabled fields. No raw screenshots or player quantities committed.

Python mirror of tile recovery, icon thresholds and strict dual-threshold digit reader, no Tesseract fallback:
- Original: 45/55 correct identities, 19/55 exact identity + quantity, 5/16 complete field totals; zero wrong accepted identities or quantities.
- Bicubic resize to width 880 preserving aspect: 50/55 correct identities, 49/55 exact identity + quantity, 14/16 complete field totals, zero wrong accepted identities or quantities.
- 38/40 unique identities found after overlap. Ordinary 1K and 10K stone icons remain ambiguous; Stone total is partial and must NOT replace a complete balance. One duplicate Lv.3 chest reading deferred; conservative aggregation blocks that field even when another reading agrees with manual count.
- The phone set was used to choose normalization, so the optimized result is tuning-set accuracy, not a fresh holdout.
- Production-independent backup branch now uses high-quality Canvas resizing for widths 400–799; the offline test used OpenCV bicubic, so exact browser interpolation and results must be verified. Fallback crops use the same normalized image coordinates. Existing training-sized captures unchanged. Manual grid mode unchanged. No thresholds relaxed. Logic tests only; no browser OCR or device performance claim.
- All imports remain provisional and require explicit confirmation. Future work: prevent partial-field saves when known stacks are missing; add verified stone variants and test on a new phone set. Training screenshots for automatic mode should be normalized to the same width before adding new templates; calibration UI currently does not automatically normalize training images.
