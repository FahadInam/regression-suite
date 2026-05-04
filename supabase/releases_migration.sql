create table if not exists public.releases (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  copied_from_release_id uuid references public.releases(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.releases enable row level security;

drop policy if exists "authenticated full access releases" on public.releases;
create policy "authenticated full access releases"
on public.releases for all to authenticated using (true) with check (true);

alter table public.qa_modules add column if not exists release_id uuid references public.releases(id) on delete cascade;
alter table public.qa_modules add column if not exists source_id uuid references public.qa_modules(id) on delete set null;
alter table public.qa_modules add column if not exists is_readonly boolean not null default false;

alter table public.qa_categories add column if not exists source_id uuid references public.qa_categories(id) on delete set null;
alter table public.qa_categories add column if not exists is_readonly boolean not null default false;

alter table public.table_columns add column if not exists source_id uuid references public.table_columns(id) on delete set null;
alter table public.table_columns add column if not exists is_readonly boolean not null default false;

alter table public.tasks add column if not exists source_id uuid references public.tasks(id) on delete set null;
alter table public.tasks add column if not exists is_readonly boolean not null default false;

alter table public.comments add column if not exists source_id uuid references public.comments(id) on delete set null;
alter table public.comments add column if not exists is_readonly boolean not null default false;

insert into public.releases (name, description)
select 'Current', 'Default release created during migration'
where not exists (select 1 from public.releases);

update public.qa_modules
set release_id = (select id from public.releases order by created_at asc limit 1)
where release_id is null;

alter table public.qa_modules alter column release_id set not null;

drop trigger if exists log_releases_change on public.releases;
create trigger log_releases_change
after insert or update or delete on public.releases
for each row execute function public.log_table_change();
