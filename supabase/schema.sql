create extension if not exists "pgcrypto";

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'user' check (role in ('owner', 'user')),
  created_at timestamptz not null default now()
);

create table public.qa_modules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.qa_categories (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.qa_modules(id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.table_columns (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.qa_categories(id) on delete cascade,
  name text not null,
  key text not null,
  type text not null default 'text' check (type in ('text', 'status', 'priority', 'date', 'owner')),
  position integer not null default 0,
  required boolean not null default false,
  unique (category_id, key)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.qa_categories(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  body text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.qa_modules enable row level security;
alter table public.qa_categories enable row level security;
alter table public.table_columns enable row level security;
alter table public.tasks enable row level security;
alter table public.comments enable row level security;
alter table public.activity_log enable row level security;

create or replace function public.is_owner()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'owner'
  );
$$;

create policy "authenticated users can read profiles" on public.profiles for select to authenticated using (true);
create policy "owners manage profiles" on public.profiles for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "users can update own profile name" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "authenticated full access modules" on public.qa_modules for all to authenticated using (true) with check (true);
create policy "authenticated full access categories" on public.qa_categories for all to authenticated using (true) with check (true);
create policy "authenticated full access columns" on public.table_columns for all to authenticated using (true) with check (true);
create policy "authenticated full access tasks" on public.tasks for all to authenticated using (true) with check (true);
create policy "authenticated full access comments" on public.comments for all to authenticated using (true) with check (true);
create policy "authenticated can view activity" on public.activity_log for select to authenticated using (true);
create policy "authenticated can add activity" on public.activity_log for insert to authenticated with check (true);

revoke update (email, role, created_at) on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

create trigger set_tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.log_table_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  entity uuid;
  label text;
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op = 'DELETE' then
    entity := old.id;
    old_row := to_jsonb(old);
    new_row := null;
  elsif tg_op = 'INSERT' then
    entity := new.id;
    old_row := null;
    new_row := to_jsonb(new);
  else
    entity := new.id;
    old_row := to_jsonb(old);
    new_row := to_jsonb(new);
  end if;

  label := tg_table_name || ' ' || lower(tg_op);

  insert into public.activity_log (actor_id, action, entity_type, entity_id, summary, metadata)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    entity,
    label,
    jsonb_build_object('old', old_row, 'new', new_row)
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger log_modules_change after insert or update or delete on public.qa_modules
for each row execute function public.log_table_change();
create trigger log_categories_change after insert or update or delete on public.qa_categories
for each row execute function public.log_table_change();
create trigger log_columns_change after insert or update or delete on public.table_columns
for each row execute function public.log_table_change();
create trigger log_tasks_change after insert or update or delete on public.tasks
for each row execute function public.log_table_change();
create trigger log_comments_change after insert or update or delete on public.comments
for each row execute function public.log_table_change();

-- After creating the first Supabase Auth user, run this once with that user's email:
-- update public.profiles set role = 'owner' where email = 'owner@example.com';
