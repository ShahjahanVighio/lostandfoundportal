import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import UserAvatar from '../components/UserAvatar';

const REACTION_EMOJIS = ['❤️', '😂', '😮', '👍', '🙏'];

const Messages = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [convSearch, setConvSearch] = useState('');
  const [activeId, setActiveId] = useState<number | null>(() => {
    const c = searchParams.get('c');
    return c ? Number(c) : null;
  });
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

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
      setReplyTo(null);
      setSelectedFile(null);
    }
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time Socket.IO updates for messages, reactions, and unsends
  useEffect(() => {
    if (!socket) return;
    const handleChatEvent = (payload: any) => {
      if (payload.conversationId === activeId) {
        if (payload.eventType === 'message' && payload.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message],
          );
        } else if (payload.eventType === 'reaction' && payload.message) {
          setMessages((prev) =>
            prev.map((m) => (m.id === payload.message.id ? payload.message : m)),
          );
        } else if (payload.eventType === 'delete' && payload.messageId) {
          setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
        }
      }
      fetchConversations();
    };
    socket.on('chat:event', handleChatEvent);
    return () => {
      socket.off('chat:event', handleChatEvent);
    };
  }, [socket, activeId]);

  const sendPayload = async (fileToSend?: File | null, overrideText?: string) => {
    if (!activeId) return;
    const msgText = overrideText !== undefined ? overrideText : text.trim();
    const attachment = fileToSend ?? selectedFile;
    if (!msgText && !attachment) return;

    try {
      setSending(true);
      const formData = new FormData();
      if (msgText) formData.append('text', msgText);
      if (replyTo?.id) formData.append('replyToId', String(replyTo.id));
      if (attachment) formData.append('file', attachment);

      const res = await API.post(`/messages/${activeId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessages((prev) => [...prev, res.data]);
      setText('');
      setSelectedFile(null);
      setReplyTo(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchConversations();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send message', 'danger');
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendPayload();
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      showToast('Microphone permission is required for voice notes', 'danger');
    }
  };

  const stopRecording = (send: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (!recorder) {
      setRecording(false);
      return;
    }

    recorder.onstop = async () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      if (send && audioChunksRef.current.length > 0) {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const voiceFile = new File([blob], `voice-${Date.now()}.webm`, {
          type: 'audio/webm',
        });
        await sendPayload(voiceFile, '');
      }
      audioChunksRef.current = [];
      setRecording(false);
      setRecordSeconds(0);
    };
    recorder.stop();
  };

  const handleReact = async (messageId: number, emoji: string) => {
    try {
      const res = await API.patch(`/messages/message/${messageId}/react`, { emoji });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data : m)));
    } catch {
      showToast('Failed to react', 'danger');
    }
  };

  const handleUnsend = async (messageId: number) => {
    try {
      await API.delete(`/messages/message/${messageId}`);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      fetchConversations();
    } catch {
      showToast('Failed to unsend message', 'danger');
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId);
  const filteredConvs = conversations.filter((c) =>
    c.otherUser?.name?.toLowerCase().includes(convSearch.toLowerCase()),
  );
  const lastReadMineId = [...messages]
    .reverse()
    .find((m) => m.sender?.id === user?.id && m.isRead)?.id;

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
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden" style={{ minHeight: '78vh' }}>
          <div className="row g-0 h-100" style={{ minHeight: '78vh' }}>
            {/* Conversations Sidebar */}
            <div className="col-md-4 border-end bg-white d-flex flex-column">
              <div className="p-3 border-bottom">
                <h5 className="fw-bold mb-2">💬 Direct Messages</h5>
                <input
                  type="text"
                  className="form-control form-control-sm rounded-pill px-3 bg-light border-0"
                  placeholder="Search people..."
                  value={convSearch}
                  onChange={(e) => setConvSearch(e.target.value)}
                />
              </div>
              <div style={{ maxHeight: '64vh', overflowY: 'auto' }}>
                {filteredConvs.length > 0 ? (
                  filteredConvs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveId(c.id)}
                      className={`btn w-100 text-start p-3 border-bottom rounded-0 d-flex align-items-center gap-3 ${
                        c.id === activeId ? 'bg-light' : 'bg-white'
                      }`}
                    >
                      <UserAvatar user={c.otherUser} size={44} />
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
                    No conversations found. Click <strong>"💬 Message Reporter"</strong> on any item!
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

                  {/* Messages Feed */}
                  <div className="flex-grow-1 p-3" style={{ maxHeight: '54vh', overflowY: 'auto' }}>
                    {messages.map((m) => {
                      const isMine = m.sender?.id === user?.id;
                      const fileUrl = m.attachmentUrl
                        ? `http://localhost:3000/uploads/${m.attachmentUrl}`
                        : null;

                      return (
                        <div key={m.id} className="mb-3">
                          <div className={`d-flex ${isMine ? 'justify-content-end' : 'justify-content-start'}`}>
                            <div style={{ maxWidth: '75%' }}>
                              {m.replyTo && (
                                <div
                                  className="px-2 py-1 mb-1 rounded-3 bg-secondary-subtle text-muted"
                                  style={{ fontSize: '0.72rem' }}
                                >
                                  ↩️ <strong>{m.replyTo.sender?.name || 'User'}:</strong>{' '}
                                  {m.replyTo.text || m.replyTo.attachmentName || 'Attachment'}
                                </div>
                              )}

                              <div
                                className={`px-3 py-2 rounded-4 shadow-sm ${
                                  isMine ? 'bg-dark text-white' : 'bg-white text-dark'
                                }`}
                              >
                                {fileUrl && m.attachmentType === 'image' && (
                                  <img
                                    src={fileUrl}
                                    alt={m.attachmentName || 'Photo'}
                                    className="img-fluid rounded-3 mb-2 d-block"
                                    style={{ maxHeight: '220px', cursor: 'zoom-in' }}
                                    onClick={() => setLightboxImg(fileUrl)}
                                  />
                                )}
                                {fileUrl && m.attachmentType === 'audio' && (
                                  <audio controls src={fileUrl} className="mb-1" style={{ maxWidth: '240px' }} />
                                )}
                                {fileUrl && m.attachmentType === 'file' && (
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`d-block small fw-bold text-decoration-none mb-1 ${
                                      isMine ? 'text-info' : 'text-primary'
                                    }`}
                                  >
                                    📄 {m.attachmentName || 'Download File'}
                                  </a>
                                )}
                                {m.text && (
                                  <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                                    {m.text}
                                  </div>
                                )}
                                <div
                                  className={`d-flex justify-content-between align-items-center gap-2 mt-1 ${
                                    isMine ? 'text-white-50' : 'text-muted'
                                  }`}
                                  style={{ fontSize: '0.68rem' }}
                                >
                                  <span>
                                    {new Date(m.createdAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                  {m.reaction && <span className="fs-6">{m.reaction}</span>}
                                </div>
                              </div>

                              {/* Instagram-style quick actions: Reply, React, Unsend */}
                              <div
                                className={`d-flex align-items-center gap-2 mt-1 ${
                                  isMine ? 'justify-content-end' : 'justify-content-start'
                                }`}
                                style={{ fontSize: '0.72rem' }}
                              >
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-decoration-none text-muted"
                                  style={{ fontSize: '0.72rem' }}
                                  onClick={() => setReplyTo(m)}
                                >
                                  ↩️ Reply
                                </button>
                                {REACTION_EMOJIS.map((em) => (
                                  <button
                                    key={em}
                                    type="button"
                                    className="btn btn-link btn-sm p-0 text-decoration-none"
                                    style={{ fontSize: '0.78rem' }}
                                    onClick={() => handleReact(m.id, em)}
                                    title={`React ${em}`}
                                  >
                                    {em}
                                  </button>
                                ))}
                                {isMine && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 text-decoration-none text-danger"
                                    style={{ fontSize: '0.72rem' }}
                                    onClick={() => handleUnsend(m.id)}
                                  >
                                    Unsend
                                  </button>
                                )}
                              </div>

                              {isMine && m.id === lastReadMineId && (
                                <div className="text-end text-muted" style={{ fontSize: '0.68rem' }}>
                                  Seen
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>

                  {/* Reply / Attachment Preview Bar */}
                  {(replyTo || selectedFile) && (
                    <div className="px-3 py-2 bg-white border-top d-flex justify-content-between align-items-center small">
                      <div>
                        {replyTo && (
                          <span className="me-3 text-muted">
                            Replying to <strong>{replyTo.sender?.name}</strong>: {replyTo.text || 'Attachment'}
                          </span>
                        )}
                        {selectedFile && (
                          <span className="badge bg-info text-dark">
                            📎 {selectedFile.name}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-close btn-sm"
                        onClick={() => {
                          setReplyTo(null);
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                      />
                    </div>
                  )}

                  {/* Input / Voice Note Bar */}
                  <form onSubmit={handleSend} className="p-3 bg-white border-top d-flex align-items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="d-none"
                      accept="image/*,audio/*,.pdf,.doc,.docx,.txt"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      className="btn btn-light rounded-circle"
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach photo, audio, or file"
                    >
                      📎
                    </button>

                    {recording ? (
                      <div className="flex-grow-1 d-flex align-items-center justify-content-between bg-danger-subtle text-danger px-3 py-2 rounded-pill">
                        <span className="small fw-bold">
                          🔴 Recording voice note... 0:{String(recordSeconds).padStart(2, '0')}
                        </span>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-light rounded-pill px-3"
                            onClick={() => stopRecording(false)}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger rounded-pill px-3"
                            onClick={() => stopRecording(true)}
                          >
                            Send Voice
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-light rounded-circle"
                          onClick={startRecording}
                          title="Record voice note"
                        >
                          🎤
                        </button>
                        <input
                          type="text"
                          className="form-control rounded-pill px-3"
                          placeholder="Message..."
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                        />
                        <button
                          type="submit"
                          disabled={sending || (!text.trim() && !selectedFile)}
                          className="btn btn-dark rounded-pill px-4 fw-bold"
                        >
                          {sending ? '...' : 'Send'}
                        </button>
                      </>
                    )}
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

      {lightboxImg && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}
          onClick={() => setLightboxImg(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content bg-transparent border-0 text-center">
              <img
                src={lightboxImg}
                alt="Attachment preview"
                className="img-fluid rounded-4 shadow-lg mx-auto"
                style={{ maxHeight: '85vh' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
