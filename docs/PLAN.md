# ProcureLens — Enterprise implementation plan

## Positioning for Fujitsu
Fujitsu's publicly described Supply Chain Risk Visualization service already addresses geographic and multi-tier disruption visibility. A duplicate risk map would not demonstrate differentiation. ProcureLens targets the **decision layer**: transactional spend integrity, evidence-linked risk prioritisation and constrained sourcing simulations.

Public reference: [Fujitsu Supply Chain Risk Visualization](https://global.fujitsu/en-global/customer-stories/cs-fujitsu-limited-20250423). Fujitsu's [Sustainable Procurement Policy](https://www.fujitsu.com/global/documents/about/csr/procurement/EN_202506_Fujitsu_group_Sustainable_Procurement%20Policy.pdf) and [Europe Procurement Master Policy](https://www.fujitsu.com/emeia/imagesgig5/Europe%20Procurement%20Master%20Policy%20External.pdf) motivate transparent approval, ethical procurement and evidence coverage. These public documents are not a claim of internal Fujitsu requirements, partnership, access or endorsement.

## Product vision and users
- Procurement analyst: reconcile spend and investigate exceptions.
- Category manager: monitor concentration and compare sourcing scenarios.
- Compliance reviewer: inspect approval, questionnaire/certificate status and evidence expiry.
- Finance controller: distinguish recorded spend, candidate discrepancies, approved actions and realised outcomes.

## Core design
Keep ERP as system of record. Integrate read-only data adapters through approved authentication. Canonical entities: supplier, supplier qualification, contract line, PO line, goods receipt, invoice line, item, location, inventory, sourcing offer, risk observation, finding, scenario, recommendation, approval, evidence event. Explicit currency, unit of measure, timestamps and source IDs. Use deterministic join rules and confidence-tagged evidence before adding probabilistic entity resolution.

### Workflow
1. Ingest and validate raw records; retain source references, quarantine invalid input.
2. Calculate spend and exception signals; show gross and duplicate-adjusted views.
3. Score supplier exposure separately from data sufficiency. Preserve individual metrics.
4. Simulate alternative sourcing under disruption and procurement policy.
5. Route a recommendation to an authorised reviewer; require human approval and ERP checks.
6. Verify outcomes against reconciled receipts and invoices, not speculative savings.

## Staged engineering roadmap
| Stage | Deliverable | Acceptance condition |
| --- | --- | --- |
| 0.1 | Static working prototype | Reproducible data, tested calculations, CSV import, risk and what-if UI |
| 0.2 | Backend and persistence | PostgreSQL schema, typed API, idempotent import, audit trail, export |
| 0.3 | ERP sandbox | Approved SAP S/4HANA or Oracle API access, pagination, authentication, retries, mapping reconciliation, read-only |
| 0.4 | Intelligent classification | Labelled category samples, holdout evaluation, low-confidence human queue |
| 0.5 | Risk and optimisation | Time split, calibrated risk model if sufficient data, graph dependency and scenario uncertainty, mixed-integer optimisation where appropriate |
| 0.6 | Governed copilot | Allowlisted query tools, access checks, linked sources, abstention on missing evidence, no direct write access |
| 1.0 | Pilot | Role segregation, tenant isolation, security assessment, client-approved testing and monitoring |

## Evaluation, not market claims
- Reconciliation: exact known total, duplicate-adjusted total, per-category sums; test no double-counting.
- Candidate exceptions: labelled seeded anomalies; report precision/recall by exception type including important ambiguous negatives; do not call rule-generated labels independent ground truth.
- Risk: factor bounds, monotonicity, missing-data behaviour; only report predictive metrics after validation against held-out real outcomes.
- Optimisation: compare against single-source and cheapest-only policy baselines under identical constraints. Test feasibility, unmet demand, cost, largest supplier share and violation count; for small instances compare exhaustive optimum.
- UX: time needed for a reviewer to find source evidence and correct an exception; collect representative participants, not invented savings.
- Integration: duplicate import idempotency, malformed data quarantine, retries, authentication, authorization checks, observability.

## Trust and governance requirements
No automatic supplier blacklisting, payments or ERP writes. Show data freshness, source and missing fields. Separate policies from observed signals and predictions. Limit sensitive supplier information to authorised roles. Treat supplier documents and external text as untrusted; no prompt injection instructions may change actions. Invite human review for findings and require explicit approval for changes. Maintain append-only audit events in a future production implementation. ESG support initially tracks evidence status, not fabricated carbon estimates or unverified legal compliance.
