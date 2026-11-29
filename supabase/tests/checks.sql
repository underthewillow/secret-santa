-- Self-checks for the Secret Santa database.
-- Runs inside a transaction that is always rolled back, so it leaves no data
-- behind. Safe to run only on a database with no real participants yet.
-- Success: the final statement returns 'ALL CHECKS PASSED'.

begin;

do $$
declare
  t_org text; t_a text; t_c text;
  h1 uuid; h2 uuid;
  id_org uuid; id_a uuid; id_b uuid; id_c uuid; id_d uuid; id_e uuid;
  v_year int;
  v_me jsonb; v_overview jsonb; v_res jsonb;
  v_bad int; v_failed boolean;
  v_giftee_of_a uuid; t_giftee text;
begin
  -- Setup ------------------------------------------------------------------
  t_org := public.setup_organizer('Organizer');

  v_failed := false;
  begin perform public.setup_organizer('Imposter'); exception when others then v_failed := true; end;
  assert v_failed, 'second organizer should be refused';

  select id into id_org from santa.participants where token = t_org;
  select year into v_year from santa.settings;

  h1 := public.admin_add_household(t_org, 'House One');
  h2 := public.admin_add_household(t_org, 'House Two');
  perform public.admin_update_participant(t_org, id_org, 'Organizer', h1);
  id_a := public.admin_add_participant(t_org, 'Alice', h1);
  id_b := public.admin_add_participant(t_org, 'Bob', h1);
  id_c := public.admin_add_participant(t_org, 'Cara', h2);
  id_d := public.admin_add_participant(t_org, 'Dan', h2);
  id_e := public.admin_add_participant(t_org, 'Eve', null);
  perform public.admin_set_exclusion(t_org, id_e, id_c, true);

  select token into t_a from santa.participants where id = id_a;
  select token into t_c from santa.participants where id = id_c;

  -- Non-organizers can't use admin functions -------------------------------
  v_failed := false;
  begin perform public.admin_get_overview(t_a); exception when others then v_failed := true; end;
  assert v_failed, 'participant must not reach admin_get_overview';
  v_failed := false;
  begin perform public.admin_draw(t_a); exception when others then v_failed := true; end;
  assert v_failed, 'participant must not be able to draw';
  v_failed := false;
  begin perform public.get_me('not-a-real-token'); exception when others then v_failed := true; end;
  assert v_failed, 'unknown token must be refused';

  -- Draw many times; every result must follow every rule --------------------
  for k in 1..40 loop
    v_res := public.admin_draw(t_org);
    assert (v_res->>'ok')::boolean, 'draw should succeed';

    select count(*) into v_bad from santa.assignments where year = v_year;
    assert v_bad = 6, format('expected 6 assignments, got %s', v_bad);

    select count(*) into v_bad
    from santa.assignments a
    join santa.participants g on g.id = a.giver_id
    join santa.participants r on r.id = a.receiver_id
    where a.year = v_year
      and (a.giver_id = a.receiver_id
           or g.household_id = r.household_id
           or exists (select 1 from santa.exclusions e
                      where e.a_id = least(g.id, r.id) and e.b_id = greatest(g.id, r.id))
           or exists (select 1 from santa.assignments back
                      where back.year = v_year and back.giver_id = a.receiver_id and back.receiver_id = a.giver_id));
    assert v_bad = 0, 'a draw broke a household, exclusion, self or swap rule';
  end loop;

  -- Past years are avoided ---------------------------------------------------
  insert into santa.assignments (year, giver_id, receiver_id)
  select v_year - 1, giver_id, receiver_id from santa.assignments where year = v_year;
  for k in 1..20 loop
    v_res := public.admin_draw(t_org);
    if not (v_res->>'repeatsFromLastYear')::boolean then
      select count(*) into v_bad
      from santa.assignments a
      join santa.assignments prev on prev.year = v_year - 1
        and prev.giver_id = a.giver_id and prev.receiver_id = a.receiver_id
      where a.year = v_year;
      assert v_bad = 0, 'draw repeated a pair from last year';
    end if;
  end loop;
  delete from santa.assignments where year = v_year - 1;
  perform public.admin_draw(t_org);

  -- Participant view ---------------------------------------------------------
  v_me := public.get_me(t_a);
  assert v_me->'me'->>'name' = 'Alice', 'get_me returns my name';
  assert v_me->'giftee'->>'name' is not null, 'get_me returns my giftee after the draw';
  assert v_me->'giftee'->>'name' not in ('Alice', 'Bob', 'Organizer'), 'giftee is outside my household';
  assert (v_me::text not like '%receiver%' and v_me::text not like '%giver%'), 'no raw ids leak';

  perform public.add_wish_item(t_a, 'Cozy socks', 'https://example.com/socks');
  v_failed := false;
  begin perform public.add_wish_item(t_a, 'Bad link', 'javascript:alert(1)'); exception when others then v_failed := true; end;
  assert v_failed, 'non-http links are refused';

  perform public.set_done_shopping(t_a, true);
  v_me := public.get_me(t_a);
  assert (v_me->>'doneShopping')::boolean, 'done shopping is saved';
  assert jsonb_array_length(v_me->'myWishlist') = 1, 'wish list item is saved';

  -- Anonymous chat: Alice writes to her giftee, who sees it as from "my Santa"
  perform public.send_message(t_a, 'giftee', 'What size are you?');
  select receiver_id into v_giftee_of_a from santa.assignments where year = v_year and giver_id = id_a;
  select token into t_giftee from santa.participants where id = v_giftee_of_a;
  v_me := public.get_me(t_giftee);
  assert jsonb_array_length(v_me->'chatWithSanta') = 1, 'giftee receives the message';
  assert (v_me->'chatWithSanta'->0->>'fromMe')::boolean = false, 'message shows as from their Santa';
  assert v_me::text not like '%Alice%', 'giftee cannot see who their Santa is';
  perform public.send_message(t_giftee, 'santa', 'Medium, thanks!');
  v_me := public.get_me(t_a);
  assert jsonb_array_length(v_me->'chatWithGiftee') = 2, 'Santa sees the reply';

  -- Organizer overview never reveals pairs ----------------------------------
  v_overview := public.admin_get_overview(t_org);
  assert jsonb_array_length(v_overview->'participants') = 6, 'overview lists everyone';
  assert v_overview::text not like '%receiver%' and v_overview::text not like '%giftee%',
    'overview must not contain pairings';
  assert (select count(*) from jsonb_array_elements(v_overview->'participants') p
          where (p->>'doneShopping')::boolean) = 1, 'overview shows who is done shopping';

  -- Removing someone after the draw clears it --------------------------------
  assert public.admin_remove_participant(t_org, id_e), 'removing a drawn person reports the draw was cleared';
  assert (select drawn_at is null from santa.settings), 'draw is cleared';
  assert not exists (select 1 from santa.messages where year = v_year), 'messages cleared with draw';

  -- Impossible rules give a clear error --------------------------------------
  perform public.admin_update_participant(t_org, id_d, 'Dan', h1);  -- House One: 4 of 5 people
  v_failed := false;
  begin perform public.admin_draw(t_org); exception when others then v_failed := true; end;
  assert v_failed, 'impossible draw must raise an error';

  -- The website role (anon) cannot read tables or call helpers directly ------
  execute 'set local role anon';
  v_failed := false;
  begin perform 1 from santa.participants; exception when insufficient_privilege then v_failed := true; end;
  assert v_failed, 'anon must not read santa.participants';
  v_failed := false;
  begin perform santa.clear_draw(); exception when insufficient_privilege then v_failed := true; end;
  assert v_failed, 'anon must not call internal helpers';
  v_me := public.get_me(t_c);  -- but the public API works
  assert v_me->'me'->>'name' = 'Cara', 'anon can use the public API';
  execute 'reset role';
end $$;

select 'ALL CHECKS PASSED' as result;

rollback;
