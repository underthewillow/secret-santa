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
