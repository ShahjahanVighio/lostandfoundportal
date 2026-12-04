import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Bookmark,
  CheckCircle2,
  Filter,
  Flame,
  Layers,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CAMPUS_COORDS, CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';
import UserAvatar from '../components/UserAvatar';
import CampusMap from '../components/CampusMap';

type ViewTab = 'all' | 'lost' | 'found' | 'recovered' | 'not_recovered';

function timeAgo(dateString?: string): string {
  if (!dateString) return '';
  const diffSec = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(dateString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const Home = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [lostItems, setLostItems] = useState<any[]>([]);
  const [foundItems, setFoundItems] = useState<any[]>([]);
  const [marketPicks, setMarketPicks] = useState<any[]>([]);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [storyItem, setStoryItem] = useState<any | null>(null);
  const [displayMode, setDisplayMode] = useState<'list' | 'map'>('list');
  const [showFilters, setShowFilters] = useState(false);

  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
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

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchTerm(q);
  }, [searchParams]);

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
        viewTab === 'found'
          ? Promise.resolve({ data: { data: [], lastPage: 1 } })
          : API.get(`/lost?${lostParams.toString()}`),
        viewTab === 'lost'
          ? Promise.resolve({ data: { data: [], lastPage: 1 } })
          : API.get(`/found?${foundParams.toString()}`),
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
    API.get('/marketplace?status=available')
      .then((res) => setMarketPicks(Array.isArray(res.data) ? res.data.slice(0, 3) : []))
      .catch(() => {});
    if (user) {
      API.get('/bookmarks/my')
        .then((res) => {
          const map: Record<string, boolean> = {};
          (Array.isArray(res.data) ? res.data : []).forEach((b: any) => {
            map[`${b.itemType}-${b.itemId}`] = true;
          });
          setSavedKeys(map);
        })
        .catch(() => {});
    }
  }, [user?.id]);

  const handleToggleSave = async (itemType: 'lost' | 'found', itemId: number) => {
    try {
      const res = await API.post('/bookmarks/toggle', { itemType, itemId });
      const key = `${itemType}-${itemId}`;
      setSavedKeys((prev) => ({ ...prev, [key]: Boolean(res.data?.bookmarked) }));
      showToast(res.data?.bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', 'info');
    } catch {
      showToast('Could not update bookmark', 'danger');
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm, category, locationFilter, viewTab, sort, nearZone, radiusMeters, page]);

  const feedItems = useMemo(() => {
    const tagged = [
      ...lostItems.map((i) => ({ ...i, _type: 'lost' as const })),
      ...foundItems.map((i) => ({ ...i, _type: 'found' as const })),
    ];
    return tagged.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sort === 'newest' ? tb - ta : ta - tb;
    });
  }, [lostItems, foundItems, sort]);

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

  return (
    <div className="container-fluid px-lg-4 py-3" style={{ maxWidth: '1380px' }}>
      <div className="row g-4 justify-content-center">
        {/* LEFT RAIL (Facebook Sidebar) */}
        <aside className="col-lg-3 d-none d-lg-block">
          <div className="fb-sidebar-sticky pe-2">
            {user && (
              <Link to="/profile" className="fb-rail-link mb-1">
                <UserAvatar user={user} size={34} fontSize="0.8rem" />
                <span className="fw-semibold text-truncate">{user.name}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                setDisplayMode('list');
                setViewTab('all');
                setPage(1);
              }}
              className={`fb-rail-link ${displayMode === 'list' && viewTab === 'all' ? 'active' : ''}`}
            >
              <Layers size={19} />
              <span>All Feed</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDisplayMode('list');
                setViewTab('lost');
                setPage(1);
              }}
              className={`fb-rail-link ${displayMode === 'list' && viewTab === 'lost' ? 'active' : ''}`}
            >
              <AlertCircle size={19} className="text-danger" />
              <span>Lost Items</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDisplayMode('list');
                setViewTab('found');
                setPage(1);
              }}
              className={`fb-rail-link ${displayMode === 'list' && viewTab === 'found' ? 'active' : ''}`}
            >
              <CheckCircle2 size={19} className="text-success" />
              <span>Found Items</span>
            </button>

            <button
              type="button"
              onClick={() => setDisplayMode(displayMode === 'map' ? 'list' : 'map')}
              className={`fb-rail-link ${displayMode === 'map' ? 'active' : ''}`}
            >
              <MapIcon size={19} className="text-primary" />
              <span>Campus Map</span>
            </button>

            <Link to="/marketplace" className="fb-rail-link">
              <ShoppingBag size={19} style={{ color: '#0866ff' }} />
              <span>Marketplace</span>
            </Link>

            <hr style={{ borderColor: 'var(--fb-border)' }} />

            <div className="px-2 mb-2 small fw-bold" style={{ color: 'var(--fb-text-muted)' }}>
              Shortcuts
            </div>
            <Link to="/post-lost" className="fb-rail-link">
              <PlusCircle size={18} className="text-danger" />
              <span>Report Lost Item</span>
            </Link>
            <Link to="/post-found" className="fb-rail-link">
              <PlusCircle size={18} className="text-success" />
              <span>Report Found Item</span>
            </Link>
            <Link to="/post-marketplace" className="fb-rail-link">
              <PlusCircle size={18} className="text-primary" />
              <span>Sell or Buy Item</span>
            </Link>
          </div>
        </aside>

        {/* CENTER FEED */}
        <main className="col-12 col-md-10 col-lg-6">
          {/* Facebook-style Composer Card */}
          <div className="fb-card p-3 mb-3">
            <div className="d-flex align-items-center gap-2 mb-3">
              <UserAvatar user={user} size={40} />
              <Link to="/post-lost" className="fb-composer-trigger">
                Lost or found something on campus{user?.name ? `, ${user.name.split(' ')[0]}` : ''}?
              </Link>
            </div>
            <div className="d-flex border-top pt-2 gap-1" style={{ borderColor: 'var(--fb-border)' }}>
              <Link to="/post-lost" className="fb-post-action">
                <AlertCircle size={18} className="text-danger" />
                <span>Report Lost</span>
              </Link>
              <Link to="/post-found" className="fb-post-action">
                <CheckCircle2 size={18} className="text-success" />
                <span>Report Found</span>
              </Link>
              <Link to="/post-marketplace" className="fb-post-action">
                <ShoppingBag size={18} className="text-primary" />
                <span>Sell / Buy</span>
              </Link>
            </div>
          </div>

          {/* Instagram-Style Urgent Lost Stories Strip */}
          {lostItems.filter((i) => i.status !== 'resolved').length > 0 && (
            <div className="fb-card p-3 mb-3">
              <div className="small fw-bold mb-2" style={{ color: 'var(--fb-text-muted)' }}>
                Urgent Lost on Campus
              </div>
              <div className="d-flex gap-3 overflow-auto pb-1">
                {lostItems
                  .filter((i) => i.status !== 'resolved')
                  .slice(0, 10)
                  .map((s) => {
                    const thumb = s.imageUrls?.[0] || s.imageUrl;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStoryItem(s)}
                        className="border-0 bg-transparent p-0 text-center flex-shrink-0"
                        style={{ width: 68 }}
                      >
                        <div
                          className="rounded-circle p-1 mx-auto mb-1"
                          style={{
                            width: 60,
                            height: 60,
                            background: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)',
                          }}
                        >
                          <div className="w-100 h-100 rounded-circle overflow-hidden bg-white p-0.5">
                            {thumb ? (
                              <img
                                src={`http://localhost:3000/uploads/${thumb.replace(/^\/?uploads\//, '')}`}
                                alt={s.title}
                                className="w-100 h-100 rounded-circle object-fit-cover"
                              />
                            ) : (
                              <div className="w-100 h-100 rounded-circle d-flex align-items-center justify-content-center bg-light text-danger fw-bold small">
                                {s.title?.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-truncate" style={{ fontSize: '0.72rem', color: 'var(--fb-text)' }}>
                          {s.title}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Filter Pills & Map Toggle */}
          <div className="fb-card p-2 px-3 mb-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="d-flex flex-wrap gap-1">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'lost', label: 'Lost' },
                  { key: 'found', label: 'Found' },
                  { key: 'not_recovered', label: 'Open' },
                  { key: 'recovered', label: 'Resolved' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setViewTab(t.key as ViewTab);
                      setDisplayMode('list');
                      setPage(1);
                    }}
                    className={`btn btn-sm rounded-pill px-3 fw-semibold ${
                      viewTab === t.key && displayMode === 'list'
                        ? 'btn-primary'
                        : 'btn-light'
                    }`}
                    style={
                      viewTab === t.key && displayMode === 'list'
                        ? { backgroundColor: 'var(--fb-blue)', border: 'none' }
                        : {}
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="d-flex align-items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowFilters((p) => !p)}
                  className={`btn btn-sm rounded-pill px-3 d-inline-flex align-items-center gap-1 ${
                    showFilters || hasActiveFilters ? 'btn-dark' : 'btn-light'
                  }`}
                >
                  <SlidersHorizontal size={14} />
                  <span>Filters</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode(displayMode === 'map' ? 'list' : 'map')}
                  className={`btn btn-sm rounded-pill px-3 d-inline-flex align-items-center gap-1 ${
                    displayMode === 'map' ? 'btn-primary' : 'btn-light'
                  }`}
                >
                  <MapIcon size={14} />
                  <span className="d-none d-sm-inline">{displayMode === 'map' ? 'Feed' : 'Map'}</span>
                </button>
              </div>
            </div>

            {showFilters && (
              <div className="row g-2 mt-2 pt-2 border-top" style={{ borderColor: 'var(--fb-border)' }}>
                <div className="col-sm-6">
                  <div className="position-relative">
                    <Search
                      size={14}
                      style={{
                        position: 'absolute',
                        left: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--fb-text-muted)',
                      }}
                    />
                    <input
                      type="text"
                      className="form-control form-control-sm ps-4"
                      placeholder="Keyword..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                </div>
                <div className="col-sm-3">
                  <select
                    className="form-select form-select-sm"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="All">All Categories</option>
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-3">
                  <select
                    className="form-select form-select-sm"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>
                <div className="col-sm-5">
                  <select
                    className="form-select form-select-sm"
                    value={locationFilter}
                    onChange={(e) => {
                      setLocationFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Any location</option>
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-5">
                  <select
                    className="form-select form-select-sm"
                    value={nearZone}
                    onChange={(e) => {
                      setNearZone(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Near campus zone (off)</option>
                    {Object.keys(CAMPUS_COORDS).map((z) => (
                      <option key={z} value={z}>
                        Near {z} ({radiusMeters}m)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-2 d-grid">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-1"
                    onClick={clearFilters}
                  >
                    <X size={13} /> Clear
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Map View OR Social Feed */}
          {displayMode === 'map' ? (
            <div className="fb-card p-3">
              <CampusMap lostItems={lostItems} foundItems={foundItems} />
            </div>
          ) : loading ? (
            <div className="d-flex flex-column gap-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="fb-card p-3 placeholder-glow">
                  <div className="d-flex align-items-center gap-2 mb-3">
                    <div className="placeholder rounded-circle" style={{ width: 40, height: 40 }} />
                    <div className="w-50">
                      <span className="placeholder col-6 d-block mb-1" />
                      <span className="placeholder col-4 d-block" />
                    </div>
                  </div>
                  <span className="placeholder col-9 d-block mb-2" />
                  <div className="placeholder w-100 rounded-3" style={{ height: 220 }} />
                </div>
              ))}
            </div>
          ) : feedItems.length === 0 ? (
            <div className="fb-card p-5 text-center">
              <Filter size={32} className="mb-2" style={{ color: 'var(--fb-text-muted)' }} />
              <h6 className="fw-bold mb-1">No posts match your filters</h6>
              <p className="small mb-3" style={{ color: 'var(--fb-text-muted)' }}>
                Try clearing filters or be the first to post a report.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary rounded-pill px-4"
                  onClick={clearFilters}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {feedItems.map((item) => {
                const isLost = item._type === 'lost';
                const img = item.imageUrls?.[0] || item.imageUrl;
                const isResolved = item.status === 'resolved';

                return (
                  <article key={`${item._type}-${item.id}`} className="fb-card overflow-hidden">
                    {/* Post Header */}
                    <div className="p-3 pb-2 d-flex align-items-start justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2">
                        <Link to={`/user/${item.createdBy?.id}`} className="text-decoration-none">
                          <UserAvatar user={item.createdBy} size={40} />
                        </Link>
                        <div>
                          <div className="d-flex align-items-center flex-wrap gap-1">
                            <Link
                              to={`/user/${item.createdBy?.id}`}
                              className="fw-semibold text-decoration-none"
                              style={{ fontSize: '0.94rem', color: 'var(--fb-text)' }}
                            >
                              {item.createdBy?.name || 'Campus Member'}
                            </Link>
                            <span className="small" style={{ color: 'var(--fb-text-muted)' }}>
                              {isLost ? 'reported a lost item' : 'reported a found item'}
                            </span>
                          </div>
                          <div
                            className="d-flex align-items-center gap-1"
                            style={{ fontSize: '0.78rem', color: 'var(--fb-text-muted)' }}
                          >
                            <MapPin size={12} />
                            <span>{item.location || 'Campus'}</span>
                            <span>•</span>
                            <span>{timeAgo(item.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`badge rounded-pill ${
                          isResolved
                            ? 'bg-secondary-subtle text-secondary'
                            : isLost
                              ? 'bg-danger-subtle text-danger'
                              : 'bg-success-subtle text-success'
                        }`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {isResolved ? 'Resolved' : isLost ? 'Lost' : 'Found'}
                      </span>
                    </div>

                    {/* Post Body */}
                    <div className="px-3 pb-2">
                      <Link
                        to={`/${item._type}/${item.id}`}
                        className="text-decoration-none fw-bold d-block mb-1"
                        style={{ color: 'var(--fb-text)', fontSize: '1.02rem' }}
                      >
                        {item.title}
                      </Link>
                      {item.description && (
                        <p
                          className="mb-2"
                          style={{
                            fontSize: '0.92rem',
                            color: 'var(--fb-text)',
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {item.description}
                        </p>
                      )}
                      {item.category && (
                        <span
                          className="badge rounded-pill fw-normal"
                          style={{
                            backgroundColor: 'var(--fb-surface-alt)',
                            color: 'var(--fb-text-muted)',
                            fontSize: '0.74rem',
                          }}
                        >
                          {item.category}
                        </span>
                      )}
                    </div>

                    {/* Edge-to-edge Instagram/Facebook Media */}
                    {img && (
                      <Link to={`/${item._type}/${item.id}`} className="d-block bg-black">
                        <img
                          src={`http://localhost:3000/uploads/${img.replace(/^\/?uploads\//, '')}`}
                          alt={item.title}
                          className="w-100"
                          style={{ maxHeight: '430px', objectFit: 'cover' }}
                        />
                      </Link>
                    )}

                    {/* Action Bar */}
                    <div
                      className="px-2 py-1 d-flex align-items-center border-top"
                      style={{ borderColor: 'var(--fb-border)' }}
                    >
                      <Link to={`/${item._type}/${item.id}`} className="fb-post-action">
                        <MessageSquare size={17} />
                        <span>Comment</span>
                      </Link>
                      <Link to={`/${item._type}/${item.id}`} className="fb-post-action">
                        <Flame size={17} />
                        <span>{isLost ? 'I Found This' : 'Claim'}</span>
                      </Link>
                      {user && (
                        <button
                          type="button"
                          onClick={() => handleToggleSave(item._type, item.id)}
                          className="fb-post-action"
                          style={savedKeys[`${item._type}-${item.id}`] ? { color: 'var(--fb-blue)' } : {}}
                        >
                          <Bookmark
                            size={17}
                            fill={savedKeys[`${item._type}-${item.id}`] ? 'currentColor' : 'none'}
                          />
                          <span>{savedKeys[`${item._type}-${item.id}`] ? 'Saved' : 'Save'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {maxLastPage > 1 && (
                <div className="d-flex justify-content-center align-items-center gap-2 py-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-light rounded-pill px-3"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="small" style={{ color: 'var(--fb-text-muted)' }}>
                    Page {page} of {maxLastPage}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-light rounded-pill px-3"
                    disabled={page >= maxLastPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </main>

        {/* RIGHT RAIL (Leaderboard + Marketplace Picks) */}
        <aside className="col-lg-3 d-none d-lg-block">
          <div className="fb-sidebar-sticky ps-2 d-flex flex-column gap-3">
            {/* Marketplace Picks */}
            <div className="fb-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-bold small" style={{ color: 'var(--fb-text-muted)' }}>
                  Campus Marketplace
                </span>
                <Link to="/marketplace" className="small text-decoration-none fw-semibold">
                  See all
                </Link>
              </div>
              {marketPicks.length === 0 ? (
                <div className="small" style={{ color: 'var(--fb-text-muted)' }}>
                  No active listings yet.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {marketPicks.map((m) => (
                    <Link
                      key={m.id}
                      to={`/marketplace/${m.id}`}
                      className="fb-rail-link p-1"
                    >
                      <div
                        className="rounded-3 overflow-hidden flex-shrink-0 d-flex align-items-center justify-content-center"
                        style={{
                          width: 48,
                          height: 48,
                          backgroundColor: 'var(--fb-surface-alt)',
                        }}
                      >
                        {m.imageUrl ? (
                          <img
                            src={`http://localhost:3000${m.imageUrl}`}
                            alt={m.title}
                            className="w-100 h-100 object-fit-cover"
                          />
                        ) : (
                          <ShoppingBag size={18} style={{ color: 'var(--fb-text-muted)' }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="small fw-semibold text-truncate">{m.title}</div>
                        <div className="small fw-bold" style={{ color: 'var(--fb-blue)' }}>
                          {m.price !== null && m.price !== undefined
                            ? `PKR ${m.price.toLocaleString()}`
                            : m.listingType === 'buy'
                              ? 'Want to Buy'
                              : 'Free'}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Top Campus Helpers */}
            {leaderboard.length > 0 && (
              <div className="fb-card p-3">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <Award size={16} className="text-warning" />
                  <span className="fw-bold small" style={{ color: 'var(--fb-text-muted)' }}>
                    Top Campus Helpers
                  </span>
                </div>
                <div className="d-flex flex-column gap-2">
                  {leaderboard.slice(0, 5).map((entry: any, idx: number) => (
                    <div
                      key={entry.userId || idx}
                      className="d-flex align-items-center justify-content-between py-1"
                    >
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <span className="small fw-bold" style={{ color: 'var(--fb-text-muted)', width: 16 }}>
                          {idx + 1}
                        </span>
                        <UserAvatar
                          user={{ name: entry.name, avatarUrl: entry.avatarUrl }}
                          size={28}
                          fontSize="0.7rem"
                        />
                        <span className="small fw-medium text-truncate">{entry.name}</span>
                      </div>
                      <span className="badge bg-success-subtle text-success rounded-pill">
                        {entry.resolvedCount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Story Quick-View Modal */}
      {storyItem && (
        <div className="ig-confirm-backdrop" onClick={() => setStoryItem(null)}>
          <div className="ig-confirm-dialog text-start" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            {(storyItem.imageUrls?.[0] || storyItem.imageUrl) && (
              <img
                src={`http://localhost:3000/uploads/${(storyItem.imageUrls?.[0] || storyItem.imageUrl).replace(/^\/?uploads\//, '')}`}
                alt={storyItem.title}
                className="w-100 object-fit-cover"
                style={{ maxHeight: '280px' }}
              />
            )}
            <div className="p-3">
              <div className="d-flex justify-content-between align-items-start mb-1">
                <h5 className="fw-bold mb-0">{storyItem.title}</h5>
                <button type="button" className="btn btn-sm p-0 border-0" onClick={() => setStoryItem(null)}>
                  <X size={18} />
                </button>
              </div>
              <div className="small mb-2" style={{ color: 'var(--fb-text-muted)' }}>
                {storyItem.location} • {timeAgo(storyItem.createdAt)}
              </div>
              <p className="small mb-3">{storyItem.description}</p>
              <div className="d-flex gap-2">
                <Link
                  to={`/lost/${storyItem.id}`}
                  className="btn btn-sm btn-primary rounded-pill flex-grow-1 fw-semibold"
                  style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                  onClick={() => setStoryItem(null)}
                >
                  View Full Post
                </Link>
                <button type="button" className="btn btn-sm btn-light rounded-pill px-3" onClick={() => setStoryItem(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
