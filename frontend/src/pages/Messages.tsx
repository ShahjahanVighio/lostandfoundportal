import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CornerUpLeft,
  ExternalLink,
  FileText,
  MessageCircle,
  Mic,
  Paperclip,
  Search,
  Send,
  Smile,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import { useConfirm } from '../context/ConfirmContext';
import UserAvatar from '../components/UserAvatar';

const REACTION_EMOJIS = ['❤️', '😂', '😮', '👍', '🙏'];

const Messages = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { socket, isUserOnline } = useSocket();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [convSearch, setConvSearch] = useState('');
  const [activeId, setActiveId] = useState<number | null>(() => {
    const c = searchParams.get('c') || searchParams.get('conversationId');
    return c ? Number(c) : null;
  });
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [typingConvIds, setTypingConvIds] = useState<Record<number, boolean>>({});
  const typingTimeoutRef = useRef<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [openReactId, setOpenReactId] = useState<number | null>(null);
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
      if (!activeId && list.length > 0 && window.innerWidth >= 768) {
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
      setOpenReactId(null);
    }
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
    const handleTyping = (payload: { userId?: number; conversationId?: number }) => {
      if (!payload?.conversationId || payload.userId === user?.id) return;
      setTypingConvIds((prev) => ({ ...prev, [payload.conversationId!]: true }));
    };
    const handleStopTyping = (payload: { userId?: number; conversationId?: number }) => {
      if (!payload?.conversationId) return;
      setTypingConvIds((prev) => ({ ...prev, [payload.conversationId!]: false }));
    };
    socket.on('chat:event', handleChatEvent);
    socket.on('chat:typing', handleTyping);
    socket.on('chat:stop_typing', handleStopTyping);
    return () => {
      socket.off('chat:event', handleChatEvent);
      socket.off('chat:typing', handleTyping);
      socket.off('chat:stop_typing', handleStopTyping);
    };
  }, [socket, activeId, user?.id]);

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
      setOpenReactId(null);
    } catch {
      showToast('Failed to react', 'danger');
    }
  };

  const handleUnsend = async (messageId: number) => {
    const ok = await confirm({
      title: 'Unsend message?',
      message: 'This message will be removed for everyone in the chat.',
      confirmText: 'Unsend',
      variant: 'danger',
    });
    if (!ok) return;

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
      <div
        className="d-flex align-items-center justify-content-center"
        style={{ height: 'calc(100vh - 56px)', backgroundColor: 'var(--fb-surface)' }}
      >
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  return (
    <div
      className="container-fluid p-0"
      style={{
        height: 'calc(100vh - 56px)',
        backgroundColor: 'var(--fb-surface)',
        overflow: 'hidden',
      }}
    >
      <div className="row g-0 h-100">
        {/* LEFT SIDEBAR: Conversations (Instagram DM List) */}
        <aside
          className={`col-12 col-md-4 col-lg-3 h-100 flex-column border-end ${
            activeConv ? 'd-none d-md-flex' : 'd-flex'
          }`}
          style={{ borderColor: 'var(--fb-border)', backgroundColor: 'var(--fb-surface)' }}
        >
          {/* Header */}
          <div className="px-3 pt-3 pb-2">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold mb-0">{user?.name || 'Messages'}</h5>
              <span
                className="small fw-semibold"
                style={{ color: 'var(--fb-text-muted)' }}
              >
                {conversations.length} chat{conversations.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="position-relative">
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--fb-text-muted)',
                }}
              />
              <input
                type="text"
                className="fb-search-pill w-100"
                placeholder="Search"
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="px-3 py-2 small fw-bold" style={{ color: 'var(--fb-text)' }}>
            Messages
          </div>

          {/* Conversation Rows */}
          <div className="flex-grow-1 overflow-auto">
            {filteredConvs.length > 0 ? (
              filteredConvs.map((c) => {
                const isSelected = c.id === activeId;
                const hasUnread = c.unreadCount > 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className="w-100 border-0 text-start px-3 py-2 d-flex align-items-center gap-3"
                    style={{
                      backgroundColor: isSelected ? 'var(--fb-surface-alt)' : 'transparent',
                      color: 'var(--fb-text)',
                      transition: 'background-color 0.12s ease',
                    }}
                  >
                    <div className="position-relative flex-shrink-0">
                      <UserAvatar user={c.otherUser} size={52} />
                      {isUserOnline(c.otherUser?.id) && (
                        <span
                          className="position-absolute bottom-0 end-0 rounded-circle border border-2 border-white"
                          style={{ width: 13, height: 13, backgroundColor: '#31a24c' }}
                          title="Online"
                        />
                      )}
                    </div>
                    <div className="flex-grow-1 min-w-0">
                      <div className="d-flex justify-content-between align-items-center">
                        <span
                          className={`text-truncate ${hasUnread ? 'fw-bold' : 'fw-medium'}`}
                          style={{ fontSize: '0.92rem' }}
                        >
                          {c.otherUser?.name || 'Campus User'}
                        </span>
                        {hasUnread && (
                          <span
                            className="rounded-circle flex-shrink-0 ms-2"
                            style={{ width: 8, height: 8, backgroundColor: 'var(--fb-blue)' }}
                          />
                        )}
                      </div>
                      {c.itemTitle && (
                        <div
                          className="text-truncate"
                          style={{ fontSize: '0.73rem', color: 'var(--fb-blue)' }}
                        >
                          {c.itemTitle}
                        </div>
                      )}
                      <div
                        className={`text-truncate ${hasUnread ? 'fw-semibold' : ''}`}
                        style={{
                          fontSize: '0.82rem',
                          color: hasUnread ? 'var(--fb-text)' : 'var(--fb-text-muted)',
                        }}
                      >
                        {c.lastMessage || 'Start a conversation'}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-4 text-center mt-4">
                <MessageCircle size={32} className="mb-2" style={{ color: 'var(--fb-text-muted)' }} />
                <div className="fw-semibold small mb-1">No conversations yet</div>
                <div className="small" style={{ color: 'var(--fb-text-muted)' }}>
                  Message a seller, buyer, or item reporter from any post.
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Active Chat or Instagram DM Empty State */}
        <section
          className={`col-12 col-md-8 col-lg-9 h-100 flex-column ${
            activeConv ? 'd-flex' : 'd-none d-md-flex'
          }`}
          style={{ backgroundColor: 'var(--fb-surface)' }}
        >
          {activeConv ? (
            <>
              {/* Chat Header */}
              <div
                className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between"
                style={{ borderColor: 'var(--fb-border)', minHeight: '64px' }}
              >
                <div className="d-flex align-items-center gap-3 min-w-0">
                  <button
                    type="button"
                    className="fb-icon-circle d-md-none"
                    onClick={() => setActiveId(null)}
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <Link
                    to={`/user/${activeConv.otherUser?.id}`}
                    className="d-flex align-items-center gap-3 text-decoration-none min-w-0"
                    style={{ color: 'var(--fb-text)' }}
                  >
                    <div className="position-relative flex-shrink-0">
                      <UserAvatar user={activeConv.otherUser} size={40} />
                      {isUserOnline(activeConv.otherUser?.id) && (
                        <span
                          className="position-absolute bottom-0 end-0 rounded-circle border border-2 border-white"
                          style={{ width: 11, height: 11, backgroundColor: '#31a24c' }}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="fw-bold text-truncate" style={{ fontSize: '0.96rem' }}>
                        {activeConv.otherUser?.name}
                      </div>
                      <div className="small text-truncate" style={{ color: typingConvIds[activeConv.id] ? 'var(--fb-blue)' : 'var(--fb-text-muted)', fontSize: '0.78rem' }}>
                        {typingConvIds[activeConv.id]
                          ? 'Typing...'
                          : isUserOnline(activeConv.otherUser?.id)
                            ? 'Active now'
                            : activeConv.itemTitle || activeConv.otherUser?.email}
                      </div>
                    </div>
                  </Link>
                </div>

                {activeConv.itemType && activeConv.itemId && (
                  <Link
                    to={`/${activeConv.itemType}/${activeConv.itemId}`}
                    className="btn btn-sm btn-light rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold flex-shrink-0"
                  >
                    <span>View Post</span>
                    <ExternalLink size={13} />
                  </Link>
                )}
              </div>

              {/* Messages Thread */}
              <div className="flex-grow-1 overflow-auto px-3 py-3">
                {messages.length === 0 ? (
                  <div className="h-100 d-flex flex-column align-items-center justify-content-center text-center">
                    <UserAvatar user={activeConv.otherUser} size={72} fontSize="1.6rem" />
                    <h6 className="fw-bold mt-3 mb-1">{activeConv.otherUser?.name}</h6>
                    <p className="small mb-0" style={{ color: 'var(--fb-text-muted)' }}>
                      Say hello or send a photo or voice note.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender?.id === user?.id;
                    const fileUrl = m.attachmentUrl
                      ? `http://localhost:3000/uploads/${m.attachmentUrl}`
                      : null;

                    return (
                      <div key={m.id} className="mb-3">
                        <div
                          className={`d-flex align-items-end gap-2 ${
                            isMine ? 'justify-content-end' : 'justify-content-start'
                          }`}
                        >
                          {!isMine && <UserAvatar user={m.sender} size={28} fontSize="0.7rem" />}

                          <div style={{ maxWidth: '70%' }}>
                            {m.replyTo && (
                              <div
                                className="px-3 py-1 mb-1 rounded-3 small"
                                style={{
                                  backgroundColor: 'var(--fb-surface-alt)',
                                  color: 'var(--fb-text-muted)',
                                  fontSize: '0.75rem',
                                }}
                              >
                                <span className="fw-semibold">{m.replyTo.sender?.name || 'User'}:</span>{' '}
                                {m.replyTo.text || m.replyTo.attachmentName || 'Attachment'}
                              </div>
                            )}

                            <div
                              className="px-3 py-2"
                              style={{
                                borderRadius: '18px',
                                backgroundColor: isMine ? 'var(--fb-blue)' : 'var(--fb-surface-alt)',
                                color: isMine ? '#ffffff' : 'var(--fb-text)',
                              }}
                            >
                              {fileUrl && m.attachmentType === 'image' && (
                                <img
                                  src={fileUrl}
                                  alt={m.attachmentName || 'Photo'}
                                  className="img-fluid rounded-3 mb-2 d-block"
                                  style={{ maxHeight: '240px', cursor: 'zoom-in' }}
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
                                  className="d-inline-flex align-items-center gap-1 small text-decoration-underline mb-1"
                                  style={{ color: isMine ? '#ffffff' : 'var(--fb-blue)' }}
                                >
                                  <FileText size={14} />
                                  <span>{m.attachmentName || 'Download file'}</span>
                                </a>
                              )}
                              {m.text && (
                                <div style={{ fontSize: '0.92rem', whiteSpace: 'pre-wrap' }}>
                                  {m.text}
                                </div>
                              )}
                            </div>

                            {/* Reactions Display */}
                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                              <div className={`d-flex gap-1 mt-1 ${isMine ? 'justify-content-end' : ''}`}>
                                {Object.entries(m.reactions).map(([emoji, users]: any) =>
                                  Array.isArray(users) && users.length > 0 ? (
                                    <span
                                      key={emoji}
                                      className="badge rounded-pill border"
                                      style={{
                                        backgroundColor: 'var(--fb-surface)',
                                        color: 'var(--fb-text)',
                                        fontSize: '0.72rem',
                                      }}
                                    >
                                      {emoji} {users.length > 1 ? users.length : ''}
                                    </span>
                                  ) : null,
                                )}
                              </div>
                            )}

                            {/* Message Actions */}
                            <div
                              className={`d-flex align-items-center gap-2 mt-1 ${
                                isMine ? 'justify-content-end' : 'justify-content-start'
                              }`}
                              style={{ fontSize: '0.72rem', color: 'var(--fb-text-muted)' }}
                            >
                              <button
                                type="button"
                                className="btn btn-link btn-sm p-0 text-decoration-none"
                                style={{ color: 'var(--fb-text-muted)' }}
                                onClick={() => setReplyTo(m)}
                                title="Reply"
                              >
                                <CornerUpLeft size={13} />
                              </button>
                              <div className="position-relative">
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-decoration-none"
                                  style={{ color: 'var(--fb-text-muted)' }}
                                  onClick={() => setOpenReactId(openReactId === m.id ? null : m.id)}
                                  title="React"
                                >
                                  <Smile size={13} />
                                </button>
                                {openReactId === m.id && (
                                  <div
                                    className="fb-card position-absolute bottom-100 mb-1 px-2 py-1 d-flex gap-1"
                                    style={{ zIndex: 20, left: isMine ? 'auto' : 0, right: isMine ? 0 : 'auto' }}
                                  >
                                    {REACTION_EMOJIS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        className="btn btn-sm p-0 border-0"
                                        style={{ fontSize: '1rem' }}
                                        onClick={() => handleReact(m.id, emoji)}
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                              {isMine && (
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 text-decoration-none"
                                  style={{ color: 'var(--fb-text-muted)' }}
                                  onClick={() => handleUnsend(m.id)}
                                  title="Unsend"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                              {isMine && m.id === lastReadMineId && (
                                <span className="d-inline-flex align-items-center gap-1">
                                  <Check size={12} /> Seen
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Reply / Attachment Preview Bar */}
              {(replyTo || selectedFile) && (
                <div
                  className="px-3 py-2 border-top d-flex align-items-center justify-content-between small"
                  style={{ borderColor: 'var(--fb-border)', backgroundColor: 'var(--fb-surface-alt)' }}
                >
                  <div className="text-truncate">
                    {replyTo && (
                      <span>
                        Replying to <strong>{replyTo.sender?.name}</strong>:{' '}
                        {replyTo.text || replyTo.attachmentName || 'Attachment'}
                      </span>
                    )}
                    {selectedFile && (
                      <span className="ms-2 fw-semibold">
                        Attached: {selectedFile.name}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm p-0 border-0"
                    style={{ color: 'var(--fb-text-muted)' }}
                    onClick={() => {
                      setReplyTo(null);
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              {/* Instagram DM Pill Composer */}
              <div className="p-3 border-top" style={{ borderColor: 'var(--fb-border)' }}>
                {recording ? (
                  <div
                    className="d-flex align-items-center justify-content-between px-3 py-2 rounded-pill"
                    style={{ backgroundColor: 'var(--fb-surface-alt)' }}
                  >
                    <span className="small fw-semibold text-danger">
                      Recording voice note... {recordSeconds}s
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
                        className="btn btn-sm btn-primary rounded-pill px-3 d-inline-flex align-items-center gap-1"
                        style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                        onClick={() => stopRecording(true)}
                      >
                        <Square size={12} /> Send Voice
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSend}
                    className="d-flex align-items-center gap-2 px-3 py-1 rounded-pill border"
                    style={{ borderColor: 'var(--fb-border)', minHeight: '44px' }}
                  >
                    <button
                      type="button"
                      className="btn btn-sm p-1 border-0"
                      style={{ color: 'var(--fb-text)' }}
                      onClick={startRecording}
                      title="Record voice note"
                    >
                      <Mic size={19} />
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm p-1 border-0"
                      style={{ color: 'var(--fb-text)' }}
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach photo or file"
                    >
                      <Paperclip size={19} />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="d-none"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />

                    <input
                      type="text"
                      className="form-control border-0 shadow-none bg-transparent px-1"
                      style={{ color: 'var(--fb-text)', fontSize: '0.93rem' }}
                      placeholder="Message..."
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        if (socket && activeConv?.otherUser?.id && activeId) {
                          socket.emit('chat:typing', {
                            recipientId: activeConv.otherUser.id,
                            conversationId: activeId,
                          });
                          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                          typingTimeoutRef.current = window.setTimeout(() => {
                            socket.emit('chat:stop_typing', {
                              recipientId: activeConv.otherUser.id,
                              conversationId: activeId,
                            });
                          }, 1500);
                        }
                      }}
                    />

                    <button
                      type="submit"
                      className="btn btn-sm fw-bold border-0 px-2"
                      style={{ color: 'var(--fb-blue)' }}
                      disabled={sending || (!text.trim() && !selectedFile)}
                    >
                      <Send size={18} />
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            /* Instagram DM Iconic Empty State */
            <div className="h-100 d-flex flex-column align-items-center justify-content-center text-center p-4">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center mb-3"
                style={{
                  width: 92,
                  height: 92,
                  border: '2px solid var(--fb-text)',
                  color: 'var(--fb-text)',
                }}
              >
                <MessageCircle size={44} strokeWidth={1.5} />
              </div>
              <h5 className="fw-semibold mb-1">Your messages</h5>
              <p className="small mb-3" style={{ color: 'var(--fb-text-muted)', maxWidth: '320px' }}>
                Send private photos, voice notes, and messages to campus members about lost items or marketplace listings.
              </p>
              <div className="d-flex gap-2">
                <Link
                  to="/"
                  className="btn btn-sm btn-primary rounded-pill px-4 fw-semibold"
                  style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                >
                  Browse Feed
                </Link>
                <Link to="/marketplace" className="btn btn-sm btn-light rounded-pill px-4 fw-semibold">
                  Marketplace
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Image Lightbox */}
      {lightboxImg && (
        <div
          className="ig-confirm-backdrop"
          onClick={() => setLightboxImg(null)}
        >
          <img
            src={lightboxImg}
            alt="Preview"
            className="img-fluid rounded-3 shadow-lg"
            style={{ maxHeight: '88vh', maxWidth: '92vw' }}
          />
        </div>
      )}
    </div>
  );
};

export default Messages;
