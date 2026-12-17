-- ProcureLens standalone demo project. Synthetic reference data only.
create table public.supplier_master (
 id text primary key, name text not null, region text not null, category text not null,
 approved boolean not null, docs text not null check (docs in ('valid','pending','expired')),
 critical boolean not null
);
create table public.demo_transactions (
 id text primary key, invoice text not null, po text not null, date date not null,
 supplier text not null references public.supplier_master(id), category text not null,
 department text not null, item text not null, quantity integer not null check(quantity>0),
 unit_price bigint not null check(unit_price>0), contract_price bigint not null check(contract_price>0),
 delay integer not null check(delay>=0), rejected integer not null check(rejected between 0 and quantity),
 has_po boolean not null
);
create index demo_transactions_supplier_date_idx on public.demo_transactions(supplier,date);
create table public.sourcing_items (
 id text primary key, name text not null, category text not null, demand integer not null check(demand>=0),
 stock integer not null check(stock>=0), primary_supplier text not null references public.supplier_master(id)
);
create table public.sourcing_offers (
 item_id text not null references public.sourcing_items(id), supplier text not null references public.supplier_master(id),
 price bigint not null check(price>0), capacity integer not null check(capacity>=0), lead integer not null check(lead>=0),
 primary key(item_id,supplier)
);
create index sourcing_offers_supplier_idx on public.sourcing_offers(supplier);
create table public.private_workspaces (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 ledger jsonb not null check(jsonb_typeof(ledger)='array' and jsonb_array_length(ledger) between 1 and 10000),
 source text not null check(source in ('demo','import')),
 updated_at timestamptz not null default now()
);
create table public.review_events (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 dataset_hash text not null check(length(dataset_hash)=64), finding_id text not null check(length(finding_id) between 1 and 256),
 status text not null check(status in ('Open','Reviewed')), created_at timestamptz not null default now()
);
create index review_events_owner_dataset_idx on public.review_events(owner_id,dataset_hash,created_at desc);
alter table public.supplier_master enable row level security;
alter table public.demo_transactions enable row level security;
alter table public.sourcing_items enable row level security;
alter table public.sourcing_offers enable row level security;
alter table public.private_workspaces enable row level security;
alter table public.review_events enable row level security;
grant select on public.supplier_master,public.demo_transactions,public.sourcing_items,public.sourcing_offers to anon,authenticated;
create policy demo_read_supplier on public.supplier_master for select to anon,authenticated using (true);
create policy demo_read_ledger on public.demo_transactions for select to anon,authenticated using (true);
create policy demo_read_items on public.sourcing_items for select to anon,authenticated using (true);
create policy demo_read_offers on public.sourcing_offers for select to anon,authenticated using (true);
grant select,insert,update on public.private_workspaces to authenticated;
create policy own_workspace_select on public.private_workspaces for select to authenticated using ((select auth.uid())=owner_id);
create policy own_workspace_insert on public.private_workspaces for insert to authenticated with check ((select auth.uid())=owner_id);
create policy own_workspace_update on public.private_workspaces for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
grant select,insert on public.review_events to authenticated;
create policy own_events_select on public.review_events for select to authenticated using ((select auth.uid())=owner_id);
create policy own_events_insert on public.review_events for insert to authenticated with check ((select auth.uid())=owner_id);
-- No update/delete privileges for review events. App users cannot modify another owner's workspace.
revoke all on public.private_workspaces,public.review_events from anon;
revoke insert,update,delete on public.supplier_master,public.demo_transactions,public.sourcing_items,public.sourcing_offers from anon,authenticated;
revoke update,delete on public.review_events from authenticated;
