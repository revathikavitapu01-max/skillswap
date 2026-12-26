import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, authStore } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead, fmtDateTime } from '../components/ui';

function fmtClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : fmtDateTime(iso);
}

export default function Messages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState(null);
  const [activeId, setActiveId] = useState(searchParams.get('requestId') || null);
  const [thread, setThread] = useState(null); // { conversation, messages }
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const me = authStore.user?._id;

  const loadConversations = () => api('/messages/conversations')
    .then((d) => {
      setConversations(d.conversations);
      window.dispatchEvent(new CustomEvent('skillswap-messages-unread', { detail: d.totalUnread }));
      setActiveId((current) => {
        if (current && d.conversations.some((c) => c.requestId === current)) return current;
        return d.conversations[0]?.requestId || null;
      });
    })
    .catch((e) => setError(e.message));

  const loadThread = (requestId) => {
    if (!requestId) { setThread(null); return; }
    api(`/messages/${requestId}`)
      .then((d) => {
        setThread(d);
        // Opening the thread marks incoming messages read on the server.
        setConversations((prev) => (prev || []).map((c) => (
          c.requestId === requestId ? { ...c, unread: 0 } : c
        )));
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => { loadConversations(); }, []); // eslint-disable-line
  useEffect(() => { loadThread(activeId); }, [activeId]); // eslint-disable-line

  // Simple polling so new messages appear without a manual refresh.
  useEffect(() => {
    const timer = setInterval(() => { loadConversations(); loadThread(activeId); }, 5000);
    return () => clearInterval(timer);
  }, [activeId]); // eslint-disable-line

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread?.messages?.length, activeId]);

  const open = (requestId) => {
    setActiveId(requestId);
    setSearchParams({ requestId });
    setError('');
  };

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !activeId || sending) return;
    setSending(true); setError('');
    try {
      const d = await api(`/messages/${activeId}`, { method: 'POST', body: { text: body } });
      setText('');
      setThread((prev) => (prev ? { ...prev, messages: [...prev.messages, d.message] } : prev));
      loadConversations();
    } catch (err) { setError(err.message); } finally { setSending(false); }
  };

  if (!conversations && !error) return <Loading />;

  const active = (conversations || []).find((c) => c.requestId === activeId) || thread?.conversation;

  return (
    <div>
      <PageHead
        eyebrow="Messages"
        title="Talk to your partners"
        sub="Chat with the students you have an accepted swap with — plan sessions, share notes, agree where to meet."
      />
      <ErrorBox error={error} />

      {conversations && conversations.length === 0 ? (
        <Empty title="No conversations yet">
          Chat opens once an exchange request is accepted. Find a partner in{' '}
          <Link to="/matches">Mutual matches</Link> or check your <Link to="/requests">Requests</Link>.
        </Empty>
      ) : (
        <div className="chat-shell">
          <aside className="chat-list" aria-label="Conversations">
            {(conversations || []).map((c) => (
              <button key={c.requestId} type="button"
                className={`chat-list-item${c.requestId === activeId ? ' on' : ''}`}
                onClick={() => open(c.requestId)}>
                <Avatar user={c.partner} size={38} />
                <span className="chat-list-meta">
                  <span className="chat-list-top">
                    <span className="chat-list-name">{c.partner?.name || 'Former student'}</span>
                    {c.unread > 0 && <span className="badge">{c.unread}</span>}
                  </span>
                  <span className="chat-list-skills">{c.youTeach} ⇄ {c.theyTeach}</span>
                  <span className="chat-list-last">
                    {c.lastMessage
                      ? `${c.lastMessage.senderId === me ? 'You: ' : ''}${c.lastMessage.text}`
                      : 'Say hello to start the conversation'}
                  </span>
                </span>
              </button>
            ))}
          </aside>

          <section className="chat-panel" aria-label="Conversation">
            {active ? (
              <>
                <header className="chat-head">
                  <Avatar user={active.partner} size={38} />
                  <div>
                    <div className="person-name" style={{ fontSize: 16 }}>{active.partner?.name || 'Former student'}</div>
                    <div className="person-meta">You teach {active.youTeach} · they teach {active.theyTeach}</div>
                  </div>
                  <Link className="btn btn-light btn-sm" style={{ marginLeft: 'auto' }} to="/sessions">
                    <Icon name="calendar" size={14} /> Sessions
                  </Link>
                </header>

                <div className="chat-scroll" ref={scrollRef}>
                  {!thread ? (
                    <Loading />
                  ) : thread.messages.length === 0 ? (
                    <div className="chat-empty">
                      No messages yet. Say hello and agree a time for your first session.
                    </div>
                  ) : (
                    thread.messages.map((m) => (
                      <div key={m._id} className={`chat-row${m.mine ? ' mine' : ''}`}>
                        <div className={`chat-bubble${m.mine ? ' mine' : ''}`}>
                          <div className="chat-text">{m.text}</div>
                          <div className="chat-time">{fmtClock(m.createdAt)}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form className="chat-compose" onSubmit={send}>
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={`Message ${active.partner?.name?.split(' ')[0] || 'your partner'}…`}
                    maxLength={1000}
                    aria-label="Message text"
                  />
                  <button className="btn" disabled={sending || !text.trim()}>
                    <Icon name="send" size={15} /> {sending ? 'Sending…' : 'Send'}
                  </button>
                </form>
              </>
            ) : (
              <div className="chat-empty">Pick a conversation on the left.</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
