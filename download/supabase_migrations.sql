-- Meu Desfralde: pode ser rodado mais de uma vez; não apaga dados.
begin;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade);
alter table public.profiles
  add column if not exists full_name text not null default '',
  add column if not exists email text,
  add column if not exists role text not null default 'parent',
  add column if not exists created_at timestamptz not null default now();
create table if not exists public.children (id uuid primary key default gen_random_uuid());
alter table public.children
  add column if not exists name text not null default '',
  add column if not exists start_date date not null default current_date,
  add column if not exists planned_days int not null default 5,
  add column if not exists therapist_id uuid references public.profiles(id) on delete set null,
  add column if not exists parent_user_id uuid references public.profiles(id) on delete set null,
  add column if not exists notes text,
  add column if not exists created_at timestamptz not null default now();
create table if not exists public.diaper_records (id uuid primary key default gen_random_uuid());
alter table public.diaper_records
  add column if not exists child_id uuid references public.children(id) on delete cascade,
  add column if not exists recorded_by uuid,
  add column if not exists recorded_by_role text,
  add column if not exists day_number int not null default 1,
  add column if not exists recorded_date date not null default current_date,
  add column if not exists recorded_time time not null default localtime,
  add column if not exists legend text,
  add column if not exists location text,
  add column if not exists created_at timestamptz not null default now();
alter table public.diaper_records drop constraint if exists diaper_records_recorded_by_fkey;
alter table public.diaper_records add constraint diaper_records_recorded_by_fkey
  foreign key (recorded_by) references public.profiles(id) on delete set null not valid;

update public.profiles p set email = u.email from auth.users u where u.id = p.id;

-- novo usuário sempre nasce como responsável; o servidor ajusta o papel
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email, 'parent')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_user_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;
create or replace function public.can_access_child(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_user_role() = 'super_admin' or exists (
    select 1 from public.children c where c.id = cid
    and auth.uid() in (c.therapist_id, c.parent_user_id)) $$;

grant usage on schema public to authenticated, service_role;
grant all on public.profiles, public.children, public.diaper_records to service_role;
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.children, public.diaper_records to authenticated;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','children','diaper_records') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.diaper_records enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid() or public.current_user_role() = 'super_admin'
  or (public.current_user_role() = 'therapist' and role = 'parent'));
create policy children_read on public.children for select to authenticated using (
  public.current_user_role() = 'super_admin' or auth.uid() in (therapist_id, parent_user_id));
create policy children_write on public.children for all to authenticated
  using (public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'therapist' and therapist_id = auth.uid()))
  with check (public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'therapist' and therapist_id = auth.uid()));
create policy records_read on public.diaper_records for select to authenticated
  using (public.can_access_child(child_id));
create policy records_insert on public.diaper_records for insert to authenticated
  with check (public.can_access_child(child_id) and recorded_by = auth.uid());
create policy records_delete on public.diaper_records for delete to authenticated
  using (public.can_access_child(child_id)
    and (recorded_by = auth.uid() or public.current_user_role() <> 'parent'));
commit;
