import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin, MessageCircle, Star, Tag } from 'lucide-react';
import API from '../api/axios';
import Comments from '../components/Comments';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import type { MarketplaceListing } from './Marketplace';

const MarketplaceDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [item, setItem] = useState<MarketplaceListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [sellerRating, setSellerRating] = useState<{ averageRating: number; ratingCount: number }>({
    averageRating: 0,
    ratingCount: 0,
  });
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerNote, setOfferNote] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [stars, setStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  const fetchItem = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/marketplace/${id}`);
      setItem(res.data);
      if (res.data?.createdBy?.id) {
        API.get(`/marketplace/user/${res.data.createdBy.id}/ratings`)
          .then((r) =>
            setSellerRating({
              averageRating: r.data?.averageRating || 0,
              ratingCount: r.data?.ratingCount || 0,
            }),
          )
          .catch(() => {});
      }
      const imgs = res.data?.imageUrls?.length
        ? res.data.imageUrls
        : res.data?.imageUrl
          ? [res.data.imageUrl]
          : [];
      setActiveImage(imgs[0] || null);
    } catch {
      setItem(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItem();
  }, [id]);

  const handleStatusChange = async (newStatus: string) => {
    if (!item) return;
    setUpdatingStatus(true);
    try {
      const res = await API.patch(`/marketplace/${item.id}/status`, { status: newStatus });
      setItem(res.data);
      showToast(`Listing marked as ${newStatus}.`, 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to update status.', 'danger');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    const ok = await confirm({
      title: 'Delete listing?',
      message: 'This marketplace listing will be permanently removed.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await API.delete(`/marketplace/${item.id}`);
      showToast('Listing deleted.', 'info');
      navigate('/marketplace');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to delete listing.', 'danger');
    }
  };

  const handleStartChat = async () => {
    if (!item?.createdBy?.id) return;
    try {
      const res = await API.post('/messages/start', {
        recipientId: item.createdBy.id,
        itemType: 'marketplace',
        itemId: item.id,
        itemTitle: item.title,
      });
      navigate(`/messages?conversationId=${res.data.id}`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not start chat.', 'danger');
    }
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item?.createdBy?.id || !offerAmount.trim()) return;
    setSendingOffer(true);
    try {
      const convRes = await API.post('/messages/start', {
        recipientId: item.createdBy.id,
        itemType: 'marketplace',
        itemId: item.id,
        itemTitle: item.title,
      });
      const convId = convRes.data.id;
      const form = new FormData();
      const offerText = `Price Offer for "${item.title}": PKR ${Number(offerAmount).toLocaleString()}${
        offerNote.trim() ? `\nNote: ${offerNote.trim()}` : ''
      }`;
      form.append('text', offerText);
      await API.post(`/messages/${convId}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setShowOfferModal(false);
      showToast('Offer sent in chat!', 'success');
      navigate(`/messages?c=${convId}`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to send offer.', 'danger');
    } finally {
      setSendingOffer(false);
    }
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSubmittingRating(true);
    try {
      await API.post(`/marketplace/${item.id}/rate`, { stars, comment: ratingComment });
      showToast('Thank you for rating!', 'success');
      setRatingComment('');
      fetchItem();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not submit rating.', 'danger');
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="container py-5 text-center">
        <h4 className="fw-bold">Listing not found</h4>
        <Link to="/marketplace" className="btn btn-primary btn-sm rounded-pill mt-2">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const images = item.imageUrls?.length
    ? item.imageUrls
    : item.imageUrl
      ? [item.imageUrl]
      : [];
  const isOwner = user?.id === item.createdBy?.id;
  const canManage = isOwner || user?.role === 'admin';

  return (
    <div className="container py-4" style={{ maxWidth: '960px' }}>
      <div className="mb-3">
        <Link to="/marketplace" className="btn btn-sm btn-outline-secondary rounded-pill">
          ← Back to Marketplace
        </Link>
      </div>

      <div className="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
        <div className="row g-0">
          {/* Images */}
          <div className="col-md-5 bg-light d-flex flex-column justify-content-center p-3">
            {activeImage ? (
              <img
                src={`http://localhost:3000${activeImage}`}
                alt={item.title}
                className="w-100 rounded-3 object-fit-cover"
                style={{ maxHeight: '340px' }}
              />
            ) : (
              <div
                className="d-flex flex-column align-items-center justify-content-center text-muted py-5"
                style={{ minHeight: '240px' }}
              >
                <span style={{ fontSize: '3rem' }}>
                  {item.listingType === 'buy' ? '🔎' : '🛍️'}
                </span>
                <span className="small mt-2">
                  {item.listingType === 'buy' ? 'Want to Buy Request' : 'No image provided'}
                </span>
              </div>
            )}

            {images.length > 1 && (
              <div className="d-flex gap-2 mt-2 overflow-auto">
                {images.map((img) => (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`btn p-0 border-2 rounded-2 overflow-hidden ${
                      activeImage === img ? 'border-primary' : 'border-transparent'
                    }`}
                    style={{ width: '56px', height: '56px', flexShrink: 0 }}
                  >
                    <img
                      src={`http://localhost:3000${img}`}
                      alt="thumb"
                      className="w-100 h-100 object-fit-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="col-md-7 p-4 d-flex flex-column">
            <div className="d-flex flex-wrap gap-2 mb-2">
              <span className={`badge rounded-pill ${item.listingType === 'sell' ? 'bg-success' : 'bg-primary'}`}>
                {item.listingType === 'sell' ? 'FOR SALE' : 'WANT TO BUY'}
              </span>
              <span className="badge bg-secondary-subtle text-dark rounded-pill text-capitalize">
                {item.status}
              </span>
              <span className="badge bg-light text-dark border rounded-pill">{item.category}</span>
              {item.condition && (
                <span className="badge bg-light text-secondary border rounded-pill text-capitalize">
                  {item.condition.replace('_', ' ')}
                </span>
              )}
            </div>

            <h3 className="fw-bold mb-1">{item.title}</h3>
            <div className="fs-4 fw-bold text-primary mb-3">
              {item.price !== null && item.price !== undefined
                ? `PKR ${item.price.toLocaleString()}`
                : item.listingType === 'buy'
                  ? 'Open Budget'
                  : 'Free'}
              {item.isNegotiable && (
                <span className="badge bg-warning-subtle text-warning-emphasis fs-6 ms-2 align-middle">
                  Negotiable
                </span>
              )}
            </div>

            <p className="mb-3" style={{ whiteSpace: 'pre-line' }}>
              {item.description}
            </p>

            <div className="small mb-3" style={{ color: 'var(--fb-text-muted)' }}>
              <div className="d-flex align-items-center gap-1">
                <MapPin size={14} /> Meetup Location: <strong>{item.location}</strong>
              </div>
              <div>Posted: {new Date(item.createdAt).toLocaleString()}</div>
            </div>

            <div
              className="d-flex flex-wrap align-items-center justify-content-between gap-2 p-3 rounded-3 mb-3"
              style={{ backgroundColor: 'var(--fb-surface-alt)' }}
            >
              <Link
                to={`/user/${item.createdBy?.id}`}
                className="d-flex align-items-center gap-2 text-decoration-none"
                style={{ color: 'var(--fb-text)' }}
              >
                <UserAvatar user={item.createdBy} size={38} />
                <div>
                  <div className="fw-semibold small">{item.createdBy?.name || 'Campus User'}</div>
                  <div className="d-flex align-items-center gap-2" style={{ fontSize: '0.75rem', color: 'var(--fb-text-muted)' }}>
                    <span>{item.listingType === 'sell' ? 'Seller' : 'Buyer'}</span>
                    {sellerRating.ratingCount > 0 && (
                      <span className="d-inline-flex align-items-center gap-1 text-warning fw-semibold">
                        <Star size={12} fill="currentColor" /> {sellerRating.averageRating} ({sellerRating.ratingCount})
                      </span>
                    )}
                  </div>
                </div>
              </Link>

              {!isOwner && user && (
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                    onClick={() => {
                      setOfferAmount(item.price ? String(item.price) : '');
                      setShowOfferModal(true);
                    }}
                  >
                    <Tag size={14} /> Make Offer
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                    style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                    onClick={handleStartChat}
                  >
                    <MessageCircle size={14} /> Chat
                  </button>
                </div>
              )}
            </div>

            {canManage && (
              <div className="mt-auto pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="small fw-semibold">Status:</span>
                  <select
                    className="form-select form-select-sm"
                    style={{ width: 'auto' }}
                    value={item.status}
                    disabled={updatingStatus}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  >
                    <option value="available">Available</option>
                    <option value="reserved">Reserved</option>
                    <option value="sold">Sold</option>
                    <option value="fulfilled">Fulfilled</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm rounded-pill"
                  onClick={handleDelete}
                >
                  Delete Listing
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trust Rating Card for completed listings */}
      {!isOwner && user && (item.status === 'sold' || item.status === 'fulfilled') && (
        <div className="fb-card p-3 mb-4">
          <h6 className="fw-bold mb-2">Rate this {item.listingType === 'sell' ? 'Seller' : 'Buyer'}</h6>
          <form onSubmit={handleSubmitRating} className="row g-2 align-items-center">
            <div className="col-auto d-flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn btn-sm p-1 border-0"
                  onClick={() => setStars(n)}
                  style={{ color: n <= stars ? '#f59e0b' : 'var(--fb-text-muted)' }}
                >
                  <Star size={20} fill={n <= stars ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
            <div className="col">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Optional feedback about meetup..."
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
              />
            </div>
            <div className="col-auto">
              <button type="submit" className="btn btn-sm btn-primary rounded-pill px-3" disabled={submittingRating}>
                {submittingRating ? 'Saving...' : 'Submit Rating'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Make Offer Modal */}
      {showOfferModal && (
        <div className="ig-confirm-backdrop" onClick={() => setShowOfferModal(false)}>
          <div className="ig-confirm-dialog p-4 text-start" onClick={(e) => e.stopPropagation()}>
            <h5 className="fw-bold mb-1">Make an Offer</h5>
            <p className="small mb-3" style={{ color: 'var(--fb-text-muted)' }}>
              Send a price offer directly to {item.createdBy?.name} in chat.
            </p>
            <form onSubmit={handleSendOffer}>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Offer Price (PKR)</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Note (optional)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Can meet at Library at 2pm"
                  value={offerNote}
                  onChange={(e) => setOfferNote(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-sm btn-light rounded-pill px-3" onClick={() => setShowOfferModal(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-sm btn-primary rounded-pill px-4 fw-semibold"
                  style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                  disabled={sendingOffer}
                >
                  {sendingOffer ? 'Sending...' : 'Send Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comments & Replies */}
      <Comments itemType="marketplace" itemId={Number(item.id)} />
    </div>
  );
};

export default MarketplaceDetails;
