-- Secret Santa: initial schema
--
-- Security model
--   * All data lives in the private `santa` schema, which the public API cannot reach.
--   * The website only calls the functions in `public` below. Each one takes a
--     person's secret token and returns or changes only what that person may see.
--   * Organizer functions (admin_*) never return who is buying for whom.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists santa;
revoke all on schema santa from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table santa.settings (
  id            int primary key default 1 check (id = 1),
  title         text not null default 'Secret Santa' check (char_length(title) between 1 and 60),
  budget_cents  int  not null default 5000 check (budget_cents between 0 and 1000000),
  year          int  not null default extract(year from now())::int,
  exchange_date date not null default make_date(extract(year from now())::int, 12, 24),
  drawn_at      timestamptz
);
insert into santa.settings default values;

create table santa.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table santa.participants (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 60),
  household_id uuid references santa.households (id) on delete set null,
  token        text not null unique,
  is_organizer boolean not null default false,
  active       boolean not null default true,
  last_seen_at timestamptz,
  created_at   timestamptz not null default now()
);
create unique index participants_one_organizer on santa.participants (is_organizer) where is_organizer;
create index participants_household_idx on santa.participants (household_id);

-- A pair who must not draw each other (in either direction). Stored with a_id < b_id.
create table santa.exclusions (
  a_id uuid not null references santa.participants (id) on delete cascade,
  b_id uuid not null references santa.participants (id) on delete cascade,
  primary key (a_id, b_id),
  check (a_id < b_id)
);
create index exclusions_b_idx on santa.exclusions (b_id);

-- Who buys for whom, per year. Past years are kept so repeats can be avoided.
create table santa.assignments (
  year             int  not null,
  giver_id         uuid not null references santa.participants (id) on delete cascade,
  receiver_id      uuid not null references santa.participants (id) on delete cascade,
  done_shopping_at timestamptz,
  created_at       timestamptz not null default now(),
  primary key (year, giver_id),
  unique (year, receiver_id),
  check (giver_id <> receiver_id)
);
create index assignments_giver_idx on santa.assignments (giver_id);
create index assignments_receiver_idx on santa.assignments (receiver_id);

create table santa.wishlist_items (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid not null references santa.participants (id) on delete cascade,
  year           int  not null,
  text           text not null check (char_length(text) between 1 and 200),
  url            text check (url is null or (char_length(url) <= 500 and url ~* '^https?://')),
  created_at     timestamptz not null default now()
);
create index wishlist_items_owner_idx on santa.wishlist_items (participant_id, year);

-- Anonymous chat between a Santa and their giftee.
create table santa.messages (
  id         uuid primary key default gen_random_uuid(),
  year       int  not null,
  santa_id   uuid not null references santa.participants (id) on delete cascade,
  giftee_id  uuid not null references santa.participants (id) on delete cascade,
  from_santa boolean not null,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index messages_santa_idx on santa.messages (year, santa_id);
create index messages_giftee_idx on santa.messages (year, giftee_id);

-- Belt and braces: RLS on with no policies means no direct access even if the
-- schema were ever exposed.
alter table santa.settings       enable row level security;
alter table santa.households     enable row level security;
alter table santa.participants   enable row level security;
alter table santa.exclusions     enable row level security;
alter table santa.assignments    enable row level security;
alter table santa.wishlist_items enable row level security;
alter table santa.messages       enable row level security;

revoke all on all tables in schema santa from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable from the website)
-- ---------------------------------------------------------------------------

create function santa.new_token() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_')
$$;

create function santa.participant_for(p_token text) returns santa.participants
language plpgsql stable security definer set search_path = '' as $$
declare r santa.participants;
begin
  select * into r from santa.participants where token = p_token and active;
  if not found then
    raise exception 'This link isn''t recognized. Ask the organizer for a new one.';
  end if;
  return r;
end $$;

create function santa.organizer_for(p_token text) returns santa.participants
language plpgsql stable security definer set search_path = '' as $$
declare r santa.participants;
begin
  select * into r from santa.participants where token = p_token and active and is_organizer;
  if not found then
    raise exception 'Only the organizer can do that.';
  end if;
  return r;
end $$;

-- Remove the current year's draw (and its messages).
create function santa.clear_draw() returns void
language plpgsql security definer set search_path = '' as $$
declare v_year int;
begin
  select year into v_year from santa.settings where id = 1;
  delete from santa.messages where year = v_year;
  delete from santa.assignments where year = v_year;
  update santa.settings set drawn_at = null where id = 1;
end $$;

