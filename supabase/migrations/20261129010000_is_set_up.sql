-- Lets the home page decide whether to show first-time setup or
-- "open your personal link". Reveals nothing beyond yes/no.
create function public.is_set_up() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from santa.participants where is_organizer)
$$;

revoke all on function public.is_set_up() from public;
grant execute on function public.is_set_up() to anon, authenticated;
