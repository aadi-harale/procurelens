# ProcureLens

**Procurement spend integrity, supplier exposure, and evidence-backed sourcing decisions.**

An independent portfolio prototype, designed to demonstrate enterprise procurement analytics and decision engineering. It is not a Fujitsu product, does not use Fujitsu's private data, and is not affiliated with Fujitsu.

## Run locally
Requires Node.js 20+; no dependencies, keys, or external database needed.

```bash
npm test
npm run build
npm run dev
```

Open http://localhost:4173. Deploy to Vercel by importing the GitHub repository; the included `vercel.json` builds the static site into `dist`.

## Experience
- Command center with calculated procurement KPIs and category/monthly spend.
- Searchable invoice/PO transaction ledger and CSV export.
- Supplier register with transparent factor scores and evidence coverage.
- Review queue: exact duplicate candidates, >10% contract-price deviations, missing PO references, unapproved suppliers.
- Resilience simulation: item, stock, demand, supplier outage, delivery deadline, eligibility and capacity bounds, concentration policy; exact cost-minimum allocation within the supported linear model.
- Validated CSV import, sample export and demo reset; session-only review states.
- Methodology, assumptions and integration roadmap.

## Demonstration script
1. Open Overview; explain the distinction between recorded gross spend and candidate exceptions.
2. Open Supplier risk and inspect Northstar Network Systems; show its score contributors, due diligence gap and category exposure.
3. Open an exception and trace it to a source transaction. Mark reviewed (not approved or paid).
4. Open Resilience simulator. The network switch scenario starts with 120 required units, 18 stock, Northstar unavailable and a 70% max sourcing share. Net demand is 102 units. Atlas and Vertex can meet demand within 14 days at INR 9,039,700, INR 675,700 above the primary quote benchmark. Change deadline to 9 days and run; the engine reports a shortfall rather than inventing a plan.
5. Download sample CSV; import it and show recalculation. Reset demo.

## Technical structure
```
index.html             application entry
src/data.js            seeded fictional ledger, supplier & offer masters
src/engine.js          pure analytics, validation, sourcing calculator
src/app.js             UI, session state, evidence review and exports
src/styles.css         responsive enterprise interface
tests/engine.test.js   deterministic correctness and edge-case tests
scripts/build.mjs      static artifact builder
scripts/server.mjs     local development server
docs/PLAN.md           enterprise roadmap and evaluation plan
```

## Data and constraints
580 deterministic synthetic ledger rows over Dec 2025–Nov 2026, including four seeded exact duplicate candidates. 13 fictional suppliers and four scenario items. All INR prices use integers, and all records share a fictional supplier master. CSV data is limited to 10,000 rows / 3 MB, validated before replacing the active ledger and kept in memory. Reports do not classify flagged monetary amounts as realised losses or savings.

The risk score is a configurable heuristic rather than a statistical prediction or legal/financial rating. Missing delivery data yields insufficient evidence, not reassurance. The sourcing solver is exact for independent upper bounds and constant unit prices, with a lexicographic objective of max fulfilled demand then minimum cost. Real-world bulk discount tiers, minimum order quantities, capacity sharing, uncertainty and correlated supplier outages require extensions.

## Enterprise deployment boundary
This release is a working front-end prototype with local deterministic logic, **not** a production ERP integration. It does not send documents to an LLM, connect to actual suppliers, place orders, persist reviews server-side, or calculate verified ESG emissions.
