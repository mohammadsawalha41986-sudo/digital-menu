# Static private review of NORIVA
This review companion only supports the four current public menu IDs. It
requires an existing successful Next production build, the bundled public
fonts and assets, and locally captured public menu HTML and API JSON files
named `<id>.html` and `<id>.json`. The extractor verifies item codes
against the API. It does not accept credentials or connect to the database.

```sh
python3 scripts/review-preview/snapshot.py /path/to/public/snapshots /tmp/snapshots.json
node scripts/review-preview/build.mjs /path/to/isolated/review/dist /tmp/snapshots.json
```

Serve the output privately using a static host. Do not commit the snapshot
data to the production repository. Preview-only ordering, external
navigation and real form submission are blocked; menu browsing, campaign
simulation, and local catalog edits are interactive. Local edits are scoped
to the selected restaurant and are not synced to production. The review
companion does not include authenticated operational, orders, staff or
accounting data.
