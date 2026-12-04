import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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

  const fetchItem = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/marketplace/${id}`);
      setItem(res.data);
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

            <div className="small text-muted mb-3">
              <div>📍 Meetup Location: <strong>{item.location}</strong></div>
              <div>🕒 Posted: {new Date(item.createdAt).toLocaleString()}</div>
            </div>

            <div className="d-flex align-items-center justify-content-between p-3 rounded-3 bg-light mb-3">
              <div className="d-flex align-items-center gap-2">
                <UserAvatar
                  user={item.createdBy}
                  size={36}
                />
                <div>
                  <div className="fw-semibold small">{item.createdBy?.name || 'Campus User'}</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                    {item.listingType === 'sell' ? 'Seller' : 'Buyer'}
                  </div>
                </div>
              </div>

              {!isOwner && user && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold"
                  onClick={handleStartChat}
                >
                  💬 Chat with {item.listingType === 'sell' ? 'Seller' : 'Buyer'}
                </button>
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

      {/* Comments & Replies */}
      <Comments itemType="marketplace" itemId={Number(item.id)} />
    </div>
  );
};

export default MarketplaceDetails;
