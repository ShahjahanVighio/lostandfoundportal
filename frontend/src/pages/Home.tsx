import { useEffect, useState } from 'react';
import API from '../api/axios';
import { Link } from 'react-router-dom';
import { CAMPUS_COORDS, CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';
import UserAvatar from '../components/UserAvatar';
import CampusMap from '../components/CampusMap';

type ViewTab = 'all' | 'lost' | 'found' | 'recovered' | 'not_recovered';

const Home = () => {
  const [lostItems, setLostItems] = useState<any[]>([]);
  const [foundItems, setFoundItems] = useState<any[]>([]);
  const [displayMode, setDisplayMode] = useState<'list' | 'map'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [viewTab, setViewTab] = useState<ViewTab>('all');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [nearZone, setNearZone] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('300');
  const [page, setPage] = useState(1);
  const [lostLastPage, setLostLastPage] = useState(1);
  const [foundLastPage, setFoundLastPage] = useState(1);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchItems = async () => {
    try {
      const baseParams = new URLSearchParams({
        page: String(page),
        limit: '10',
        sort,
      });
      if (searchTerm.trim()) baseParams.set('keyword', searchTerm.trim());
      if (locationFilter.trim()) baseParams.set('location', locationFilter.trim());
      if (category !== 'All') baseParams.set('category', category);
      if (nearZone && CAMPUS_COORDS[nearZone]) {
        baseParams.set('lat', String(CAMPUS_COORDS[nearZone].lat));
        baseParams.set('lng', String(CAMPUS_COORDS[nearZone].lng));
        baseParams.set('radiusMeters', radiusMeters);
      }

      const lostParams = new URLSearchParams(baseParams);
      const foundParams = new URLSearchParams(baseParams);

      if (viewTab === 'not_recovered') {
        lostParams.set('status', 'lost');
        foundParams.set('status', 'found');
      } else if (viewTab === 'recovered') {
        lostParams.set('status', 'resolved');
        foundParams.set('status', 'resolved');
      }

      const [lostRes, foundRes] = await Promise.all([
        viewTab === 'found' ? Promise.resolve({ data: { data: [], lastPage: 1 } }) : API.get(`/lost?${lostParams.toString()}`),
        viewTab === 'lost' ? Promise.resolve({ data: { data: [], lastPage: 1 } }) : API.get(`/found?${foundParams.toString()}`),
      ]);

      setLostItems(lostRes.data.data || lostRes.data || []);
      setFoundItems(foundRes.data.data || foundRes.data || []);
      setLostLastPage(lostRes.data.lastPage || 1);
      setFoundLastPage(foundRes.data.lastPage || 1);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    API.get('/found/leaderboard')
      .then((res) => setLeaderboard(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, category, locationFilter, viewTab, sort, nearZone, radiusMeters, page]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    category !== 'All' ||
    Boolean(locationFilter.trim()) ||
    Boolean(nearZone) ||
    viewTab !== 'all' ||
    sort !== 'newest';

  const clearFilters = () => {
    setSearchTerm('');
    setCategory('All');
    setLocationFilter('');
    setNearZone('');
    setRadiusMeters('300');
    setViewTab('all');
    setSort('newest');
    setPage(1);
  };

  const maxLastPage = Math.max(1, lostLastPage, foundLastPage);
  const showLostCol = viewTab !== 'found';
  const showFoundCol = viewTab !== 'lost';

  const renderSkeletonColumn = () => (
    <div className="row row-cols-1 g-4">
      {[1, 2, 3].map((n) => (
        <div className="col" key={n}>
          <div className="card border-0 shadow-sm p-3 placeholder-glow" style={{ borderRadius: '18px' }}>
            <div className="row g-3 align-items-center">
              <div className="col-sm-4">
                <div className="placeholder w-100 rounded-3" style={{ height: '130px' }}></div>
              </div>
              <div className="col-sm-8">
                <span className="placeholder col-7 mb-2"></span>
                <span className="placeholder col-4 d-block mb-3"></span>
                <span className="placeholder col-5"></span>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const renderItemCard = (item: any, type: 'lost' | 'found') => (
    <div className="col" key={`${type}-${item.id}`}>
      <div
        className="card border-0 shadow-sm h-100 overflow-hidden"
        style={{ borderRadius: '18px', transition: 'transform 0.3s ease' }}
        onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-4px)')}
        onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
      >
        <div className="row g-0 h-100">
          <div className="col-sm-4">
            <img
              src={
                item.imageUrl
                  ? `http://localhost:3000/uploads/${item.imageUrl}`
                  : type === 'lost'
                  ? 'https://placehold.co/600x400/fee2e2/dc2626?text=LOST'
                  : 'https://placehold.co/600x400/f0fdf4/16a34a?text=FOUND'
              }
              className="img-fluid h-100 w-100"
              alt={item.title}
              style={{ objectFit: 'cover', minHeight: '150px' }}
            />
          </div>
          <div className="col-sm-8">
            <div className="card-body p-4 d-flex flex-column h-100">
              <div className="d-flex justify-content-between align-items-start mb-2 gap-2">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <h5 className="card-title fw-bold mb-0 text-dark text-capitalize">{item.title}</h5>
                  {item.isUrgent && item.status !== 'resolved' && (
                    <span className="badge bg-danger rounded-pill">URGENT</span>
                  )}
                  {item.rewardNote && item.status !== 'resolved' && (
                    <span className="badge bg-warning text-dark rounded-pill">🎁 Reward</span>
                  )}
                  {item.deskTagCode && (
                    <span className="badge bg-info text-dark rounded-pill">🏷️ {item.deskTagCode}</span>
                  )}
                  {item.category && (
                    <span className="badge bg-secondary-subtle text-secondary rounded-pill">
                      {item.category}
                    </span>
                  )}
                  {item.status === 'resolved' && (
                    <span className="badge bg-dark rounded-pill">Recovered</span>
                  )}
                </div>
                <span className="small text-muted flex-shrink-0">
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-muted small mb-3">
                <i className="bi bi-geo-alt me-1"></i> {item.location}
              </p>
              <div className="d-flex justify-content-between align-items-center mt-auto">
                <div className="d-flex align-items-center gap-2">
                  <UserAvatar user={item.createdBy} size={24} fontSize="0.7rem" />
                  <span className="small text-secondary">
                    <strong>{item.createdBy?.name || 'Community Member'}</strong>
                  </span>
                </div>
                <Link
                  to={`/${type}/${item.id}`}
                  className={`btn btn-link p-0 text-decoration-none fw-bold small ${
                    type === 'lost' ? 'text-danger' : 'text-success'
                  }`}
                >
                  Details →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderEmptyState = (label: string) => (
    <div className="card border-0 shadow-sm p-5 text-center rounded-4">
      <div className="fs-1 mb-2">🔍</div>
      <h6 className="fw-bold mb-1">No {label} found</h6>
      <p className="text-muted small mb-3">
        {hasActiveFilters
          ? 'Try clearing or adjusting your search filters.'
          : `No ${label} have been reported yet.`}
      </p>
      {hasActiveFilters && (
        <div>
          <button
            type="button"
            onClick={clearFilters}
            className="btn btn-sm btn-outline-dark rounded-pill px-4"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-light min-vh-100 pb-5">
      {/* --- Aesthetic Hero Section --- */}
      <div
        className="py-5 mb-4"
        style={{ background: 'linear-gradient(135deg, #1a1a1a 0%, #343a40 100%)', color: 'white' }}
      >
        <div className="container text-center py-3">
          <h1 className="display-4 fw-bold mb-3" style={{ letterSpacing: '-1.5px' }}>
            Lost something? <span style={{ color: '#00d4ff' }}>We'll help.</span>
          </h1>
          <p className="lead opacity-75 mb-4">
            The community-driven platform to reunite people with their belongings.
          </p>

          <div className="row justify-content-center">
            <div className="col-md-10 col-lg-9">
              <div
                className="input-group input-group-lg shadow-lg mb-3"
                style={{ borderRadius: '15px', overflow: 'hidden' }}
              >
                <span className="input-group-text border-0 bg-white ps-4 text-dark">🔍</span>
                <input
                  type="text"
                  className="form-control border-0 py-3 shadow-none"
                  placeholder="Search by item name or description..."
                  value={searchTerm}
                  onChange={(e) => {
                    setPage(1);
                    setSearchTerm(e.target.value);
                  }}
                  style={{ fontSize: '1rem' }}
                />
              </div>

              <div className="row g-2 justify-content-center align-items-center mb-3">
                <div className="col-sm-4">
                  <input
                    type="text"
                    className="form-control border-0 shadow-sm rounded-3"
                    list="home-campus-locations"
                    placeholder="Filter by location..."
                    value={locationFilter}
                    onChange={(e) => {
                      setPage(1);
                      setLocationFilter(e.target.value);
                    }}
                  />
                  <datalist id="home-campus-locations">
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
                <div className="col-sm-4">
                  <select
                    className="form-select border-0 shadow-sm rounded-3"
                    value={sort}
                    onChange={(e) => {
                      setPage(1);
                      setSort(e.target.value as 'newest' | 'oldest');
                    }}
                  >
                    <option value="newest">Sort: Newest & Urgent First</option>
                    <option value="oldest">Sort: Oldest First</option>
                  </select>
                </div>
                <div className="col-sm-3">
                  <select
                    className="form-select border-0 shadow-sm rounded-3"
                    value={nearZone}
                    onChange={(e) => {
                      setPage(1);
                      setNearZone(e.target.value);
                    }}
                  >
                    <option value="">Near Building (Any)</option>
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>Near {loc}</option>
                    ))}
                  </select>
                </div>
                {nearZone && (
                  <div className="col-sm-2">
                    <select
                      className="form-select border-0 shadow-sm rounded-3"
                      value={radiusMeters}
                      onChange={(e) => {
                        setPage(1);
                        setRadiusMeters(e.target.value);
                      }}
                    >
                      <option value="200">200m</option>
                      <option value="500">500m</option>
                      <option value="1000">1km</option>
                    </select>
                  </div>
                )}
                {hasActiveFilters && (
                  <div className="col-sm-auto">
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="btn btn-outline-info rounded-pill px-3"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Category Chips */}
              <div className="d-flex flex-wrap justify-content-center gap-2">
                {['All', ...ITEM_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setCategory(cat);
                    }}
                    className={`btn btn-sm rounded-pill px-3 ${
                      category === cat
                        ? 'btn-info text-dark fw-bold'
                        : 'btn-outline-light opacity-75'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        {leaderboard.length > 0 && (
          <div className="card border-0 shadow-sm rounded-4 p-3 mb-4 bg-white">
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
              <div className="fw-bold small text-uppercase text-muted">🏆 Campus Heroes</div>
              <div className="d-flex flex-wrap gap-3">
                {leaderboard.slice(0, 3).map((h) => (
                  <div key={h.id} className="d-flex align-items-center gap-2 small">
                    <span className="badge bg-warning text-dark rounded-pill">#{h.rank}</span>
                    <UserAvatar user={h} size={24} fontSize="0.7rem" />
                    <span className="fw-bold">{h.name}</span>
                    <span className="text-muted">({h.resolvedCount} returned)</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* --- Quick Action Floating Buttons --- */}
        <div className="d-flex justify-content-center gap-3 mb-4">
          <Link
            to="/post-lost"
            className="btn btn-danger btn-lg px-4 shadow py-3"
            style={{ borderRadius: '12px', fontWeight: '600' }}
          >
            <i className="bi bi-megaphone me-2"></i> Report Lost Item
          </Link>
          <Link
            to="/post-found"
            className="btn btn-success btn-lg px-4 shadow py-3"
            style={{ borderRadius: '12px', fontWeight: '600' }}
          >
            <i className="bi bi-box-seam me-2"></i> Report Found Item
          </Link>
        </div>

        {/* --- View Filter Tabs & Map Toggle --- */}
        <div className="d-flex justify-content-center flex-wrap gap-2 mb-5 align-items-center">
          {[
            { id: 'all', label: 'All' },
            { id: 'lost', label: 'Lost' },
            { id: 'found', label: 'Found' },
            { id: 'recovered', label: 'Recovered' },
            { id: 'not_recovered', label: 'Not Recovered' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                setViewTab(t.id as ViewTab);
              }}
              className={`btn rounded-pill px-4 fw-bold shadow-sm ${
                viewTab === t.id ? 'btn-dark' : 'btn-white bg-white text-dark border'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDisplayMode((m) => (m === 'list' ? 'map' : 'list'))}
            className={`btn rounded-pill px-4 fw-bold shadow-sm ms-md-2 ${
              displayMode === 'map' ? 'btn-info text-dark' : 'btn-outline-dark'
            }`}
          >
            {displayMode === 'map' ? '📋 List View' : '🗺️ Campus Map'}
          </button>
        </div>

        {displayMode === 'map' ? (
          <CampusMap lostItems={lostItems} foundItems={foundItems} />
        ) : (
        <div className="row g-4">
          {/* --- Lost Items Section --- */}
          {showLostCol && (
            <div className={showFoundCol ? 'col-lg-6' : 'col-12'}>
              <div className="d-flex align-items-center mb-4 ps-2">
                <div
                  className="bg-danger rounded-circle me-3"
                  style={{ width: '12px', height: '12px' }}
                ></div>
                <h3 className="h4 fw-bold m-0 text-dark">Recent Lost Items</h3>
                <span className="badge ms-3 bg-danger-subtle text-danger rounded-pill px-3">
                  {lostItems.length}
                </span>
              </div>

              {loading ? (
                renderSkeletonColumn()
              ) : lostItems.length > 0 ? (
                <div className="row row-cols-1 g-4">
                  {lostItems.map((item) => renderItemCard(item, 'lost'))}
                </div>
              ) : (
                renderEmptyState('lost items')
              )}
            </div>
          )}

          {/* --- Found Items Section --- */}
          {showFoundCol && (
            <div className={showLostCol ? 'col-lg-6' : 'col-12'}>
              <div className="d-flex align-items-center mb-4 ps-2">
                <div
                  className="bg-success rounded-circle me-3"
                  style={{ width: '12px', height: '12px' }}
                ></div>
                <h3 className="h4 fw-bold m-0 text-dark">Recent Found Items</h3>
                <span className="badge ms-3 bg-success-subtle text-success rounded-pill px-3">
                  {foundItems.length}
                </span>
              </div>

              {loading ? (
                renderSkeletonColumn()
              ) : foundItems.length > 0 ? (
                <div className="row row-cols-1 g-4">
                  {foundItems.map((item) => renderItemCard(item, 'found'))}
                </div>
              ) : (
                renderEmptyState('found items')
              )}
            </div>
          )}
        </div>
        )}

        {/* --- Pagination --- */}
        {maxLastPage > 1 && (
          <div className="d-flex justify-content-center align-items-center gap-3 mt-5">
            <button
              className="btn btn-outline-dark rounded-pill px-4"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Previous
            </button>
            <span className="small fw-bold text-muted">
              Page {page} of {maxLastPage}
            </span>
            <button
              className="btn btn-outline-dark rounded-pill px-4"
              disabled={page >= maxLastPage}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
