import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import Comments from '../components/Comments';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import EditItemModal from '../components/EditItemModal';
import UserAvatar from '../components/UserAvatar';
import QRCode from 'qrcode';

const ItemDetails = () => {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [item, setItem] = useState<any>(null);
  const [myClaim, setMyClaim] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [prediction, setPrediction] = useState<any>(null);
  const [pickupSlot, setPickupSlot] = useState<any>(null);
  const [slotForm, setSlotForm] = useState({
    deskName: 'Main Gate Security Desk',
    startTime: '',
    endTime: '',
  });
  const [bookmarked, setBookmarked] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('Spam or fake post');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [thankYouInput, setThankYouInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);

  const fetchDetails = async () => {
    try {
      const [itemRes, claimRes, matchRes, bookmarkRes, predRes] = await Promise.all([
        API.get(`/${type}/${id}`),
        API.get(`/claims/my/${type}/${id}`).catch(() => ({ data: null })),
        API.get(`/${type}/${id}/matches`).catch(() => ({ data: [] })),
        API.get(`/bookmarks/check/${type}/${id}`).catch(() => ({ data: { bookmarked: false } })),
        API.get(`/${type}/${id}/prediction`).catch(() => ({ data: null })),
      ]);
      const loadedClaim = claimRes.data?.data || claimRes.data || null;
      setItem(itemRes.data.data || itemRes.data);
      setMyClaim(loadedClaim);
      setMatches(Array.isArray(matchRes.data) ? matchRes.data : matchRes.data?.data || []);
      setBookmarked(Boolean(bookmarkRes.data?.bookmarked));
      setPrediction(predRes.data || null);

      if (loadedClaim?.id) {
        const slotRes = await API.get(`/pickup-slots/claim/${loadedClaim.id}`).catch(() => ({ data: null }));
        setPickupSlot(slotRes.data || null);
        if (loadedClaim.status === 'approved') {
          const chatRes = await API.get(`/chat/${loadedClaim.id}`).catch(() => ({ data: [] }));
          setChatMessages(Array.isArray(chatRes.data) ? chatRes.data : []);
        }
      }
    } catch (err) {
      console.error('Error fetching details', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id, type]);

  const isOwnerOrAdmin =
    Boolean(user?.id && item?.createdBy?.id === user.id) || user?.role === 'admin';

  const handleStatusUpdate = async () => {
    const actionText = type === 'lost' ? 'found' : 'claimed';
    const ok = await confirm({
      title: `Mark item as ${actionText}?`,
      message: `Are you sure you want to mark this item as ${actionText}?`,
      confirmText: `Mark as ${actionText}`,
      variant: 'primary',
    });
    if (!ok) return;

    try {
      setSubmitting(true);
      await API.patch(`/${type}/${id}/status`, { status: 'resolved' });
      showToast(`Item marked as ${actionText}!`, 'success');
      fetchDetails();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error updating status.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateClaim = async () => {
    try {
      setSubmitting(true);
      const res = await API.post('/claims', {
        itemId: Number(id),
        itemType: type,
      });
      setMyClaim(res.data);
      showToast('Claim submitted! Share your OTP with an admin.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not submit claim.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBookmark = async () => {
    try {
      const res = await API.post('/bookmarks/toggle', {
        itemType: type,
        itemId: Number(id),
      });
      setBookmarked(Boolean(res.data?.bookmarked));
      showToast(
        res.data?.bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks',
        'info',
      );
    } catch {
      showToast('Could not update bookmark', 'danger');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link copied to clipboard!', 'success');
    } catch {
      showToast('Could not copy link', 'danger');
    }
  };

  const handleBookPickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myClaim?.id) return;
    try {
      setSubmitting(true);
      const res = await API.post('/pickup-slots', {
        claimId: myClaim.id,
        deskName: slotForm.deskName,
        startTime: new Date(slotForm.startTime).toISOString(),
        endTime: new Date(slotForm.endTime).toISOString(),
      });
      setPickupSlot(res.data);
      showToast('Pickup slot booked!', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not book pickup slot', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenQrFlyer = async () => {
    try {
      const url = await QRCode.toDataURL(window.location.href, { width: 220, margin: 1 });
      setQrDataUrl(url);
      setQrOpen(true);
    } catch {
      showToast('Failed to generate QR code', 'danger');
    }
  };

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await API.post('/flags', { itemType: type, itemId: Number(id), reason: flagReason });
      setFlagOpen(false);
      showToast('Report flagged for admin review', 'info');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not flag post', 'danger');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myClaim?.id || !chatText.trim()) return;
    try {
      const res = await API.post(`/chat/${myClaim.id}`, { text: chatText.trim() });
      setChatMessages((prev) => [...prev, res.data]);
      setChatText('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send message', 'danger');
    }
  };

  const handleSaveThankYou = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thankYouInput.trim()) return;
    try {
      await API.patch(`/${type}/${id}/thank-you`, { note: thankYouInput.trim() });
      setThankYouInput('');
      showToast('Thank-you note published!', 'success');
      fetchDetails();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not save note', 'danger');
    }
  };

  const handleMessageReporter = async () => {
    if (!item?.createdBy?.id) return;
    try {
      const res = await API.post('/messages/start', {
        recipientId: item.createdBy.id,
        itemType: type,
        itemId: Number(id),
        itemTitle: item.title,
      });
      navigate(`/messages?c=${res.data.id}`);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not start chat', 'danger');
    }
  };

  if (loading)
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }}></div>
      </div>
    );

  if (!item)
    return (
      <div className="container mt-5 text-center">
        <h2 className="display-6 fw-bold">Item not found!</h2>
        <Link to="/" className="btn btn-dark rounded-pill mt-3">
          Go Back Home
        </Link>
      </div>
    );

  const galleryImages: string[] =
    Array.isArray(item.images) && item.images.length > 0
      ? item.images
      : item.imageUrl
      ? [item.imageUrl]
      : [];

  const activeFilename = galleryImages[activeImageIdx] || galleryImages[0];
  const imageSrc = activeFilename
    ? `http://localhost:3000/uploads/${activeFilename}`
    : `https://placehold.co/800x800/${type === 'lost' ? 'fee2e2/dc2626' : 'f0fdf4/16a34a'}?text=${item.title}`;

  return (
    <div className="bg-light min-vh-100 py-5">
      <div className="container">
        <nav className="mb-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <Link to="/" className="text-decoration-none text-muted small">
            ← Back to Explore
          </Link>
          <div className="d-flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleBookmark}
              className={`btn btn-sm rounded-pill px-3 ${
                bookmarked ? 'btn-warning text-dark fw-bold' : 'btn-outline-secondary'
              }`}
            >
              {bookmarked ? '★ Saved' : '☆ Save Item'}
            </button>
            <button
              type="button"
              onClick={handleOpenQrFlyer}
              className="btn btn-sm btn-outline-primary rounded-pill px-3"
            >
              🖨️ QR Flyer
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="btn btn-sm btn-outline-dark rounded-pill px-3"
            >
              🔗 Copy Link
            </button>
            <button
              type="button"
              onClick={() => setFlagOpen(true)}
              className="btn btn-sm btn-outline-danger rounded-pill px-3"
            >
              🚩 Flag
            </button>
          </div>
        </nav>

        <div className="row g-4 justify-content-center">
          <div className="col-lg-10">
            <div className="card border-0 shadow-lg overflow-hidden" style={{ borderRadius: '24px' }}>
              <div className="row g-0">
                {/* Image Section */}
                <div className="col-md-6 position-relative">
                  <img
                    src={imageSrc}
                    alt={item.title}
                    className="w-100 h-100"
                    style={{ objectFit: 'cover', minHeight: '400px', cursor: 'zoom-in' }}
                    onClick={() => setLightboxOpen(true)}
                    title="Click to zoom"
                  />
                  <span
                    className="badge bg-dark bg-opacity-75 position-absolute bottom-0 end-0 m-3 rounded-pill px-3 py-2"
                    style={{ pointerEvents: 'none' }}
                  >
                    🔍 Click to zoom
                  </span>
                  {galleryImages.length > 1 && (
                    <div className="position-absolute bottom-0 start-0 m-3 d-flex gap-2">
                      {galleryImages.map((img, idx) => (
                        <img
                          key={img}
                          src={`http://localhost:3000/uploads/${img}`}
                          alt={`Thumb ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveImageIdx(idx);
                          }}
                          className={`rounded-2 shadow-sm border ${
                            idx === activeImageIdx ? 'border-info border-2' : 'border-white opacity-75'
                          }`}
                          style={{ width: '48px', height: '48px', objectFit: 'cover', cursor: 'pointer' }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Content Section */}
                <div className="col-md-6 bg-white p-4 p-lg-5">
                  <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
                    <div className="d-flex gap-2 flex-wrap">
                      <span
                        className={`badge rounded-pill px-3 py-2 ${
                          type === 'lost' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'
                        }`}
                      >
                        {type?.toUpperCase()}
                      </span>
                      {item.isUrgent && item.status !== 'resolved' && (
                        <span className="badge rounded-pill px-3 py-2 bg-danger text-white">
                          URGENT
                        </span>
                      )}
                      {item.category && (
                        <span className="badge rounded-pill px-3 py-2 bg-secondary-subtle text-secondary">
                          {item.category}
                        </span>
                      )}
                      {item.status === 'resolved' && (
                        <span className="badge rounded-pill px-3 py-2 bg-dark text-white">
                          RECOVERED ✅
                        </span>
                      )}
                    </div>
                    <span className="text-muted small">
                      Posted {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <h1 className="display-6 fw-bold text-dark mb-2">{item.title}</h1>
                  <p className="fs-5 text-muted mb-2">
                    <i className="bi bi-geo-alt-fill me-2"></i>
                    {item.location}
                  </p>
                  {item.eventDate && (
                    <p className="small text-muted mb-3">
                      📅 {type === 'lost' ? 'Lost' : 'Found'} on:{' '}
                      <strong>{new Date(item.eventDate).toLocaleDateString()}</strong>
                    </p>
                  )}

                  <div className="bg-light p-4 rounded-4 mb-4">
                    <h6 className="fw-bold text-dark text-uppercase small mb-2">Description</h6>
                    <p className="lead fs-6 text-secondary mb-0">{item.description}</p>
                    {item.rewardNote && (
                      <div className="mt-3 badge bg-warning text-dark px-3 py-2 rounded-pill">
                        🎁 Reward: {item.rewardNote}
                      </div>
                    )}
                    {item.deskTagCode && (
                      <div className="mt-3 ms-2 badge bg-info text-dark px-3 py-2 rounded-pill">
                        🏷️ Desk Tag: {item.deskTagCode}
                      </div>
                    )}
                  </div>

                  {prediction && item.status !== 'resolved' && (
                    <div className="p-3 rounded-4 border mb-4 bg-light d-flex justify-content-between align-items-center flex-wrap gap-2">
                      <div>
                        <div className="small fw-bold text-dark">
                          🤖 Recovery Likelihood:{' '}
                          <span
                            className={`badge rounded-pill ms-1 ${
                              prediction.likelihood === 'High'
                                ? 'bg-success'
                                : prediction.likelihood === 'Medium'
                                ? 'bg-warning text-dark'
                                : 'bg-secondary'
                            }`}
                          >
                            {prediction.likelihood} ({prediction.score}%)
                          </span>
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {prediction.rationale}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Owner Info */}
                  <div className="d-flex align-items-center justify-content-between border-top pt-4 mt-4 flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-3">
                      <UserAvatar user={item.createdBy} size={45} fontSize="1.1rem" />
                      <div>
                        <p className="mb-0 small text-muted">Reported by</p>
                        <h6 className="mb-0 fw-bold">{item.createdBy?.name || 'Community Member'}</h6>
                      </div>
                    </div>
                    {user?.id && item.createdBy?.id && user.id !== item.createdBy.id && (
                      <button
                        type="button"
                        onClick={handleMessageReporter}
                        className="btn btn-outline-primary btn-sm rounded-pill px-3 fw-bold"
                      >
                        💬 Message Reporter
                      </button>
                    )}
                  </div>

                  {/* Conditional Action / Claim OTP Section */}
                  <div className="mt-4 pt-2">
                    {item.status === 'resolved' ? (
                      <div className="bg-success-subtle text-success p-3 rounded-4 text-center border border-success border-opacity-25">
                        <h5 className="mb-0 fw-bold">🎉 This item has been recovered!</h5>
                        {item.thankYouNote ? (
                          <div className="mt-2 small text-dark bg-white p-2 rounded-3 border">
                            💐 <strong>Thank You Note:</strong> {item.thankYouNote}
                          </div>
                        ) : (
                          <form onSubmit={handleSaveThankYou} className="mt-3 d-flex gap-2">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Leave a public Thank You note..."
                              value={thankYouInput}
                              onChange={(e) => setThankYouInput(e.target.value)}
                            />
                            <button type="submit" className="btn btn-success btn-sm px-3">
                              Post
                            </button>
                          </form>
                        )}
                        {myClaim?.status === 'approved' && (
                          <div className="mt-3 text-start bg-white p-3 rounded-3 border text-dark">
                            {pickupSlot ? (
                              <div className="small">
                                <strong>📅 Desk Pickup Booked:</strong> {pickupSlot.deskName}
                                <div className="text-muted">
                                  {new Date(pickupSlot.startTime).toLocaleString()} –{' '}
                                  {new Date(pickupSlot.endTime).toLocaleTimeString()}
                                </div>
                              </div>
                            ) : (
                              <form onSubmit={handleBookPickup}>
                                <div className="small fw-bold mb-2">
                                  Book Campus Desk Pickup Slot
                                </div>
                                <select
                                  className="form-select form-select-sm mb-2"
                                  value={slotForm.deskName}
                                  onChange={(e) =>
                                    setSlotForm({ ...slotForm, deskName: e.target.value })
                                  }
                                >
                                  <option value="Main Gate Security Desk">Main Gate Security Desk</option>
                                  <option value="Admin Block Reception">Admin Block Reception</option>
                                  <option value="Library Help Desk">Library Help Desk</option>
                                </select>
                                <div className="row g-2 mb-2">
                                  <div className="col-6">
                                    <input
                                      type="datetime-local"
                                      className="form-control form-control-sm"
                                      value={slotForm.startTime}
                                      onChange={(e) =>
                                        setSlotForm({ ...slotForm, startTime: e.target.value })
                                      }
                                      required
                                    />
                                  </div>
                                  <div className="col-6">
                                    <input
                                      type="datetime-local"
                                      className="form-control form-control-sm"
                                      value={slotForm.endTime}
                                      onChange={(e) =>
                                        setSlotForm({ ...slotForm, endTime: e.target.value })
                                      }
                                      required
                                    />
                                  </div>
                                </div>
                                <button
                                  type="submit"
                                  disabled={submitting}
                                  className="btn btn-dark btn-sm rounded-pill px-3"
                                >
                                  {submitting ? 'Booking...' : 'Book Pickup Slot'}
                                </button>
                              </form>
                            )}
                          </div>
                        )}
                        {myClaim?.status === 'approved' && (
                          <div className="mt-3 text-start bg-white p-3 rounded-3 border text-dark">
                            <div className="small fw-bold mb-2">💬 Private Handover Chat</div>
                            <div className="mb-2" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                              {chatMessages.length > 0 ? (
                                chatMessages.map((m) => (
                                  <div key={m.id} className="small mb-1">
                                    <strong>{m.sender?.name || 'User'}:</strong> {m.text}
                                  </div>
                                ))
                              ) : (
                                <div className="text-muted small">No messages yet. Coordinate pickup here!</div>
                              )}
                            </div>
                            <form onSubmit={handleSendChat} className="d-flex gap-2">
                              <input
                                type="text"
                                className="form-control form-control-sm"
                                placeholder="Message..."
                                value={chatText}
                                onChange={(e) => setChatText(e.target.value)}
                              />
                              <button type="submit" className="btn btn-primary btn-sm px-3">
                                Send
                              </button>
                            </form>
                          </div>
                        )}
                      </div>
                    ) : isOwnerOrAdmin ? (
                      <div className="d-flex gap-2">
                        <button
                          onClick={() => setEditing(true)}
                          className="btn btn-outline-dark btn-lg rounded-pill px-4 fw-bold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={handleStatusUpdate}
                          disabled={submitting}
                          className={`btn btn-lg flex-grow-1 rounded-pill shadow-sm fw-bold ${
                            type === 'lost' ? 'btn-danger' : 'btn-success'
                          }`}
                        >
                          {submitting ? 'Updating...' : 'Mark as Resolved'}
                        </button>
                      </div>
                    ) : myClaim ? (
                      <div className="p-3 rounded-4 border bg-light">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="fw-bold text-dark">Your Claim Status</span>
                          <span
                            className={`badge rounded-pill px-3 py-2 text-uppercase ${
                              myClaim.status === 'approved'
                                ? 'bg-success'
                                : myClaim.status === 'rejected'
                                ? 'bg-danger'
                                : 'bg-warning text-dark'
                            }`}
                          >
                            {myClaim.status}
                          </span>
                        </div>
                        <div className="small text-muted">
                          Verification OTP: <strong className="text-dark fs-6 ms-1">{myClaim.otp}</strong>
                        </div>
                        <div className="small text-muted mt-1">
                          Share this OTP with an admin to verify and approve your claim.
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={handleCreateClaim}
                        disabled={submitting}
                        className={`btn btn-lg w-100 rounded-pill shadow-sm fw-bold ${
                          type === 'lost' ? 'btn-danger' : 'btn-success'
                        }`}
                      >
                        {submitting
                          ? 'Submitting Claim...'
                          : type === 'lost'
                          ? 'I Found This Item (Submit Claim)'
                          : 'This Item Belongs to Me (Submit Claim)'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {matches.length > 0 && item.status !== 'resolved' && (
            <div className="col-lg-10 mt-4">
              <div className="card border-0 shadow-sm p-4 rounded-4 bg-white">
                <h5 className="fw-bold mb-3">
                  Possible {type === 'lost' ? 'Found' : 'Lost'} Matches ({matches.length})
                </h5>
                <div className="row g-3">
                  {matches.map((m) => (
                    <div className="col-md-6" key={m.id}>
                      <Link
                        to={`/${type === 'lost' ? 'found' : 'lost'}/${m.id}`}
                        className="text-decoration-none"
                      >
                        <div className="p-3 rounded-3 border bg-light h-100">
                          <div className="fw-bold text-dark text-capitalize">{m.title}</div>
                          <div className="small text-muted">{m.location}</div>
                        </div>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="col-lg-10 mt-5">
            <div className="card border-0 shadow-sm p-4 rounded-4 bg-white">
              <h4 className="fw-bold mb-4">Community Discussion</h4>
              <Comments
                itemId={Number(id)}
                itemType={type as 'lost' | 'found'}
                itemOwnerId={item.createdBy?.id}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="modal d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="modal-dialog modal-dialog-centered modal-xl">
            <div className="modal-content bg-transparent border-0 text-center">
              <div className="text-end mb-2">
                <button
                  type="button"
                  className="btn btn-light btn-sm rounded-pill px-3"
                  onClick={() => setLightboxOpen(false)}
                >
                  ✕ Close
                </button>
              </div>
              <img
                src={imageSrc}
                alt={item.title}
                className="img-fluid rounded-4 shadow-lg mx-auto"
                style={{ maxHeight: '85vh', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}

      {editing && item && (type === 'lost' || type === 'found') && (
        <EditItemModal
          item={item}
          type={type}
          onClose={() => setEditing(false)}
          onSaved={fetchDetails}
        />
      )}

      {/* Printable QR Flyer Modal */}
      {qrOpen && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4 p-4 text-center">
              <div className="d-flex justify-content-between align-items-center mb-2 d-print-none">
                <h6 className="fw-bold mb-0">Printable Spotmystuff Flyer</h6>
                <button type="button" className="btn-close" onClick={() => setQrOpen(false)}></button>
              </div>
              <div className="border border-2 border-dark rounded-4 p-4 bg-white text-dark">
                <span className={`badge mb-2 px-3 py-2 ${type === 'lost' ? 'bg-danger' : 'bg-success'}`}>
                  {type?.toUpperCase()} ITEM
                </span>
                <h3 className="fw-bold text-capitalize mb-1">{item.title}</h3>
                <p className="text-muted small mb-3">📍 {item.location}</p>
                {qrDataUrl && <img src={qrDataUrl} alt="QR Code" className="mb-3" />}
                <p className="small text-secondary mb-0">
                  Scan this QR code to view details or contact the reporter on <strong>Spotmystuff</strong>.
                </p>
              </div>
              <div className="mt-3 d-print-none d-flex justify-content-end gap-2">
                <button className="btn btn-light rounded-pill px-4" onClick={() => setQrOpen(false)}>
                  Close
                </button>
                <button className="btn btn-dark rounded-pill px-4" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Flag Report Modal */}
      {flagOpen && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">🚩 Flag Post</h5>
                <button type="button" className="btn-close" onClick={() => setFlagOpen(false)}></button>
              </div>
              <form onSubmit={handleFlagSubmit}>
                <div className="modal-body">
                  <label className="form-label small fw-bold">Reason</label>
                  <select
                    className="form-select"
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                  >
                    <option value="Spam or fake post">Spam or fake post</option>
                    <option value="Duplicate report">Duplicate report</option>
                    <option value="Inappropriate content">Inappropriate content</option>
                    <option value="Already resolved">Already resolved</option>
                  </select>
                </div>
                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => setFlagOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger rounded-pill px-4">
                    Submit Flag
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

export default ItemDetails;
