import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Camera,
  CheckCircle2,
  Edit3,
  Grid,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import EditItemModal from '../components/EditItemModal';
import UserAvatar from '../components/UserAvatar';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [myLost, setMyLost] = useState<any[]>([]);
  const [myFound, setMyFound] = useState<any[]>([]);
  const [myMarketplace, setMyMarketplace] = useState<any[]>([]);
  const [myClaims, setMyClaims] = useState<any[]>([]);
  const [myBookmarks, setMyBookmarks] = useState<any[]>([]);
  const [watchlist, setWatchlist] = useState<any[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const [alertForm, setAlertForm] = useState({ keyword: '', category: 'All', location: '' });
  const [activeTab, setActiveTab] = useState<
    'reports' | 'marketplace' | 'claims' | 'saved' | 'watchlist'
  >('reports');
  const [editingItem, setEditingItem] = useState<{ item: any; type: 'lost' | 'found' } | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    phone: user?.phone || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchMyItems = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      const [lostRes, foundRes, mktRes, claimsRes, bookmarksRes, meRes, watchRes, badgeRes] =
        await Promise.all([
          API.get(`/lost/user/${user.id}`),
          API.get(`/found/user/${user.id}`),
          API.get('/marketplace/my-listings').catch(() => ({ data: [] })),
          API.get('/claims/my').catch(() => ({ data: [] })),
          API.get('/bookmarks/my').catch(() => ({ data: [] })),
          API.get('/auth/me').catch(() => ({ data: null })),
          API.get('/watchlist/my').catch(() => ({ data: [] })),
          API.get('/auth/me/badges').catch(() => ({ data: { badges: [] } })),
        ]);

      setMyLost(lostRes.data.data || lostRes.data || []);
      setMyFound(foundRes.data.data || foundRes.data || []);
      setMyMarketplace(Array.isArray(mktRes.data) ? mktRes.data : []);
      setMyClaims(Array.isArray(claimsRes.data) ? claimsRes.data : claimsRes.data?.data || []);
      setMyBookmarks(Array.isArray(bookmarksRes.data) ? bookmarksRes.data : []);
      setWatchlist(Array.isArray(watchRes.data) ? watchRes.data : []);
      setBadges(badgeRes.data?.badges || []);
      if (meRes.data) {
        updateUser(meRes.data);
        setProfileForm({
          name: meRes.data.name || '',
          bio: meRes.data.bio || '',
          phone: meRes.data.phone || '',
        });
      }
    } catch (err) {
      console.error('Profile fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchMyItems();
    }
  }, [user?.id]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      const res = await API.patch('/auth/me', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(res.data);
      showToast('Profile picture updated!', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to upload avatar', 'danger');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      const res = await API.patch('/auth/me', profileForm);
      updateUser(res.data);
      setEditingProfile(false);
      showToast('Profile updated!', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update profile', 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await API.post('/watchlist', {
        keyword: alertForm.keyword,
        category: alertForm.category === 'All' ? '' : alertForm.category,
        location: alertForm.location,
      });
      setAlertForm({ keyword: '', category: 'All', location: '' });
      showToast('Watchlist alert added!', 'success');
      fetchMyItems();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not add alert', 'danger');
    }
  };

  const handleDeleteAlert = async (id: number) => {
    try {
      await API.delete(`/watchlist/${id}`);
      showToast('Alert removed', 'info');
      fetchMyItems();
    } catch {
      showToast('Could not remove alert', 'danger');
    }
  };

  const deleteItem = async (type: 'lost' | 'found', id: number) => {
    const ok = await confirm({
      title: 'Delete report?',
      message: 'Are you sure you want to remove this report? This action cannot be undone.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (ok) {
      try {
        await API.delete(`/${type}/${id}`);
        showToast('Report deleted', 'info');
        fetchMyItems();
      } catch (err: any) {
        showToast(err.response?.data?.message || 'Delete failed!', 'danger');
      }
    }
  };

  if (loading) {
    return (
      <div className="text-center mt-5 py-5">
        <div className="spinner-border text-primary" />
        <p className="mt-3 small" style={{ color: 'var(--fb-text-muted)' }}>
          Loading profile...
        </p>
      </div>
    );
  }

  const allReports = [
    ...myLost.map((i) => ({ ...i, _type: 'lost' as const })),
    ...myFound.map((i) => ({ ...i, _type: 'found' as const })),
  ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  const resolvedCount = allReports.filter((i) => i.status === 'resolved').length;

  return (
    <div className="container py-4" style={{ maxWidth: '940px' }}>
      {/* Instagram-style Profile Header */}
      <div className="fb-card p-4 mb-4">
        <div className="row align-items-center g-4">
          <div className="col-auto mx-auto mx-md-0">
            <div className="position-relative d-inline-block">
              <UserAvatar user={user} size={110} fontSize="2.5rem" />
              <label
                htmlFor="avatar-upload"
                className="fb-icon-circle position-absolute bottom-0 end-0 shadow-sm"
                style={{ cursor: 'pointer', width: 32, height: 32 }}
                title="Change profile photo"
              >
                <Camera size={15} />
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="d-none"
                onChange={handleAvatarUpload}
              />
            </div>
          </div>

          <div className="col text-center text-md-start">
            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-md-start gap-2 mb-2">
              <h3 className="fw-bold mb-0">{user?.name}</h3>
              <button
                type="button"
                className="btn btn-sm btn-light rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                onClick={() => setEditingProfile((p) => !p)}
              >
                <Edit3 size={14} /> Edit Profile
              </button>
            </div>

            <div className="d-flex justify-content-center justify-content-md-start gap-4 mb-2">
              <span>
                <strong>{allReports.length}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>reports</span>
              </span>
              <span>
                <strong>{resolvedCount}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>resolved</span>
              </span>
              <span>
                <strong>{myMarketplace.length}</strong>{' '}
                <span className="small" style={{ color: 'var(--fb-text-muted)' }}>listings</span>
              </span>
            </div>

            <div className="small mb-1" style={{ color: 'var(--fb-text-muted)' }}>
              {user?.email} {user?.phone ? `• ${user.phone}` : ''}
            </div>
            {user?.bio && <div className="small">{user.bio}</div>}

            {badges.length > 0 && (
              <div className="d-flex flex-wrap gap-1 mt-2 justify-content-center justify-content-md-start">
                {badges.map((b) => (
                  <span key={b} className="badge bg-primary-subtle text-primary rounded-pill">
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {editingProfile && (
          <form onSubmit={handleProfileSave} className="mt-4 pt-3 border-top" style={{ borderColor: 'var(--fb-border)' }}>
            <div className="row g-2">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Name</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Phone</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Bio</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-2 d-flex gap-2">
              <button type="submit" className="btn btn-sm btn-primary rounded-pill px-3" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save'}
              </button>
              <button type="button" className="btn btn-sm btn-light rounded-pill px-3" onClick={() => setEditingProfile(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Instagram-style Tab Bar */}
      <div className="d-flex justify-content-center gap-2 border-bottom mb-4 pb-2 flex-wrap" style={{ borderColor: 'var(--fb-border)' }}>
        {[
          { key: 'reports', label: 'Posts', icon: <Grid size={15} /> },
          { key: 'marketplace', label: 'Marketplace', icon: <ShoppingBag size={15} /> },
          { key: 'claims', label: 'Claims', icon: <CheckCircle2 size={15} /> },
          { key: 'saved', label: 'Saved', icon: <Bookmark size={15} /> },
          { key: 'watchlist', label: 'Watchlist', icon: <Bell size={15} /> },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`btn btn-sm rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold ${
              activeTab === tab.key ? 'btn-primary' : 'btn-light'
            }`}
            style={activeTab === tab.key ? { backgroundColor: 'var(--fb-blue)', border: 'none' } : {}}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'reports' && (
        allReports.length === 0 ? (
          <div className="fb-card p-5 text-center">
            <p className="mb-2" style={{ color: 'var(--fb-text-muted)' }}>No lost or found reports yet.</p>
            <Link to="/post-lost" className="btn btn-sm btn-primary rounded-pill px-4">
              Create Post
            </Link>
          </div>
        ) : (
          <div className="row g-3">
            {allReports.map((item) => {
              const img = item.imageUrls?.[0] || item.imageUrl;
              return (
                <div className="col-6 col-md-4" key={`${item._type}-${item.id}`}>
                  <div className="fb-card overflow-hidden h-100 d-flex flex-column">
                    <Link to={`/${item._type}/${item.id}`} className="mkt-square-media border-0 rounded-0 d-block">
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
                    </Link>
                    <div className="p-2 d-flex justify-content-between align-items-center gap-1">
                      <Link to={`/${item._type}/${item.id}`} className="small fw-semibold text-truncate text-decoration-none" style={{ color: 'var(--fb-text)' }}>
                        {item.title}
                      </Link>
                      <div className="d-flex gap-1 flex-shrink-0">
                        <button
                          type="button"
                          className="btn btn-sm btn-light p-1"
                          onClick={() => setEditingItem({ item, type: item._type })}
                          title="Edit"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-light text-danger p-1"
                          onClick={() => deleteItem(item._type, item.id)}
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {activeTab === 'marketplace' && (
        myMarketplace.length === 0 ? (
          <div className="fb-card p-5 text-center">
            <p className="mb-2" style={{ color: 'var(--fb-text-muted)' }}>No marketplace listings yet.</p>
            <Link to="/post-marketplace" className="btn btn-sm btn-primary rounded-pill px-4">
              Post Listing
            </Link>
          </div>
        ) : (
          <div className="row g-3">
            {myMarketplace.map((m) => (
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
                    <span className="badge bg-dark bg-opacity-75 position-absolute top-0 start-0 m-2 rounded-pill text-capitalize">
                      {m.status}
                    </span>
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

      {activeTab === 'claims' && (
        <div className="fb-card p-3">
          {myClaims.length === 0 ? (
            <div className="text-center py-4 small" style={{ color: 'var(--fb-text-muted)' }}>
              No claims submitted yet.
            </div>
          ) : (
            myClaims.map((c: any) => (
              <div key={c.id} className="d-flex justify-content-between align-items-center py-2 border-bottom" style={{ borderColor: 'var(--fb-border)' }}>
                <div>
                  <div className="fw-semibold small">{c.itemTitle || `${c.itemType} #${c.itemId}`}</div>
                  <div className="small" style={{ color: 'var(--fb-text-muted)' }}>Status: {c.status}</div>
                </div>
                <Link to={`/${c.itemType}/${c.itemId}`} className="btn btn-sm btn-light rounded-pill">
                  View
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="fb-card p-3">
          {myBookmarks.length === 0 ? (
            <div className="text-center py-4 small" style={{ color: 'var(--fb-text-muted)' }}>
              No saved items yet.
            </div>
          ) : (
            myBookmarks.map((b: any) => (
              <div key={b.id} className="d-flex justify-content-between align-items-center py-2 border-bottom" style={{ borderColor: 'var(--fb-border)' }}>
                <Link to={`/${b.itemType}/${b.itemId}`} className="fw-semibold small text-decoration-none" style={{ color: 'var(--fb-text)' }}>
                  {b.item?.title || `${b.itemType} #${b.itemId}`}
                </Link>
                <span className="badge bg-light text-dark text-uppercase">{b.itemType}</span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'watchlist' && (
        <div className="fb-card p-3">
          <form onSubmit={handleAddAlert} className="row g-2 mb-3">
            <div className="col-md-4">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Keyword (e.g. AirPods)"
                value={alertForm.keyword}
                onChange={(e) => setAlertForm({ ...alertForm, keyword: e.target.value })}
                required
              />
            </div>
            <div className="col-md-3">
              <select
                className="form-select form-select-sm"
                value={alertForm.category}
                onChange={(e) => setAlertForm({ ...alertForm, category: e.target.value })}
              >
                <option value="All">All Categories</option>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <select
                className="form-select form-select-sm"
                value={alertForm.location}
                onChange={(e) => setAlertForm({ ...alertForm, location: e.target.value })}
              >
                <option value="">Any Location</option>
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>
            <div className="col-md-2 d-grid">
              <button type="submit" className="btn btn-sm btn-primary">Add Alert</button>
            </div>
          </form>

          {watchlist.length === 0 ? (
            <div className="text-center py-3 small" style={{ color: 'var(--fb-text-muted)' }}>
              No watchlist alerts yet.
            </div>
          ) : (
            watchlist.map((w: any) => (
              <div key={w.id} className="d-flex justify-content-between align-items-center py-2 border-bottom" style={{ borderColor: 'var(--fb-border)' }}>
                <div className="small">
                  <strong>{w.keyword}</strong> {w.category ? `• ${w.category}` : ''} {w.location ? `• ${w.location}` : ''}
                </div>
                <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => handleDeleteAlert(w.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {editingItem && (
        <EditItemModal
          item={editingItem.item}
          type={editingItem.type}
          onClose={() => setEditingItem(null)}
          onSaved={() => {
            setEditingItem(null);
            fetchMyItems();
          }}
        />
      )}
    </div>
  );
};

export default Profile;
