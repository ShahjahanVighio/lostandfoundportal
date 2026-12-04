import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import UserAvatar from '../components/UserAvatar';

const Messages = () => {
  const { user, token } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<number | null>(() => {
    const c = searchParams.get('c');
    return c ? Number(c) : null;
  });
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const fetchConversations = async () => {
    try {
      const res = await API.get('/messages/conversations');
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);
      if (!activeId && list.length > 0) {
        setActiveId(list[0].id);
      }
    } catch {
      showToast('Failed to load conversations', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (convId: number) => {
    try {
      const res = await API.get(`/messages/${convId}`);
      setMessages(Array.isArray(res.data) ? res.data : []);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
      );
    } catch {
      showToast('Failed to load messages', 'danger');
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (activeId) {
      setSearchParams({ c: String(activeId) });
      fetchMessages(activeId);
    }
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time incoming messages via SSE
  useEffect(() => {
    if (!token) return;
    const es = new EventSource(
      `http://localhost:3000/messages/stream?token=${encodeURIComponent(token)}`,
    );
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.conversationId === activeId) {
          setMessages((prev) => [...prev, payload.message]);
        }
        fetchConversations();
      } catch {
        // Ignore malformed event
      }
    };
    return () => es.close();
  }, [token, activeId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    try {
      const res = await API.post(`/messages/${activeId}`, { text: text.trim() });
      setMessages((prev) => [...prev, res.data]);
      setText('');
      fetchConversations();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send message', 'danger');
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-dark"></div>
      </div>
    );
  }

  return (
    <div className="min-vh-100 bg-light py-4">
      <div className="container">
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden" style={{ minHeight: '75vh' }}>
          <div className="row g-0 h-100" style={{ minHeight: '75vh' }}>
            {/* Conversations Sidebar */}
            <div className="col-md-4 border-end bg-white">
              <div className="p-3 border-bottom">
                <h5 className="fw-bold mb-0">💬 Messages</h5>
              </div>
              <div style={{ maxHeight: '68vh', overflowY: 'auto' }}>
                {conversations.length > 0 ? (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveId(c.id)}
                      className={`btn w-100 text-start p-3 border-bottom rounded-0 d-flex align-items-center gap-3 ${
                        c.id === activeId ? 'bg-light' : 'bg-white'
                      }`}
                    >
                      <UserAvatar user={c.otherUser} size={42} />
                      <div className="flex-grow-1 overflow-hidden">
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fw-bold text-dark text-truncate">{c.otherUser?.name}</span>
                          {c.unreadCount > 0 && (
                            <span className="badge bg-danger rounded-pill">{c.unreadCount}</span>
                          )}
                        </div>
                        {c.itemTitle && (
                          <div className="text-primary text-truncate" style={{ fontSize: '0.72rem' }}>
                            Re: {c.itemTitle}
                          </div>
                        )}
                        <div className="text-muted small text-truncate">
                          {c.lastMessage || 'No messages yet'}
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="p-4 text-center text-muted small">
                    No conversations yet. Click <strong>"💬 Message Reporter"</strong> on any item to start chatting!
                  </div>
                )}
              </div>
            </div>

            {/* Active Chat Panel */}
            <div className="col-md-8 d-flex flex-column bg-light">
              {activeConv ? (
                <>
                  <div className="p-3 bg-white border-bottom d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-3">
                      <UserAvatar user={activeConv.otherUser} size={40} />
                      <div>
                        <div className="fw-bold text-dark">{activeConv.otherUser?.name}</div>
                        <div className="text-muted small">{activeConv.otherUser?.email}</div>
                      </div>
                    </div>
                    {activeConv.itemType && activeConv.itemId && (
                      <Link
                        to={`/${activeConv.itemType}/${activeConv.itemId}`}
                        className="btn btn-sm btn-outline-dark rounded-pill px-3"
                      >
                        View Item
                      </Link>
                    )}
                  </div>

                  <div className="flex-grow-1 p-3" style={{ maxHeight: '56vh', overflowY: 'auto' }}>
                    {messages.map((m) => {
                      const isMine = m.sender?.id === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`d-flex mb-2 ${isMine ? 'justify-content-end' : 'justify-content-start'}`}
                        >
                          <div
                            className={`px-3 py-2 rounded-4 shadow-sm ${
                              isMine ? 'bg-dark text-white' : 'bg-white text-dark'
                            }`}
                            style={{ maxWidth: '72%' }}
                          >
                            <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
                            <div
                              className={`mt-1 ${isMine ? 'text-white-50' : 'text-muted'}`}
                              style={{ fontSize: '0.68rem' }}
                            >
                              {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>

                  <form onSubmit={handleSend} className="p-3 bg-white border-top d-flex gap-2">
                    <input
                      type="text"
                      className="form-control rounded-pill px-3"
                      placeholder="Type a message..."
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      required
                    />
                    <button type="submit" className="btn btn-dark rounded-pill px-4 fw-bold">
                      Send
                    </button>
                  </form>
                </>
              ) : (
                <div className="d-flex flex-grow-1 align-items-center justify-content-center text-muted">
                  Select a conversation to start chatting
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Messages;