-- Try to draw names as one big gift circle (A -> B -> C -> ... -> A), which also
-- rules out two people simply swapping gifts. Returns true and saves the result
-- on success.
create function santa.try_draw(p_year int, p_avoid_last_year boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_ids       uuid[];
  v_n         int;
  v_forbidden jsonb;
  v_perm      uuid[];
  v_ok        boolean;
begin
  select array_agg(id) into v_ids from santa.participants where active;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n < 3 then
    raise exception 'Add at least 3 people before drawing names.';
  end if;

  -- Every giver>receiver pair that breaks a rule.
  select coalesce(jsonb_object_agg(k, true), '{}'::jsonb) into v_forbidden
  from (
    select g.id::text || '>' || r.id::text as k
    from santa.participants g
    join santa.participants r on r.id <> g.id and r.active
    where g.active
      and (
        (g.household_id is not null and g.household_id = r.household_id)
        or exists (
          select 1 from santa.exclusions e
          where e.a_id = least(g.id, r.id) and e.b_id = greatest(g.id, r.id))
        or (p_avoid_last_year and exists (
          select 1 from santa.assignments a
          where a.year = p_year - 1 and a.giver_id = g.id and a.receiver_id = r.id))
      )
  ) f;

  for attempt in 1..20000 loop
    select array_agg(x order by random()) into v_perm from unnest(v_ids) as x;
    v_ok := true;
    for i in 1..v_n loop
      if v_forbidden ? (v_perm[i]::text || '>' || v_perm[(i % v_n) + 1]::text) then
        v_ok := false;
        exit;
      end if;
    end loop;

    if v_ok then
      delete from santa.messages where year = p_year;
      delete from santa.assignments where year = p_year;
      insert into santa.assignments (year, giver_id, receiver_id)
      select p_year, v_perm[i], v_perm[(i % v_n) + 1] from generate_series(1, v_n) as i;
      return true;
    end if;
  end loop;

  return false;
end $$;

revoke all on all functions in schema santa from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public API: first-time setup
-- ---------------------------------------------------------------------------

-- Works only once: creates the organizer and returns their secret token.
create function public.setup_organizer(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := santa.new_token();
begin
  if exists (select 1 from santa.participants where is_organizer) then
    raise exception 'This Secret Santa already has an organizer.';
  end if;
  insert into santa.participants (name, token, is_organizer)
  values (trim(p_name), v_token, true);
  return v_token;
end $$;

-- ---------------------------------------------------------------------------
-- Public API: everyone (identified by their secret token)
-- ---------------------------------------------------------------------------

create function public.get_me(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me       santa.participants := santa.participant_for(p_token);
  v_settings santa.settings;
  v_mine     santa.assignments;   -- me as Santa
  v_giftee   santa.participants;
  v_santa_id uuid;                -- my Santa (never returned)
begin
  update santa.participants set last_seen_at = now() where id = v_me.id;
  select * into v_settings from santa.settings where id = 1;

  select * into v_mine from santa.assignments
  where year = v_settings.year and giver_id = v_me.id;
  if found then
    select * into v_giftee from santa.participants where id = v_mine.receiver_id;
  end if;

  select giver_id into v_santa_id from santa.assignments
  where year = v_settings.year and receiver_id = v_me.id;

  return jsonb_build_object(
    'me', jsonb_build_object(
      'name', v_me.name,
      'isOrganizer', v_me.is_organizer),
    'settings', jsonb_build_object(
      'title', v_settings.title,
      'budgetCents', v_settings.budget_cents,
      'year', v_settings.year,
      'exchangeDate', v_settings.exchange_date,
      'drawn', v_settings.drawn_at is not null),
    'myWishlist', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'text', w.text, 'url', w.url) order by w.created_at)
      from santa.wishlist_items w
      where w.participant_id = v_me.id and w.year = v_settings.year), '[]'::jsonb),
    'giftee', case when v_giftee.id is null then null else jsonb_build_object(
      'name', v_giftee.name,
      'wishlist', coalesce((
        select jsonb_agg(jsonb_build_object('text', w.text, 'url', w.url) order by w.created_at)
        from santa.wishlist_items w
        where w.participant_id = v_giftee.id and w.year = v_settings.year), '[]'::jsonb)) end,
    'doneShopping', v_mine.done_shopping_at is not null,
    'chatWithGiftee', coalesce((
      select jsonb_agg(jsonb_build_object('fromMe', m.from_santa, 'body', m.body, 'at', m.created_at) order by m.created_at)
      from santa.messages m
      where m.year = v_settings.year and m.santa_id = v_me.id and m.giftee_id = v_giftee.id), '[]'::jsonb),
    'chatWithSanta', coalesce((
      select jsonb_agg(jsonb_build_object('fromMe', not m.from_santa, 'body', m.body, 'at', m.created_at) order by m.created_at)
      from santa.messages m
      where m.year = v_settings.year and m.santa_id = v_santa_id and m.giftee_id = v_me.id), '[]'::jsonb)
  );
