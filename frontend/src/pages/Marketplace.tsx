import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, ShoppingBag, Tag } from 'lucide-react';
import API from '../api/axios';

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

const Marketplace = () => {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [listingType, setListingType] = useState<'all' | 'sell' | 'buy'>('all');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    const s = searchParams.get('search');
    if (s !== null) setSearch(s);
  }, [searchParams]);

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
    <div className="container-fluid px-lg-4 py-3" style={{ maxWidth: '1380px' }}>
      <div className="row g-4">
        {/* LEFT FILTER RAIL (Facebook Marketplace Style) */}
        <aside className="col-lg-3">
          <div className="fb-card p-3 fb-sidebar-sticky">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">Marketplace</h5>
              <Link
                to="/post-marketplace"
                className="btn btn-sm btn-primary rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
              >
                <Plus size={15} /> Create
              </Link>
            </div>

            <form onSubmit={handleSearchSubmit} className="mb-3">
              <div className="position-relative mb-2">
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
                  placeholder="Search Marketplace..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="row g-2 mb-2">
                <div className="col-6">
                  <input
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    placeholder="Min PKR"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                  />
                </div>
                <div className="col-6">
                  <input
                    type="number"
                    min="0"
                    className="form-control form-control-sm"
                    placeholder="Max PKR"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-2">
                <select
                  className="form-select form-select-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="sold">Sold</option>
                  <option value="fulfilled">Fulfilled</option>
                </select>
              </div>

              <button type="submit" className="btn btn-sm btn-light w-100 fw-semibold">
                Apply Filters
              </button>
            </form>

            <hr style={{ borderColor: 'var(--fb-border)' }} />

            <div className="small fw-bold mb-2" style={{ color: 'var(--fb-text-muted)' }}>
              Listing Type
            </div>
            <div className="d-flex flex-column gap-1 mb-3">
              {[
                { key: 'all', label: 'Browse All' },
                { key: 'sell', label: 'For Sale' },
                { key: 'buy', label: 'Want to Buy' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setListingType(tab.key as 'all' | 'sell' | 'buy')}
                  className={`fb-rail-link py-2 ${listingType === tab.key ? 'active' : ''}`}
                >
                  <Tag size={16} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="small fw-bold mb-2" style={{ color: 'var(--fb-text-muted)' }}>
              Categories
            </div>
            <div className="d-flex flex-column gap-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`fb-rail-link py-1 ${category === c ? 'active' : ''}`}
                  style={{ fontSize: '0.88rem' }}
                >
                  <span>{c}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* RIGHT PHOTO-FIRST MARKETPLACE GRID */}
        <main className="col-lg-9">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">
              {listingType === 'sell'
                ? 'Items for Sale'
                : listingType === 'buy'
                  ? 'Want to Buy Requests'
                  : "Today's Picks"}
            </h5>
            <span className="small" style={{ color: 'var(--fb-text-muted)' }}>
              {items.length} listing{items.length === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <div className="row g-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div className="col-6 col-md-4 col-xl-3" key={n}>
                  <div className="placeholder-glow">
                    <div className="mkt-square-media placeholder w-100 mb-2" />
                    <span className="placeholder col-6 d-block mb-1" />
                    <span className="placeholder col-8 d-block" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="fb-card p-5 text-center">
              <ShoppingBag size={36} className="mb-2" style={{ color: 'var(--fb-text-muted)' }} />
              <h6 className="fw-bold mb-1">No listings found</h6>
              <p className="small mb-3" style={{ color: 'var(--fb-text-muted)' }}>
                Be the first to post something to buy or sell on campus.
              </p>
              <Link
                to="/post-marketplace"
                className="btn btn-sm btn-primary rounded-pill px-4"
                style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
              >
                Create New Listing
              </Link>
            </div>
          ) : (
            <div className="row g-3">
              {items.map((item) => {
                const thumb = item.imageUrls?.[0] || item.imageUrl;
                return (
                  <div className="col-6 col-md-4 col-xl-3" key={item.id}>
                    <Link to={`/marketplace/${item.id}`} className="mkt-grid-card">
                      <div className="mkt-square-media mb-2">
                        {thumb ? (
                          <img
                            src={`http://localhost:3000${thumb}`}
                            alt={item.title}
                            className="w-100 h-100 object-fit-cover"
                          />
                        ) : (
                          <div
                            className="w-100 h-100 d-flex flex-column align-items-center justify-content-center"
                            style={{ color: 'var(--fb-text-muted)' }}
                          >
                            <ShoppingBag size={32} />
                            <span className="small mt-1">
                              {item.listingType === 'buy' ? 'Buy Request' : 'No Photo'}
                            </span>
                          </div>
                        )}
                        {item.listingType === 'buy' && (
                          <span
                            className="badge position-absolute top-0 start-0 m-2 rounded-pill"
                            style={{ backgroundColor: 'var(--fb-blue)' }}
                          >
                            Want to Buy
                          </span>
                        )}
                        {item.status !== 'available' && (
                          <span className="badge bg-dark bg-opacity-75 position-absolute bottom-0 start-0 m-2 rounded-pill text-capitalize">
                            {item.status}
                          </span>
                        )}
                      </div>

                      <div className="fw-bold" style={{ fontSize: '0.98rem' }}>
                        {item.price !== null && item.price !== undefined
                          ? `PKR ${item.price.toLocaleString()}`
                          : item.listingType === 'buy'
                            ? 'Open Budget'
                            : 'Free'}
                      </div>
                      <div className="text-truncate" style={{ fontSize: '0.92rem' }}>
                        {item.title}
                      </div>
                      <div
                        className="text-truncate"
                        style={{ fontSize: '0.78rem', color: 'var(--fb-text-muted)' }}
                      >
                        {item.location}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Marketplace;
