# K2487 Command Center — OCR Development

Private, independent sandbox for improving Kingshot Backpack screenshot recognition. This is a clean source snapshot of V2, not a fork and not a production deployment.

## Run locally

Clone this repository, then from its root run:

    python -m http.server 8000 --bind 127.0.0.1

Open http://127.0.0.1:8000/ in a browser. Create a dummy profile (e.g. QA Engineer / TEST) and save Backpack. Open Screenshot Import in the sidebar. Do not use real player data. No credentials or cloud setup are required.

## Code map

- `index.html`: Backpack, shared local inventory model, construction, research, training, pet and KvK calculators.
- `event-lab.html`: private HoG planning and screenshot import UI. Search for `renderImport`, `amount`, `savePrivateMaterials`, and `actualInventory`.
- `town-center.js`, `prep-scoring.js`: existing calculator rules; preserve their behavior.
- `shared-queue.js`: development stub; reads return an empty list and all appointment writes are blocked.
- `OCR-HANDOFF.md`: requirements, existing behavior, data contract and acceptance tests.

## Safety boundaries

No production Worker, D1 binding, secrets, live booking records, Cloudflare config or deployment workflows are copied. Browser storage keys in this sandbox are intentionally namespaced with `k2487-ocr-dev-`. Keep local-only recognition and use synthetic/redacted screenshots. Never deploy this repository into the production Cloudflare project. Make changes on a branch and submit a pull request for review. Production integration is a separate reviewed operation; do not copy the queue stub or dev storage names into production.

Current source snapshot: V2 release commit `43c1a401ba1c9a2c7afd3a25efa9f383155c15be`. Latest browser smoke test of this new sandbox is still pending.
