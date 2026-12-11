-- 1. Create Employee Profiles Table
create table if not exists public.employee_profiles (
  id text primary key,
  photo_url text,
  company_logo_url text,
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Ensure company_logo_url column exists if table was created previously
alter table public.employee_profiles add column if not exists company_logo_url text;

-- Enable Row Level Security (RLS)
alter table public.employee_profiles enable row level security;

-- Allow public read access to employee profiles
drop policy if exists "Allow public read access to employee profiles" on public.employee_profiles;
create policy "Allow public read access to employee profiles"
  on public.employee_profiles for select
  using (true);

-- Allow public insert access to create employee profiles
drop policy if exists "Allow public insert access to employee profiles" on public.employee_profiles;
create policy "Allow public insert access to employee profiles"
  on public.employee_profiles for insert
  with check (true);

-- Allow public update access to update employee profiles live
drop policy if exists "Allow public update access to employee profiles" on public.employee_profiles;
create policy "Allow public update access to employee profiles"
  on public.employee_profiles for update
  using (true);

-- Allow public delete access to remove employee profiles
drop policy if exists "Allow public delete access to employee profiles" on public.employee_profiles;
create policy "Allow public delete access to employee profiles"
  on public.employee_profiles for delete
  using (true);

-- 2. Setup Storage Bucket for Employee Photos
insert into storage.buckets (id, name, public)
values ('employee-photos', 'employee-photos', true)
on conflict (id) do nothing;

-- Storage Bucket Policies for Public Access
drop policy if exists "Allow public read access to employee photos" on storage.objects;
create policy "Allow public read access to employee photos"
  on storage.objects for select
  using (bucket_id = 'employee-photos');

drop policy if exists "Allow public upload access to employee photos" on storage.objects;
create policy "Allow public upload access to employee photos"
  on storage.objects for insert
  with check (bucket_id = 'employee-photos');

-- 3. Create Office Locations Table (Headquarters & Branches)
create table if not exists public.office_locations (
  id text primary key,
  data jsonb not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.office_locations enable row level security;

drop policy if exists "Allow public read access to office locations" on public.office_locations;
create policy "Allow public read access to office locations"
  on public.office_locations for select
  using (true);

drop policy if exists "Allow public insert access to office locations" on public.office_locations;
create policy "Allow public insert access to office locations"
  on public.office_locations for insert
  with check (true);

drop policy if exists "Allow public update access to office locations" on public.office_locations;
create policy "Allow public update access to office locations"
  on public.office_locations for update
  using (true);

drop policy if exists "Allow public delete access to office locations" on public.office_locations;
create policy "Allow public delete access to office locations"
  on public.office_locations for delete
  using (true);