end $$;

create function public.add_wish_item(p_token text, p_text text, p_url text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me   santa.participants := santa.participant_for(p_token);
  v_year int;
  v_url  text := nullif(trim(p_url), '');
  v_id   uuid;
begin
  select year into v_year from santa.settings where id = 1;
  if v_url is not null and v_url !~* '^https?://' then
    raise exception 'Links need to start with http:// or https://';
  end if;
  if (select count(*) from santa.wishlist_items where participant_id = v_me.id and year = v_year) >= 30 then
    raise exception 'Your wish list is full (30 items).';
  end if;
  insert into santa.wishlist_items (participant_id, year, text, url)
  values (v_me.id, v_year, trim(p_text), v_url)
  returning id into v_id;
  return v_id;
end $$;

create function public.delete_wish_item(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me santa.participants := santa.participant_for(p_token);
begin
  delete from santa.wishlist_items where id = p_id and participant_id = v_me.id;
end $$;

create function public.set_done_shopping(p_token text, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me santa.participants := santa.participant_for(p_token);
begin
  update santa.assignments
  set done_shopping_at = case when p_done then coalesce(done_shopping_at, now()) else null end
  where giver_id = v_me.id and year = (select year from santa.settings where id = 1);
  if not found then
    raise exception 'Names haven''t been drawn yet.';
  end if;
end $$;

-- p_to is 'giftee' (I'm writing as their Santa) or 'santa' (I'm writing to my Santa).
create function public.send_message(p_token text, p_to text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me   santa.participants := santa.participant_for(p_token);
  v_year int;
  v_a    santa.assignments;
begin
  select year into v_year from santa.settings where id = 1;

  if p_to = 'giftee' then
    select * into v_a from santa.assignments where year = v_year and giver_id = v_me.id;
  elsif p_to = 'santa' then
    select * into v_a from santa.assignments where year = v_year and receiver_id = v_me.id;
  else
    raise exception 'Unknown recipient.';
  end if;
  if not found then
    raise exception 'Names haven''t been drawn yet.';
  end if;

  if (select count(*) from santa.messages
      where year = v_year and santa_id = v_a.giver_id and giftee_id = v_a.receiver_id) >= 200 then
    raise exception 'This conversation has reached its message limit.';
  end if;

  insert into santa.messages (year, santa_id, giftee_id, from_santa, body)
  values (v_year, v_a.giver_id, v_a.receiver_id, p_to = 'giftee', trim(p_body));
end $$;

-- ---------------------------------------------------------------------------
-- Public API: organizer only. None of these reveal who has whom.
-- ---------------------------------------------------------------------------

create function public.admin_get_overview(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_settings santa.settings;
begin
  perform santa.organizer_for(p_token);
  select * into v_settings from santa.settings where id = 1;

  return jsonb_build_object(
    'settings', jsonb_build_object(
      'title', v_settings.title,
      'budgetCents', v_settings.budget_cents,
      'year', v_settings.year,
      'exchangeDate', v_settings.exchange_date,
      'drawnAt', v_settings.drawn_at),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'householdId', p.household_id,
        'token', p.token,
        'isOrganizer', p.is_organizer,
        'lastSeenAt', p.last_seen_at,
        'openedSinceDraw', coalesce(v_settings.drawn_at is not null and p.last_seen_at >= v_settings.drawn_at, false),
        'wishlistCount', (select count(*) from santa.wishlist_items w
                          where w.participant_id = p.id and w.year = v_settings.year),
        'inDraw', a.giver_id is not null,
        'doneShopping', a.done_shopping_at is not null
      ) order by p.created_at)
      from santa.participants p
      left join santa.assignments a on a.giver_id = p.id and a.year = v_settings.year
      where p.active), '[]'::jsonb),
    'households', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name) order by h.name)
      from santa.households h), '[]'::jsonb),
    'exclusions', coalesce((
      select jsonb_agg(jsonb_build_object('aId', e.a_id, 'bId', e.b_id))
      from santa.exclusions e
      join santa.participants pa on pa.id = e.a_id and pa.active
      join santa.participants pb on pb.id = e.b_id and pb.active), '[]'::jsonb),
    'pastYears', coalesce((
      select jsonb_agg(distinct a.year order by a.year)
      from santa.assignments a where a.year < v_settings.year), '[]'::jsonb)
  );
end $$;

