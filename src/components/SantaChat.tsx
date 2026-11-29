import { api, type ChatMessage } from '../api';
import { Chat } from './Chat';

interface Props {
  token: string;
  messages: ChatMessage[];
  newSince: string | null;
  onChanged: () => Promise<void>;
}

/** The giftee's side: questions from their (anonymous) Secret Santa. */
export function SantaChat({ token, messages, newSince, onChanged }: Props) {
  return (
    <section className="card stack" id="santa-chat" aria-labelledby="santa-chat-heading">
      <div>
        <h2 id="santa-chat-heading">Messages from your Secret Santa</h2>
        <p className="muted small">
          Your Secret Santa might ask you questions here. You won't find out who they are until the
          big day!
        </p>
      </div>
      <Chat
        messages={messages}
        otherLabel="Your Secret Santa"
        newSince={newSince}
        emptyText="No questions yet. You can send a hint to your Secret Santa, too."
        placeholder="Write to your Secret Santa…"
        onSend={async (body) => {
          await api.sendMessage(token, 'santa', body);
          await onChanged();
        }}
      />
    </section>
  );
}
