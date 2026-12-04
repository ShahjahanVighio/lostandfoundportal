import { useState, useEffect } from 'react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import { useConfirm } from '../context/ConfirmContext';
import UserAvatar from './UserAvatar';

interface Props {
  itemId: number;
  itemType: 'lost' | 'found' | 'marketplace';
  itemOwnerId?: number;
}

function formatCommentTime(dateString?: string): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface CommentNodeProps {
  comment: any;
  itemOwnerId?: number;
  currentUser: any;
  replyingToId: number | null;
  replyText: string;
  submitting: boolean;
  onStartReply: (commentId: number | null) => void;
  onReplyTextChange: (val: string) => void;
  onSubmitReply: (e: React.FormEvent, parentId: number) => void;
  onDelete: (commentId: number) => void;
  depth?: number;
}

const CommentNode = ({
  comment,
  itemOwnerId,
  currentUser,
  replyingToId,
  replyText,
  submitting,
  onStartReply,
  onReplyTextChange,
  onSubmitReply,
  onDelete,
  depth = 0,
}: CommentNodeProps) => {
  const [showReplies, setShowReplies] = useState(true);
  const replies = comment.replies || [];
  const canDelete =
    currentUser?.id === comment.user?.id || currentUser?.role === 'admin';
  const isAuthor = itemOwnerId && comment.user?.id === itemOwnerId;

  return (
    <div className={depth === 0 ? 'mb-3' : 'mt-2'}>
      <div className="d-flex align-items-start gap-2">
        <UserAvatar
          user={comment.user}
          size={depth === 0 ? 36 : 28}
          fontSize={depth === 0 ? '0.9rem' : '0.75rem'}
        />

        <div className="flex-grow-1">
          <div
            className="bg-white border-0 shadow-sm px-3 py-2"
            style={{ borderRadius: '16px', display: 'inline-block', maxWidth: '100%' }}
          >
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <strong className="small text-dark">
                {comment.user?.name || 'User'}
              </strong>
              {isAuthor && (
                <span
                  className="badge bg-primary-subtle text-primary rounded-pill"
                  style={{ fontSize: '0.65rem' }}
                >
                  Author
                </span>
              )}
            </div>
            <p className="mb-0 small text-dark" style={{ whiteSpace: 'pre-wrap' }}>
              {comment.text}
            </p>
          </div>

          {/* Action bar: Time • Reply • Delete */}
          <div className="d-flex align-items-center gap-3 mt-1 ps-2" style={{ fontSize: '0.75rem' }}>
            <span
              className="text-muted"
              title={comment.createdAt ? new Date(comment.createdAt).toLocaleString() : ''}
            >
              {formatCommentTime(comment.createdAt)}
            </span>

            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none fw-bold text-secondary"
              style={{ fontSize: '0.75rem' }}
              onClick={() =>
                onStartReply(replyingToId === comment.id ? null : comment.id)
              }
            >
              Reply
            </button>

            {canDelete && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none text-danger"
                style={{ fontSize: '0.75rem' }}
                onClick={() => onDelete(comment.id)}
              >
                Delete
              </button>
            )}

            {replies.length > 0 && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none text-primary"
                style={{ fontSize: '0.75rem' }}
                onClick={() => setShowReplies((prev) => !prev)}
              >
                {showReplies
                  ? `Hide ${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`
                  : `View ${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`}
              </button>
            )}
          </div>

          {/* Inline Reply Form */}
          {replyingToId === comment.id && (
            <form
              onSubmit={(e) => onSubmitReply(e, comment.id)}
              className="mt-2 d-flex gap-2"
            >
              <input
                type="text"
                className="form-control form-control-sm rounded-pill px-3"
                value={replyText}
                onChange={(e) => onReplyTextChange(e.target.value)}
                placeholder={`Reply to ${comment.user?.name || 'User'}...`}
                autoFocus
                required
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary btn-sm rounded-pill px-3"
              >
                Reply
              </button>
              <button
                type="button"
                className="btn btn-light btn-sm rounded-pill px-3"
                onClick={() => onStartReply(null)}
              >
                Cancel
              </button>
            </form>
          )}

          {/* Nested Replies */}
          {showReplies && replies.length > 0 && (
            <div className="border-start border-2 ps-3 mt-2">
              {replies.map((reply: any) => (
                <CommentNode
                  key={reply.id}
                  comment={reply}
                  itemOwnerId={itemOwnerId}
                  currentUser={currentUser}
                  replyingToId={replyingToId}
                  replyText={replyText}
                  submitting={submitting}
                  onStartReply={onStartReply}
                  onReplyTextChange={onReplyTextChange}
                  onSubmitReply={onSubmitReply}
                  onDelete={onDelete}
                  depth={depth + 1}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Comments = ({ itemId, itemType, itemOwnerId }: Props) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { socket } = useSocket();
  const confirm = useConfirm();
  const [comments, setComments] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchComments = async () => {
    try {
      const res = await API.get(`/comments/${itemType}/${itemId}`);
      setComments(res.data.data || res.data || []);
    } catch (err) {
      console.error('Comments fetch error', err);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [itemId, itemType]);

  useEffect(() => {
    if (!socket) return;
    const handleCommentUpdate = (payload: { itemType?: string; itemId?: number }) => {
      if (payload?.itemType === itemType && Number(payload?.itemId) === Number(itemId)) {
        fetchComments();
      }
    };
    socket.on('comment:update', handleCommentUpdate);
    return () => {
      socket.off('comment:update', handleCommentUpdate);
    };
  }, [socket, itemId, itemType]);

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      setSubmitting(true);
      await API.post('/comments', { text: text.trim(), itemId, itemType });
      setText('');
      showToast('Comment posted', 'success');
      fetchComments();
    } catch {
      showToast('Error posting comment', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent, parentId: number) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    try {
      setSubmitting(true);
      await API.post('/comments', {
        text: replyText.trim(),
        itemId,
        itemType,
        parentId,
      });
      setReplyText('');
      setReplyingToId(null);
      showToast('Reply posted', 'success');
      fetchComments();
    } catch {
      showToast('Error posting reply', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: number) => {
    const ok = await confirm({
      title: 'Delete comment?',
      message: 'This comment and any replies will be permanently removed.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await API.delete(`/comments/${commentId}`);
      showToast('Comment deleted', 'info');
      fetchComments();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not delete comment', 'danger');
    }
  };

  return (
    <div className="p-3 bg-light rounded-4 border">
      <form onSubmit={postComment} className="mb-4">
        <div className="input-group">
          <input
            className="form-control rounded-start-pill ps-3 border-0 shadow-sm"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment..."
            required
          />
          <button
            disabled={submitting}
            className="btn btn-primary rounded-end-pill px-4 fw-bold"
          >
            Post
          </button>
        </div>
      </form>

      {comments.length > 0 ? (
        comments.map((c: any) => (
          <CommentNode
            key={c.id}
            comment={c}
            itemOwnerId={itemOwnerId}
            currentUser={user}
            replyingToId={replyingToId}
            replyText={replyText}
            submitting={submitting}
            onStartReply={(id) => {
              setReplyingToId(id);
              setReplyText('');
            }}
            onReplyTextChange={setReplyText}
            onSubmitReply={handleSubmitReply}
            onDelete={handleDelete}
          />
        ))
      ) : (
        <p className="text-muted small text-center mb-0 py-2">
          No comments yet. Start the discussion!
        </p>
      )}
    </div>
  );
};

export default Comments;
