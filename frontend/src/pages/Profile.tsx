import { useEffect, useState } from 'react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Link } from 'react-router-dom';
import EditItemModal from '../components/EditItemModal';
import UserAvatar from '../components/UserAvatar';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [myLost, setMyLost] = useState<any[]>([]);
  const [myFound, setMyFound] = useState<any[]>([]);
  const [myClaims, setMyClaims] = useState<any[]>([]);
  const [myBookmarks, setMyBookmarks] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'reports' | 'claims' | 'saved'>('reports');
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
      const [lostRes, foundRes, claimsRes, bookmarksRes, meRes] = await Promise.all([
        API.get(`/lost/user/${user.id}`),
        API.get(`/found/user/${user.id}`),
        API.get('/claims/my').catch(() => ({ data: [] })),
        API.get('/bookmarks/my').catch(() => ({ data: [] })),
        API.get('/auth/me').catch(() => ({ data: null })),
      ]);

      setMyLost(lostRes.data.data || lostRes.data || []);
      setMyFound(foundRes.data.data || foundRes.data || []);
      setMyClaims(Array.isArray(claimsRes.data) ? claimsRes.data : claimsRes.data?.data || []);
      setMyBookmarks(Array.isArray(bookmarksRes.data) ? bookmarksRes.data : []);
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

  const deleteItem = async (type: 'lost' | 'found', id: number) => {
    if (window.confirm('🗑️ Are you sure you want to remove this report?')) {
      try {
        await API.delete(`/${type}/${id}`);
        showToast('Report deleted', 'info');
        fetchMyItems();
      } catch (err: any) {
        showToast(err.response?.data?.message || 'Delete failed!', 'danger');
      }
    }
  };

  if (loading)
    return (
      <div className="text-center mt-5 py-5">
        <div className="spinner-grow text-primary"></div>
        <p className="mt-3 text-muted">Loading your activity...</p>
      </div>
    );

  return (
    <div className="min-vh-100 bg-light py-5">
      <div className="container">
        <div className="row g-4">
          {/* --- Profile Sidebar --- */}
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm p-4 text-center overflow-hidden" style={{ borderRadius: '24px' }}>
              <div
                className="position-absolute top-0 start-0 w-100"
                style={{
                  height: '80px',
                  background: 'linear-gradient(to right, #00d4ff, #0072ff)',
                  opacity: 0.1,
                }}
              ></div>

              <div className="mt-4 mb-3 position-relative d-inline-block mx-auto">
                <UserAvatar
                  user={user}
                  size={100}
                  fontSize="2.5rem"
                  className="shadow-lg border border-4 border-white mx-auto"
                />
                <label
                  htmlFor="avatar-upload"
                  className="btn btn-sm btn-dark rounded-pill position-absolute bottom-0 end-0 shadow-sm"
                  style={{ fontSize: '0.7rem', cursor: 'pointer' }}
                  title="Upload Profile Picture"
                >
                  📷
                </label>
                <input
                  id="avatar-upload"
                  type="file"
                  className="d-none"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                />
              </div>

              <h4 className="fw-bold text-dark mb-1">{user?.name || 'User'}</h4>
              <p className="text-muted small mb-2">{user?.email}</p>
              {user?.phone && <p className="text-muted small mb-2">📞 {user.phone}</p>}
              {user?.bio && <p className="text-secondary small mb-3 px-2">{user.bio}</p>}

              <div className="d-flex justify-content-center gap-2 mb-3">
                <span
                  className="badge rounded-pill bg-dark px-3 py-2 text-uppercase"
                  style={{ fontSize: '0.7rem', letterSpacing: '1px' }}
                >
                  {user?.role || 'Member'} Account
                </span>
              </div>

              <button
                type="button"
                onClick={() => setEditingProfile(true)}
                className="btn btn-outline-dark btn-sm rounded-pill px-4 mb-4"
              >
                Edit Profile
              </button>

              <div className="row g-2 border-top pt-4">
                <div className="col-4">
                  <div className="p-2 bg-light rounded-3">
                    <h5 className="fw-bold mb-0">{myLost.length}</h5>
                    <small className="text-muted">Lost</small>
                  </div>
                </div>
                <div className="col-4">
                  <div className="p-2 bg-light rounded-3">
                    <h5 className="fw-bold mb-0">{myFound.length}</h5>
                    <small className="text-muted">Found</small>
                  </div>
                </div>
                <div className="col-4">
                  <div className="p-2 bg-light rounded-3">
                    <h5 className="fw-bold mb-0">{myBookmarks.length}</h5>
                    <small className="text-muted">Saved</small>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* --- Activity Section --- */}
          <div className="col-lg-8">
            <div className="d-flex justify-content-between align-items-center mb-4 ps-2 flex-wrap gap-2">
              <h3 className="fw-bold m-0 text-dark">My Activity</h3>
              <div className="btn-group bg-white p-1 rounded-pill shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className={`btn btn-sm rounded-pill px-3 fw-bold ${
                    activeTab === 'reports' ? 'btn-dark' : 'btn-light'
                  }`}
                >
                  My Reports ({myLost.length + myFound.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('claims')}
                  className={`btn btn-sm rounded-pill px-3 fw-bold ${
                    activeTab === 'claims' ? 'btn-dark' : 'btn-light'
                  }`}
                >
                  My Claims ({myClaims.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('saved')}
                  className={`btn btn-sm rounded-pill px-3 fw-bold ${
                    activeTab === 'saved' ? 'btn-dark' : 'btn-light'
                  }`}
                >
                  Saved ({myBookmarks.length})
                </button>
              </div>
            </div>

            {activeTab === 'claims' ? (
              <div>
                <h6 className="text-primary fw-bold text-uppercase small mb-3">📋 Claims I Submitted</h6>
                {myClaims.length > 0 ? (
                  myClaims.map((claim) => (
                    <div key={claim.id} className="card border-0 shadow-sm mb-3 p-3" style={{ borderRadius: '16px' }}>
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <h6 className="fw-bold mb-1 text-dark text-capitalize">{claim.itemTitle}</h6>
                            <span
                              className={`badge rounded-pill ${
                                claim.status === 'approved'
                                  ? 'bg-success'
                                  : claim.status === 'rejected'
                                  ? 'bg-danger'
                                  : 'bg-warning text-dark'
                              }`}
                            >
                              {claim.status.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-muted small mb-0">
                            Type: {claim.itemType.toUpperCase()} • OTP: <strong className="text-dark">{claim.otp}</strong> •{' '}
                            {new Date(claim.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Link to={`/${claim.itemType}/${claim.itemId}`} className="btn btn-light btn-sm rounded-pill px-3">
                          View Item
                        </Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center bg-white rounded-4 shadow-sm text-muted">No claims submitted yet.</div>
                )}
              </div>
            ) : activeTab === 'saved' ? (
              <div>
                <h6 className="text-warning fw-bold text-uppercase small mb-3">★ Saved Items</h6>
                {myBookmarks.length > 0 ? (
                  myBookmarks.map((b) => (
                    <div key={b.bookmarkId} className="card border-0 shadow-sm mb-3 p-3" style={{ borderRadius: '16px' }}>
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <span
                              className={`badge rounded-pill ${
                                b.itemType === 'lost' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'
                              }`}
                            >
                              {b.itemType.toUpperCase()}
                            </span>
                            <h6 className="fw-bold mb-0 text-dark text-capitalize">{b.item?.title}</h6>
                          </div>
                          <p className="text-muted small mb-0 mt-1">📍 {b.item?.location}</p>
                        </div>
                        <Link to={`/${b.itemType}/${b.itemId}`} className="btn btn-dark btn-sm rounded-pill px-3">
                          Open
                        </Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center bg-white rounded-4 shadow-sm text-muted">
                    No saved items yet. Click "☆ Save Item" on any post to bookmark it.
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Lost Items List */}
                <div className="mb-5">
                  <h6 className="text-danger fw-bold text-uppercase small mb-3">🔴 My Lost Item Reports</h6>
                  {myLost.length > 0 ? (
                    myLost.map((item) => (
                      <div key={item.id} className="card border-0 shadow-sm mb-3 p-3" style={{ borderRadius: '16px' }}>
                        <div className="d-flex align-items-center">
                          <div className="bg-danger-subtle rounded-3 p-3 me-3 text-danger d-none d-sm-block">📢</div>
                          <div className="flex-grow-1">
                            <div className="d-flex align-items-center gap-2">
                              <h6 className="fw-bold mb-1 text-dark text-capitalize">{item.title}</h6>
                              {item.status === 'resolved' && <span className="badge bg-success small">Recovered</span>}
                            </div>
                            <p className="text-muted small mb-0">
                              📍 {item.location} • {new Date(item.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="d-flex gap-2">
                            <Link to={`/lost/${item.id}`} className="btn btn-light btn-sm rounded-pill px-3">
                              View
                            </Link>
                            {item.status !== 'resolved' && (
                              <button
                                onClick={() => setEditingItem({ item, type: 'lost' })}
                                className="btn btn-outline-dark btn-sm rounded-pill px-3"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              onClick={() => deleteItem('lost', item.id)}
                              className="btn btn-outline-danger btn-sm rounded-pill px-3 border-0"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center bg-white rounded-4 shadow-sm text-muted">No lost reports found.</div>
                  )}
                </div>

                {/* Found Items List */}
                <div>
                  <h6 className="text-success fw-bold text-uppercase small mb-3">🟢 My Found Item Reports</h6>
                  {myFound.length > 0 ? (
                    myFound.map((item) => (
                      <div key={item.id} className="card border-0 shadow-sm mb-3 p-3" style={{ borderRadius: '16px' }}>
                        <div className="d-flex align-items-center">
                          <div className="bg-success-subtle rounded-3 p-3 me-3 text-success d-none d-sm-block">🎁</div>
                          <div className="flex-grow-1">
                            <div className="d-flex align-items-center gap-2">
                              <h6 className="fw-bold mb-1 text-dark text-capitalize">{item.title}</h6>
                              {item.status === 'resolved' && <span className="badge bg-success small">Claimed</span>}
                            </div>
                            <p className="text-muted small mb-0">
                              📍 {item.location} • {new Date(item.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="d-flex gap-2">
                            <Link to={`/found/${item.id}`} className="btn btn-light btn-sm rounded-pill px-3">
                              View
                            </Link>
                            {item.status !== 'resolved' && (
                              <button
                                onClick={() => setEditingItem({ item, type: 'found' })}
                                className="btn btn-outline-dark btn-sm rounded-pill px-3"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              onClick={() => deleteItem('found', item.id)}
                              className="btn btn-outline-danger btn-sm rounded-pill px-3 border-0"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center bg-white rounded-4 shadow-sm text-muted">No found reports found.</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {editingItem && (
        <EditItemModal
          item={editingItem.item}
          type={editingItem.type}
          onClose={() => setEditingItem(null)}
          onSaved={fetchMyItems}
        />
      )}

      {editingProfile && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">Edit Profile</h5>
                <button type="button" className="btn-close" onClick={() => setEditingProfile(false)}></button>
              </div>
              <form onSubmit={handleProfileSave}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Phone (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      placeholder="e.g. +92 300 1234567"
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-bold">Bio (optional)</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      placeholder="Department, semester, or preferred pickup info..."
                    />
                  </div>
                </div>
                <div className="modal-footer border-0 pt-0">
                  <button
                    type="button"
                    className="btn btn-light rounded-pill px-4"
                    onClick={() => setEditingProfile(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="btn btn-dark rounded-pill px-4"
                  >
                    {savingProfile ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
