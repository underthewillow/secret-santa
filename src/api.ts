import { createClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export interface WishItem {
  id?: string;
  text: string;
  url: string | null;
}

export interface ChatMessage {
  fromMe: boolean;
  body: string;
  at: string;
}

export interface Me {
  me: { name: string; isOrganizer: boolean };
  settings: {
    title: string;
    budgetCents: number;
    year: number;
    exchangeDate: string; // YYYY-MM-DD
    drawn: boolean;
  };
  myWishlist: WishItem[];
  giftee: { name: string; wishlist: WishItem[] } | null;
  doneShopping: boolean;
  chatWithGiftee: ChatMessage[];
  chatWithSanta: ChatMessage[];
}

export interface OverviewPerson {
  id: string;
  name: string;
  householdId: string | null;
  token: string;
  isOrganizer: boolean;
  lastSeenAt: string | null;
  openedSinceDraw: boolean;
  wishlistCount: number;
  inDraw: boolean;
  doneShopping: boolean;
}

export interface Overview {
  settings: {
    title: string;
    budgetCents: number;
    year: number;
    exchangeDate: string;
    drawnAt: string | null;
  };
  participants: OverviewPerson[];
  households: { id: string; name: string }[];
  exclusions: { aId: string; bId: string }[];
  pastYears: number[];
}

export class ApiError extends Error {}

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    // Messages raised by our database functions are written for people to read.
    throw new ApiError(error.message || 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const api = {
  isSetUp: () => call<boolean>('is_set_up'),
  setupOrganizer: (name: string) => call<string>('setup_organizer', { p_name: name }),
  getMe: (token: string) => call<Me>('get_me', { p_token: token }),
  addWishItem: (token: string, text: string, url: string | null) =>
    call<string>('add_wish_item', { p_token: token, p_text: text, p_url: url }),
  deleteWishItem: (token: string, id: string) =>
    call<void>('delete_wish_item', { p_token: token, p_id: id }),
  setDoneShopping: (token: string, done: boolean) =>
    call<void>('set_done_shopping', { p_token: token, p_done: done }),
  /** `to` is 'giftee' (writing as their Santa) or 'santa' (writing to my Santa). */
  sendMessage: (token: string, to: 'giftee' | 'santa', body: string) =>
    call<void>('send_message', { p_token: token, p_to: to, p_body: body }),
};

/** Organizer-only calls. None of them return who is buying for whom. */
export const adminApi = {
  overview: (t: string) => call<Overview>('admin_get_overview', { p_token: t }),
  updateSettings: (t: string, title: string, budgetCents: number, exchangeDate: string) =>
    call<void>('admin_update_settings', {
      p_token: t,
      p_title: title,
      p_budget_cents: budgetCents,
      p_exchange_date: exchangeDate,
    }),
  addHousehold: (t: string, name: string) =>
    call<string>('admin_add_household', { p_token: t, p_name: name }),
  renameHousehold: (t: string, id: string, name: string) =>
    call<void>('admin_rename_household', { p_token: t, p_id: id, p_name: name }),
  deleteHousehold: (t: string, id: string) =>
    call<void>('admin_delete_household', { p_token: t, p_id: id }),
  addPerson: (t: string, name: string, householdId: string | null) =>
    call<string>('admin_add_participant', { p_token: t, p_name: name, p_household_id: householdId }),
  updatePerson: (t: string, id: string, name: string, householdId: string | null) =>
    call<void>('admin_update_participant', {
      p_token: t,
      p_id: id,
      p_name: name,
      p_household_id: householdId,
    }),
  /** Returns true if the draw had to be cleared. */
  removePerson: (t: string, id: string) =>
    call<boolean>('admin_remove_participant', { p_token: t, p_id: id }),
  newLink: (t: string, id: string) => call<string>('admin_new_link', { p_token: t, p_id: id }),
  setExclusion: (t: string, a: string, b: string, excluded: boolean) =>
    call<void>('admin_set_exclusion', { p_token: t, p_a: a, p_b: b, p_excluded: excluded }),
  draw: (t: string) =>
    call<{ ok: boolean; repeatsFromLastYear: boolean }>('admin_draw', { p_token: t }),
  clearDraw: (t: string) => call<void>('admin_clear_draw', { p_token: t }),
  startNewYear: (t: string) => call<void>('admin_start_new_year', { p_token: t }),
};
