import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Grid, MessageCircle, ShoppingBag, Star } from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import UserAvatar from '../components/UserAvatar';

const PublicProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const { isUserOnline } = useSocket();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'posts' | 'marketplace' | 'ratings'>('posts');

  useEffect(() => {
    setLoading(true);
    API.get(`/marketplace/user/${id}/public`)
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleMessage = async () => {
    if (!data?.user?.id) return;
    try {
      const res = await API.post('/messages/start', { recipientId: data.user.id });
      navigate(`/messages?c=${res.data.id}`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not start chat.', 'danger');
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  if (!data?.user) {
    return (
      <div className="container py-5 text-center">
        <h5 className="fw-bold">User not found</h5>
        <Link to="/" className="btn btn-sm btn-primary rounded-pill mt-2">
          Back to Feed
        </Link>
      </div>
    );
  }

  const profileUser = data.user;
  const isMe = currentUser?.id === profileUser.id;
  const allPosts = [
    ...(data.lostItems || []).map((i: any) => ({ ...i, _type: 'lost' })),
    ...(data.foundItems || []).map((i: any) => ({ ...i, _type: 'found' })),
  ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  return (
    <div className="container py-4" style={{ maxWidth: '920px' }}>
      <div className="fb-card p-4 mb-4">
        <div className="row align-items-center g-4">
          <div className="col-auto mx-auto mx-md-0">
            <div className="position-relative d-inline-block">
              <UserAvatar user={profileUser} size={108} fontSize="2.4rem" />
              {isUserOnline(profileUser.id) && (
                <span
                  className="position-absolute bottom-0 end-0 rounded-circle border border-3 border-white"
                  style={{ width: 18, height: 18, backgroundColor: '#31a24c' }}
                  title="Online"
                />
              )}
            </div>
          </div>

          <div className="col text-center text-md-start">
            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-md-start gap-2 mb-2">
              <h3 className="fw-bold mb-0">{profileUser.name}</h3>
              {!isMe && currentUser && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                  style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                  onClick={handleMessage}
                >
                  <MessageCircle size={14} /> Message
                </button>
              )}
              {isMe && (
                <Link to="/profile" className="btn btn-sm btn-light rounded-pill px-3 fw-semibold">
                  Edit My Profile
                </Link>
              )}
            </div>

            <div className="d-flex justify-content-center justify-content-md-start gap-4 mb-2 flex-wrap">
              <span>
                <strong>{allPosts.length}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>reports</span>
              </span>
              <span>
                <strong>{data.stats?.resolvedCount || 0}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>resolved</span>
              </span>
              <span>
                <strong>{data.stats?.marketplaceCount || 0}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>listings</span>
              </span>
              {data.stats?.ratingCount > 0 && (
                <span className="d-inline-flex align-items-center gap-1 text-warning fw-semibold">
                  <Star size={14} fill="currentColor" /> {data.stats.averageRating} ({data.stats.ratingCount})
                </span>
              )}
            </div>

            {profileUser.bio && <div className="small mb-2">{profileUser.bio}</div>}

            {Array.isArray(data.badges) && data.badges.length > 0 && (
              <div className="d-flex flex-wrap gap-1 justify-content-center justify-content-md-start">
                {data.badges.map((b: string) => (
                  <span key={b} className="badge bg-primary-subtle text-primary rounded-pill">
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="d-flex justify-content-center gap-2 border-bottom mb-4 pb-2" style={{ borderColor: 'var(--fb-border)' }}>
        {[
          { key: 'posts', label: 'Posts', icon: <Grid size={15} /> },
          { key: 'marketplace', label: 'Marketplace', icon: <ShoppingBag size={15} /> },
          { key: 'ratings', label: 'Reviews', icon: <Star size={15} /> },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as any)}
            className={`btn btn-sm rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold ${
              activeTab === t.key ? 'btn-primary' : 'btn-light'
            }`}
            style={activeTab === t.key ? { backgroundColor: 'var(--fb-blue)', border: 'none' } : {}}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'posts' && (
        allPosts.length === 0 ? (
          <div className="fb-card p-5 text-center small" style={{ color: 'var(--fb-text-muted)' }}>
            No Lost &amp; Found reports yet.
          </div>
        ) : (
          <div className="row g-3">
            {allPosts.map((item: any) => {
              const img = item.imageUrls?.[0] || item.imageUrl;
              return (
                <div className="col-6 col-md-4" key={`${item._type}-${item.id}`}>
                  <Link to={`/${item._type}/${item.id}`} className="mkt-grid-card">
                    <div className="mkt-square-media mb-2">
                      {img ? (
                        <img
                          src={`http://localhost:3000/uploads/${img.replace(/^\/?uploads\//, '')}`}
                          alt={item.title}
                          className="w-100 h-100 object-fit-cover"
                        />
                      ) : (
                        <div className="w-100 h-100 d-flex align-items-center justify-content-center small" style={{ color: 'var(--fb-text-muted)' }}>
                          No photo
                        </div>
                      )}
                      <span
                        className={`badge position-absolute top-0 start-0 m-2 rounded-pill ${
                          item._type === 'lost' ? 'bg-danger' : 'bg-success'
                        }`}
                      >
                        {item._type}
                      </span>
                    </div>
                    <div className="small fw-semibold text-truncate">{item.title}</div>
                  </Link>
                </div>
              );
            })}
          </div>
        )
      )}

      {activeTab === 'marketplace' && (
        (data.marketplaceItems || []).length === 0 ? (
          <div className="fb-card p-5 text-center small" style={{ color: 'var(--fb-text-muted)' }}>
            No marketplace listings yet.
          </div>
        ) : (
          <div className="row g-3">
            {data.marketplaceItems.map((m: any) => (
              <div className="col-6 col-md-4" key={m.id}>
                <Link to={`/marketplace/${m.id}`} className="mkt-grid-card">
                  <div className="mkt-square-media mb-2">
                    {m.imageUrl ? (
                      <img src={`http://localhost:3000${m.imageUrl}`} alt={m.title} className="w-100 h-100 object-fit-cover" />
                    ) : (
                      <div className="w-100 h-100 d-flex align-items-center justify-content-center" style={{ color: 'var(--fb-text-muted)' }}>
                        <ShoppingBag size={28} />
                      </div>
                    )}
                  </div>
                  <div className="fw-bold small">
                    {m.price !== null && m.price !== undefined ? `PKR ${m.price.toLocaleString()}` : 'Open Budget'}
                  </div>
                  <div className="small text-truncate">{m.title}</div>
                </Link>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'ratings' && (
        <div className="fb-card p-3">
          {(data.ratings || []).length === 0 ? (
            <div className="text-center py-4 small" style={{ color: 'var(--fb-text-muted)' }}>
              No marketplace reviews yet.
            </div>
          ) : (
            data.ratings.map((r: any) => (
              <div key={r.id} className="py-2 border-bottom" style={{ borderColor: 'var(--fb-border)' }}>
                <div className="d-flex justify-content-between align-items-center">
                  <span className="fw-semibold small">{r.rater?.name || 'Campus User'}</span>
                  <span className="text-warning small fw-bold">
                    {'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}
                  </span>
                </div>
                {r.comment && <div className="small mt-1">{r.comment}</div>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default PublicProfile;