create function public.admin_update_settings(
  p_token text, p_title text, p_budget_cents int, p_exchange_date date
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  update santa.settings
  set title = trim(p_title), budget_cents = p_budget_cents, exchange_date = p_exchange_date
  where id = 1;
end $$;

create function public.admin_add_household(p_token text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform santa.organizer_for(p_token);
  if (select count(*) from santa.households) >= 30 then
    raise exception 'That''s a lot of households! The limit is 30.';
  end if;
  insert into santa.households (name) values (trim(p_name)) returning id into v_id;
  return v_id;
end $$;

create function public.admin_rename_household(p_token text, p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  update santa.households set name = trim(p_name) where id = p_id;
end $$;

create function public.admin_delete_household(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  delete from santa.households where id = p_id;
end $$;

create function public.admin_add_participant(p_token text, p_name text, p_household_id uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform santa.organizer_for(p_token);
  if (select count(*) from santa.participants where active) >= 50 then
    raise exception 'The limit is 50 people.';
  end if;
  insert into santa.participants (name, household_id, token)
  values (trim(p_name), p_household_id, santa.new_token())
  returning id into v_id;
  return v_id;
end $$;

create function public.admin_update_participant(p_token text, p_id uuid, p_name text, p_household_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  update santa.participants
  set name = trim(p_name), household_id = p_household_id
  where id = p_id and active;
end $$;

-- Removes someone. If names were already drawn, the draw is cleared (returns true)
-- because it no longer works without them.
create function public.admin_remove_participant(p_token text, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_in_draw boolean;
begin
  perform santa.organizer_for(p_token);
  if exists (select 1 from santa.participants where id = p_id and is_organizer) then
    raise exception 'The organizer can''t be removed.';
  end if;

  select exists (
    select 1 from santa.assignments a
    where a.year = (select year from santa.settings where id = 1)
      and (a.giver_id = p_id or a.receiver_id = p_id)
  ) into v_in_draw;

  update santa.participants set active = false, token = santa.new_token() where id = p_id;
  delete from santa.exclusions where a_id = p_id or b_id = p_id;

  if v_in_draw then
    perform santa.clear_draw();
  end if;
  return v_in_draw;
end $$;

-- Gives someone a fresh link; their old link stops working.
create function public.admin_new_link(p_token text, p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := santa.new_token();
begin
  perform santa.organizer_for(p_token);
  update santa.participants set token = v_token where id = p_id and active;
  if not found then
    raise exception 'Person not found.';
  end if;
  return v_token;
end $$;

create function public.admin_set_exclusion(p_token text, p_a uuid, p_b uuid, p_excluded boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  if p_a = p_b then
    raise exception 'Pick two different people.';
  end if;
  if p_excluded then
    insert into santa.exclusions (a_id, b_id)
    values (least(p_a, p_b), greatest(p_a, p_b))
    on conflict do nothing;
  else
    delete from santa.exclusions where a_id = least(p_a, p_b) and b_id = greatest(p_a, p_b);
  end if;
end $$;

-- Draws (or redraws) names for the current year. Tries first to avoid giving
-- anyone the same person as last year; if that's impossible, allows repeats.
create function public.admin_draw(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_year           int;
  v_has_last_year  boolean;
  v_repeats_needed boolean := false;
begin
  perform santa.organizer_for(p_token);
  select year into v_year from santa.settings where id = 1 for update;
  select exists (select 1 from santa.assignments where year = v_year - 1) into v_has_last_year;

  if not santa.try_draw(v_year, true) then
    if not v_has_last_year or not santa.try_draw(v_year, false) then
      raise exception 'Couldn''t find a draw that follows every rule. Try removing an exclusion or splitting up a household.';
    end if;
    v_repeats_needed := true;
  end if;

  update santa.settings set drawn_at = now() where id = 1;
  return jsonb_build_object('ok', true, 'repeatsFromLastYear', v_repeats_needed);
end $$;

create function public.admin_clear_draw(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  perform santa.clear_draw();
end $$;

-- Moves on to next year's Secret Santa. This year's pairs are kept so next
-- year's draw can avoid them.
create function public.admin_start_new_year(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform santa.organizer_for(p_token);
  update santa.settings
  set year = year + 1,
      exchange_date = make_date(year + 1, 12, 24),
      drawn_at = null
  where id = 1;
end $$;

-- ---------------------------------------------------------------------------
-- Permissions: the website (anon role) may call only the public functions above.
-- ---------------------------------------------------------------------------

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'setup_organizer', 'get_me', 'add_wish_item', 'delete_wish_item',
        'set_done_shopping', 'send_message', 'admin_get_overview',
        'admin_update_settings', 'admin_add_household', 'admin_rename_household',
        'admin_delete_household', 'admin_add_participant', 'admin_update_participant',
        'admin_remove_participant', 'admin_new_link', 'admin_set_exclusion',
        'admin_draw', 'admin_clear_draw', 'admin_start_new_year')
  loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
