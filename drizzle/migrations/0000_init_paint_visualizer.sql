create type public.app_role as enum ('admin','user');

create table public.profiles (
  id uuid primary key,
  display_name text,
  email text,
  favourite_colors uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = id or public.has_role(auth.uid(),'admin'));
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own roles read" on public.user_roles for select to authenticated using (auth.uid() = user_id or public.has_role(auth.uid(),'admin'));
create policy "admin manage roles" on public.user_roles for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email);
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.colors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  hex text not null,
  brand text not null default 'House Palette',
  finish text not null default 'matte',
  category text not null default 'Living Room',
  created_at timestamptz not null default now()
);
grant select on public.colors to anon, authenticated;
grant insert, update, delete on public.colors to authenticated;
grant all on public.colors to service_role;
alter table public.colors enable row level security;
create policy "colors public read" on public.colors for select to anon, authenticated using (true);
create policy "colors admin write" on public.colors for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.patterns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  style text not null default 'Geometric',
  kind text not null default 'stripes',
  color_a text not null default '#e8dcc8',
  color_b text not null default '#8a6f4e',
  scale int not null default 40,
  created_at timestamptz not null default now()
);
grant select on public.patterns to anon, authenticated;
grant insert, update, delete on public.patterns to authenticated;
grant all on public.patterns to service_role;
alter table public.patterns enable row level security;
create policy "patterns public read" on public.patterns for select to anon, authenticated using (true);
create policy "patterns admin write" on public.patterns for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null default 'Untitled room',
  original_image text not null,
  result_image text,
  regions jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "own projects" on public.projects for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "admin read projects" on public.projects for select to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.settings (
  key text primary key,
  value text not null
);
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "settings read" on public.settings for select to anon, authenticated using (true);
create policy "settings admin" on public.settings for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

insert into public.settings values ('max_upload_mb','10'),('disclaimer','Final results may vary due to lighting, screen calibration and wall texture.');

insert into public.colors (name, hex, brand, finish, category) values
('Ocean Breeze Blue','#6f9fb8','Coastal Co.','matte','Bedroom'),
('Terracotta Clay','#c06a4a','Earthline','matte','Accent'),
('Sage Leaf','#9caf88','Earthline','eggshell','Living Room'),
('Warm Linen','#e9dfcf','House Palette','matte','Living Room'),
('Midnight Navy','#24344d','Coastal Co.','satin','Accent'),
('Butter Cream','#f1e2a8','House Palette','eggshell','Kitchen'),
('Dusty Rose','#d4a5a0','Bloom','matte','Bedroom'),
('Forest Green','#2f5240','Earthline','satin','Accent'),
('Charcoal Slate','#45484c','Urban','matte','Office'),
('Mustard Seed','#c9a03c','Bloom','matte','Accent'),
('Cloud White','#f5f3ee','House Palette','glossy','Kitchen'),
('Lavender Mist','#b8aed0','Bloom','eggshell','Bedroom');

insert into public.patterns (name, description, style, kind, color_a, color_b, scale) values
('Vertical Stripes','Classic tall stripes that lift ceilings','Geometric','stripes','#ece3d2','#b9a27e',40),
('Diamond Grid','Crisp diagonal lattice','Geometric','diamond','#f3efe6','#5b6b73',50),
('Polka Dots','Playful dots for kids rooms','Playful','dots','#f6e7d8','#d27a5c',36),
('Checkerboard','Bold squares','Geometric','checks','#efe8dc','#3a4a40',48),
('Dual-Tone Horizon','Two-tone wall split at chair-rail height','Dual-tone','dualtone','#e9dfcf','#2f5240',50);