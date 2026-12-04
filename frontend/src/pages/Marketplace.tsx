import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import UserAvatar from '../components/UserAvatar';

export interface MarketplaceListing {
  id: number;
  listingType: 'sell' | 'buy';
  title: string;
  description: string;
  price: number | null;
  isNegotiable: boolean;
  category: string;
  condition: string | null;
  location: string;
  status: 'available' | 'reserved' | 'sold' | 'fulfilled';
  imageUrl: string | null;
  imageUrls?: string[];
  createdAt: string;
  createdBy: {
    id: number;
    name: string;
    email?: string;
    avatarUrl?: string | null;
  };
}

const CATEGORIES = [
  'All',
  'Books & Notes',
  'Electronics',
  'Hostel & Room',
  'Accessories',
  'Cycles & Transport',
  'Other',
];

const STATUS_BADGE: Record<string, string> = {
  available: 'bg-success-subtle text-success border border-success-subtle',
  reserved: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
  sold: 'bg-secondary-subtle text-secondary border border-secondary-subtle',
  fulfilled: 'bg-info-subtle text-info-emphasis border border-info-subtle',
};

const Marketplace = () => {
  const [items, setItems] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [listingType, setListingType] = useState<'all' | 'sell' | 'buy'>('all');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const fetchListings = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (listingType !== 'all') params.listingType = listingType;
      if (category !== 'All') params.category = category;
      if (status !== 'All') params.status = status;
      if (search.trim()) params.search = search.trim();
      if (minPrice !== '') params.minPrice = minPrice;
      if (maxPrice !== '') params.maxPrice = maxPrice;

      const res = await API.get('/marketplace', { params });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [listingType, category, status]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchListings();
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">🛒 Campus Marketplace</h2>
          <p className="text-muted mb-0 small">
            Buy, sell, or post what you are looking for across campus — chat &amp; comment in real time.
          </p>
        </div>
        <Link to="/post-marketplace" className="btn btn-primary rounded-pill px-4 fw-semibold">
          + Post Buy / Sell
        </Link>
      </div>

      {/* Type Tabs */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {[
          { key: 'all', label: 'All Listings' },
          { key: 'sell', label: '🏷️ For Sale' },
          { key: 'buy', label: '🔎 Want to Buy' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`btn btn-sm rounded-pill px-3 fw-semibold ${
              listingType === tab.key ? 'btn-dark' : 'btn-outline-secondary'
            }`}
            onClick={() => setListingType(tab.key as 'all' | 'sell' | 'buy')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="card border-0 shadow-sm rounded-4 p-3 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-semibold mb-1">Search</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search books, laptop, calculator, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold mb-1">Category</label>
            <select
              className="form-select form-select-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold mb-1">Status</label>
            <select
              className="form-select form-select-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="All">All</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
              <option value="fulfilled">Fulfilled</option>
            </select>
          </div>
          <div className="col-md-1">
            <label className="form-label small fw-semibold mb-1">Min PKR</label>
            <input
              type="number"
              min="0"
              className="form-control form-control-sm"
              placeholder="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
          </div>
          <div className="col-md-1">
            <label className="form-label small fw-semibold mb-1">Max PKR</label>
            <input
              type="number"
              min="0"
              className="form-control form-control-sm"
              placeholder="Any"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>
          <div className="col-md-2 d-grid">
            <button type="submit" className="btn btn-primary btn-sm">
              Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Listings Grid */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : items.length === 0 ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
          <h5 className="fw-bold mb-2">No marketplace listings found</h5>
          <p className="text-muted small mb-3">
            Be the first to post an item for sale or a buy request!
          </p>
          <div>
            <Link to="/post-marketplace" className="btn btn-primary btn-sm rounded-pill px-4">
              + Post Listing
            </Link>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {items.map((item) => {
            const thumb = item.imageUrls?.[0] || item.imageUrl;
            return (
              <div className="col-md-6 col-lg-4" key={item.id}>
                <div className="card h-100 border-0 shadow-sm rounded-4 overflow-hidden">
                  <div className="position-relative" style={{ height: '190px', backgroundColor: '#f1f3f5' }}>
                    {thumb ? (
                      <img
                        src={`http://localhost:3000${thumb}`}
                        alt={item.title}
                        className="w-100 h-100 object-fit-cover"
                      />
                    ) : (
                      <div className="w-100 h-100 d-flex flex-column align-items-center justify-content-center text-muted">
                        <span style={{ fontSize: '2.5rem' }}>
                          {item.listingType === 'buy' ? '🔎' : '🛍️'}
                        </span>
                        <span className="small mt-1">
                          {item.listingType === 'buy' ? 'Buy Request' : 'No Photo'}
                        </span>
                      </div>
                    )}
                    <span
                      className={`badge position-absolute top-0 start-0 m-2 rounded-pill ${
                        item.listingType === 'sell' ? 'bg-success' : 'bg-primary'
                      }`}
                    >
                      {item.listingType === 'sell' ? 'FOR SALE' : 'WANT TO BUY'}
                    </span>
                    <span
                      className={`badge position-absolute top-0 end-0 m-2 rounded-pill text-capitalize ${
                        STATUS_BADGE[item.status] || 'bg-secondary'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                      <h5 className="fw-bold mb-0 text-truncate" title={item.title}>
                        {item.title}
                      </h5>
                      <span className="fw-bold text-primary text-nowrap">
                        {item.price !== null && item.price !== undefined
                          ? `PKR ${item.price.toLocaleString()}`
                          : item.listingType === 'buy'
                            ? 'Open Budget'
                            : 'Free'}
                      </span>
                    </div>

                    <div className="d-flex flex-wrap gap-1 mb-2">
                      <span className="badge bg-light text-dark border small">{item.category}</span>
                      {item.isNegotiable && (
                        <span className="badge bg-warning-subtle text-warning-emphasis small">
                          Negotiable
                        </span>
                      )}
                      {item.condition && (
                        <span className="badge bg-light text-secondary border small text-capitalize">
                          {item.condition.replace('_', ' ')}
                        </span>
                      )}
                    </div>

                    <p className="text-muted small mb-2" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {item.description}
                    </p>

                    <div className="small text-muted mb-3">📍 {item.location}</div>

                    <div className="mt-auto d-flex justify-content-between align-items-center pt-2 border-top">
                      <div className="d-flex align-items-center gap-2">
                        <UserAvatar
                          user={item.createdBy}
                          size={26}
                        />
                        <span className="small fw-medium text-truncate" style={{ maxWidth: '120px' }}>
                          {item.createdBy?.name || 'Campus User'}
                        </span>
                      </div>
                      <Link
                        to={`/marketplace/${item.id}`}
                        className="btn btn-sm btn-outline-primary rounded-pill px-3"
                      >
                        View &amp; Reply
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Marketplace;
