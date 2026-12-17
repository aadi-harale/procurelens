# ProcureLens

**Spend intelligence · Supplier exposure · Evidence-to-resilience decisions**

[Live deployment](https://procurelens.vercel.app) | [Architecture](docs/ARCHITECTURE.md) | [Enterprise roadmap](docs/PLAN.md) | [Benchmark results](docs/benchmark.json)

ProcureLens is an independent enterprise procurement portfolio project. Rather than produce a risk dashboard alone, it connects transaction exceptions, governance evidence and operational recovery decisions. It is not affiliated with Fujitsu and does not use Fujitsu's internal data.

## What makes the decision certificate different

A critical supplier may be risky, approved, unqualified, or waiting for an expired document to be verified. A single supplier risk score cannot tell procurement which evidence actually changes a sourcing decision. ProcureLens calculates:

1. **Fixed-plan exposure** — units missing if pre-existing commitments cannot be changed after a supplier fails.
2. **Recoverable feasibility** — units still missing after retaining surviving orders and obtaining replacements within spare capacity, recovery lead time, approval, documentation and concentration limits.
3. **Evidence unlock** — enumerate the approved suppliers with pending/expired documents; simulate hypothetical verification before procurement and find the smallest set that covers all modeled disruptions. Verification is never automatically applied.

The built-in example demonstrates the difference: with 120 network switches and 18 units of stock, 102 units must be sourced. In the default four scenarios, two are recoverable with current evidence; worst recoverable shortfall is 42. If Northstar's due diligence evidence is independently verified before ordering, a counterfactual plan covers all four. Adding a joint outage exposes a remaining gap that evidence alone cannot repair.

These are conditional, synthetic scenario results, not a guaranteed resilience rating. Risk-aware sourcing, contingency planning and scenario optimisation already exist in research and industry; the project contribution is this evidence-linked, exact-search decision workflow, not a claim of global novelty.

## Experience
- Professional procurement overview with spend trend, category distribution and supplier risk/exposure matrix.
- Searchable purchase transaction ledger, CSV export and evidence-backed exception review.
- Transparent supplier score factors and independent approval/documentation status.
- Sourcing simulator with explicit infeasibility and all exclusion reasons.
- Decision certificate: retained orders, recovery capacity, scenario matrix, evidence-unlock analysis.
- Validated CSV import; optional account-scoped persistence and append-only review events.
- Documented methodology, data boundary and integration roadmap.

## Stack
- **Client:** standards-based JS modules, responsive CSS, SVG charts.
- **API:** Node.js Vercel Functions, shared service module; same handler under local HTTP development.
- **Database:** dedicated Supabase PostgreSQL project, relational synthetic reference tables, RLS-scoped private workspaces and review events. No service-role key in browser or source.
- **Algorithms:** deterministic flags and risk score; exact greedy min-cost allocation for separable linear constraints; exhaustive evidence-set enumeration; scenario-specific greedy recovery.

## Run locally
Requires Node.js 20+. No package installation or keys needed for local seeded mode.

```bash
npm test
npm run benchmark
npm run build
npm run dev
```

Open http://localhost:4173. Local seed mode deliberately disables account persistence. The server, not the browser, executes analysis. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as environment variables for PostgREST-backed mode; do not commit credentials. Create tables with [db/schema.sql](db/schema.sql), generate data with `npm run seed:generate`, then apply the generated seed once to an empty project.

## Reproduce the demonstration
1. On Overview inspect gross spend, exception amount and the risk/exposure scatter.
2. In Supplier risk, open Northstar Network Systems and show the separate due-diligence hold.
3. In Exception queue, inspect a duplicate invoice and mark it reviewed. Demo review state stays local; account users must explicitly save their workspace before persistent events.
4. Open Decision certificate. Show fixed vs recoverable gap and the evidence unlock. Turn on joint outage; demonstrate evidence-only mitigation is insufficient.
5. Use Sourcing simulator to set the 48-port switch deadline to nine days: a 102-unit shortfall should appear. Show the server's eligibility reasons.
6. Download demo CSV, import a valid subset and show all analytics recompute server-side.

## Verification
`npm test` covers deterministic data, reconciliation, duplicate logic, threshold boundaries, missing evidence, exact allocation against exhaustive enumeration, infeasible plans, CSV validation, recovery conservation, joint failure, evidence-only repairs, server input validation and unauthorized mutation rejection.

The benchmark sweeps 200 seeded synthetic input configurations over different demand, stock, deadline, recovery and concentration assumptions. It compares fixed commitments with modeled recovery under identical scenarios, without estimating real-world event probabilities. See [benchmark.json](docs/benchmark.json); rerun with `npm run benchmark`.

## Deployment and limits
The Vercel deployment uses a Git-linked production branch with a static build and backend API function. The demo database holds only fictional records; it is safe for public read-only reference access. Review persistence requires an authorized account and private workspace. No real SAP S/4HANA, Oracle, supplier database, forecast or procurement write is connected. The deployment is a portfolio prototype, not approved production software.
