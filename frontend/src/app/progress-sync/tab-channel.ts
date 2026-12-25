// What the tabs of an account tell each other. No data of the student travels in it, so it also
// works on a shared computer, where each tab keeps its own memory.
export type TabNews = 'news' | 'signed-in' | 'signed-out';

interface OwnChannel {
  readonly userId: number;
  readonly channel: BroadcastChannel;
  hear: (news: unknown) => void;
}

let own: OwnChannel | null = null;

function openChannel(userId: number): BroadcastChannel | null {
  const Channel = window.BroadcastChannel;
  return typeof Channel === 'function' ? new Channel(`taller-v2:${userId}`) : null;
}

// Joining again the same account only changes who hears.
export function joinTabs(userId: number, hear: (news: unknown) => void): void {
  if (own?.userId === userId) {
    own.hear = hear;
    return;
  }
  const channel = openChannel(userId);
  if (channel === null) return;
  own?.channel.close();
  const joined: OwnChannel = { userId, channel, hear };
  channel.addEventListener('message', ({ data }) => joined.hear(data));
  own = joined;
}

export function tellTabs(userId: number, news: TabNews): void {
  // Through the joined channel when there is one: a second one would be heard by this document.
  if (own?.userId === userId) {
    own.channel.postMessage(news);
    return;
  }
  const channel = openChannel(userId);
  channel?.postMessage(news);
  channel?.close();
}
