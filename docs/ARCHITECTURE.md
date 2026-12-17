# Architecture and API

## System
```mermaid
flowchart LR
  A[Analyst browser] -->|JSON over HTTPS| B[Vercel API procurement]
  B --> C[Input validation and session]
  C --> D[Spend integrity]
  C --> E[Supplier risk scores]
  C --> F[Recovery and evidence-set engine]
  C -->|Read-only fictional reference| G[(Supabase PostgreSQL)]
  C -->|Authenticated user token| H[Supabase Auth]
  H -->|RLS ownership| G
  D --> I[Evidence-linked output]
  E --> I
  F --> I
  I --> A
```

## Relational schema
```mermaid
erDiagram
  SUPPLIER_MASTER ||--o{ DEMO_TRANSACTIONS : supplies
  SUPPLIER_MASTER ||--o{ SOURCING_OFFERS : qualifies
  SOURCING_ITEMS ||--o{ SOURCING_OFFERS : has
  AUTH_USERS ||--o| PRIVATE_WORKSPACES : owns
  AUTH_USERS ||--o{ REVIEW_EVENTS : records
  PRIVATE_WORKSPACES ||--o{ REVIEW_EVENTS : "linked by dataset digest"
```

The reference dataset is 580 reproducible fictional transactions, 13 supplier records, four items, 12 supplier offers. The database enforces foreign keys, positive quantities and prices, supplier documentation values, and permission isolation. Public read-only access is intentionally limited to synthetic reference tables. Private workspaces and review events require authentication and matching `auth.uid()`. Review events grant INSERT and SELECT only to authenticated owners; no update/delete privileges.

## API contract
All operations use JSON POST `/api/procurement` with `action`. GET returns the bootstrap data. The client never makes authoritative spend, risk, or allocation decisions.

| Action | Input | Output / authorization |
|---|---|---|
| health | none | service/version/database configuration |
| bootstrap | none | reference, server analytics, default scenarios; private workspace if authenticated |
| demo | none | fictional transactions and recomputed report |
| import | csv | schema-validated ledger and report; no persistence |
| scenario | item, demand, stock, deadline, maxShare, outage, strictDocs | exact allocation, costs, unmet units, independent exclusion reasons |
| certificate | item, demand, stock, deadline, recoveryDays, maxShare, correlated, strictDocs | retained/recovery scenario gaps, evidence counterfactuals |
| login/signup | email, password | Supabase Auth; HttpOnly SameSite cookie for access token |
| logout | none | revoke/clear cookie |
| save | rows, source | authenticated private workspace, validated rows |
| review | rows, finding, status | validates source transaction and saved dataset digest, append review event for owner |

Security: no privileged service-role key; user-token scoped requests; no-store responses; POST cross-origin rejection; 2.5 MB request bound; CSV length 1.5 MB, max 3,000 rows; no real supplier credentials, no ERP writes. Account tokens expire and users must sign in again. Email delivery setup and organisation-level tenancy/roles are future production controls.

## Decision mathematics
Given demand D, inventory S, net required R=max(0,D-S), offer cost p_i and capacity U_i. Eligible source capacity is min(U_i,floor(alpha*R)) where alpha is the sourcing share cap. The baseline takes cheapest eligible units, up to R. Greedy is exact for separable linear costs with independent integer upper bounds, maximizing fulfillment before minimizing cost.

For scenario s with failed sources F_s, keep every unaffected baseline order. The fixed shortfall is R minus retained units. Recovery is constrained to surviving eligible capacity minus retained commitments, with lead time <= recovery window and final concentration cap. The same min-cost greedy solver replaces as many missing units as possible.

The evidence-unlock search enumerates subsets of approved suppliers whose documentation is pending or expired. For each subset, recompute the **initial plan and the recovery scenarios** under hypothetical verified evidence before committing. Report the smallest fully covering subset, or the best improvement if none covers all disruptions. An unapproved supplier can never become eligible merely by document verification. Evidence is not actually updated.

The model does not assume verified backup reservations, probability of disruptions, cancellation/refund terms, correlated lead-time uncertainties or multi-SKU capacity sharing.
