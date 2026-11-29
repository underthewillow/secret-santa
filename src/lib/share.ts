import { personalLink } from './token';

export function siteBase(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`;
}

export function linkFor(token: string): string {
  return personalLink(token, siteBase());
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers: fall back to a hidden text box.
    try {
      const box = document.createElement('textarea');
      box.value = text;
      box.setAttribute('readonly', '');
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function inviteMessage(name: string, link: string): string {
  return `Hi ${name}! 🎅 Here's your personal Secret Santa link. It's just for you, so please don't share it:\n${link}`;
}

/** "Name: link" lines for every person, ready to paste somewhere private. */
export function allLinksText(people: { name: string; token: string }[]): string {
  return people.map((p) => `${p.name}: ${linkFor(p.token)}`).join('\n');
}

/** Uses the phone's share sheet when available, otherwise copies the message. */
export async function shareInvite(name: string, token: string): Promise<'shared' | 'copied' | 'failed'> {
  const link = linkFor(token);
  const text = inviteMessage(name, link);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Secret Santa', text });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'failed';
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}
