import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Home as HomeIcon,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { useConfirm } from '../context/ConfirmContext';
import API from '../api/axios';
import UserAvatar from './UserAvatar';

const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { socket, pushPermission, requestPushPermission } = useSocket();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const createMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowNotifs(false);
    setShowCreate(false);
  }, [location.pathname]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (createMenuRef.current && !createMenuRef.current.contains(target)) {
        setShowCreate(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setShowNotifs(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreate(false);
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await API.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore transient notification fetch failures
    }
  };

  useEffect(() => {
    fetchNotifications();
    if (user) {
      API.get('/messages/unread-count')
        .then((res) => setUnreadMsgs(res.data?.unreadCount || 0))
        .catch(() => {});
    }
  }, [user, location.pathname]);

  useEffect(() => {
    if (!user || !socket) return;

    const handleNotif = (notif: any) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => c + 1);
    };

    const handleChatEvent = (payload: any) => {
      if (payload?.eventType === 'message' && payload?.message?.senderId !== user.id) {
        setUnreadMsgs((c) => c + 1);
      }
    };

    socket.on('notification:new', handleNotif);
    socket.on('chat:event', handleChatEvent);

    return () => {
      socket.off('notification:new', handleNotif);
      socket.off('chat:event', handleChatEvent);
    };
  }, [user?.id, socket]);

  const handleNotificationClick = async (n: any) => {
    if (!n.isRead) {
      await API.patch(`/notifications/${n.id}/read`).catch(() => {});
    }
    setShowNotifs(false);
    fetchNotifications();
    navigate(`/${n.itemType}/${n.itemId}`);
  };

  const handleMarkAllRead = async () => {
    await API.patch('/notifications/read-all').catch(() => {});
    fetchNotifications();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!navSearch.trim()) return;
    if (location.pathname.startsWith('/marketplace')) {
      navigate(`/marketplace?search=${encodeURIComponent(navSearch.trim())}`);
    } else {
      navigate(`/?q=${encodeURIComponent(navSearch.trim())}`);
    }
  };

  const isFeed = location.pathname === '/';
  const isMarket = location.pathname.startsWith('/marketplace');
  const isMessages = location.pathname.startsWith('/messages');

  return (
    <>
      <nav className="fb-navbar sticky-top px-3 d-flex align-items-center justify-content-between">
        {/* Left: Brand + Search */}
        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
          <Link
            to="/"
            className="d-flex align-items-center gap-2 text-decoration-none fw-bold"
            style={{ color: 'var(--fb-text)', letterSpacing: '-0.4px' }}
          >
            <img src="/logo.svg" alt="SpotMyStuff" width={34} height={34} className="rounded-circle" />
            <span className="d-none d-sm-inline ig-brand-font">SpotMyStuff</span>
          </Link>

          {user && (
            <form onSubmit={handleSearchSubmit} className="position-relative d-none d-lg-block ms-2">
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
                className="fb-search-pill"
                style={{ width: '230px' }}
                placeholder="Search SpotMyStuff..."
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
              />
            </form>
          )}
        </div>

        {/* Center: Facebook-style Icon Tabs (Desktop) */}
        {user && (
          <div className="d-none d-md-flex align-items-center gap-1">
            <Link to="/" className={`fb-nav-tab ${isFeed ? 'active' : ''}`} title="Feed">
              <HomeIcon size={21} />
              <span className="ms-2 d-none d-xl-inline">Feed</span>
            </Link>
            <Link
              to="/marketplace"
              className={`fb-nav-tab ${isMarket ? 'active' : ''}`}
              title="Marketplace"
            >
              <ShoppingBag size={21} />
              <span className="ms-2 d-none d-xl-inline">Marketplace</span>
            </Link>
            <Link
              to="/messages"
              className={`fb-nav-tab position-relative ${isMessages ? 'active' : ''}`}
              title="Messages"
            >
              <MessageCircle size={21} />
              <span className="ms-2 d-none d-xl-inline">Messages</span>
              {unreadMsgs > 0 && (
                <span
                  className="badge rounded-pill bg-danger ms-1"
                  style={{ fontSize: '0.65rem', padding: '2px 6px' }}
                >
                  {unreadMsgs}
                </span>
              )}
            </Link>
          </div>
        )}

        {/* Right: Actions */}
        <div className="d-flex align-items-center gap-2">
          {user ? (
            <>
              {pushPermission === 'default' && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary rounded-pill px-2 d-none d-sm-inline-flex align-items-center gap-1"
                  style={{ fontSize: '0.75rem', fontWeight: 600 }}
                  onClick={requestPushPermission}
                >
                  <Bell size={13} /> Enable Push
                </button>
              )}

              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  className="fb-icon-circle text-decoration-none"
                  title="Admin Panel"
                  style={{ color: '#d97706' }}
                >
                  <Shield size={18} />
                </Link>
              )}

              {/* Create (+) Dropdown */}
              <div className="position-relative" ref={createMenuRef}>
                <button
                  type="button"
                  className="fb-icon-circle"
                  onClick={() => {
                    setShowCreate((p) => !p);
                    setShowNotifs(false);
                  }}
                  title="Create post"
                >
                  <Plus size={20} />
                </button>
                {showCreate && (
                  <div
                    className="fb-card position-absolute end-0 mt-2 p-2"
                    style={{ width: '220px', zIndex: 1050 }}
                  >
                    <div className="px-2 py-1 small fw-bold" style={{ color: 'var(--fb-text-muted)' }}>
                      Create
                    </div>
                    <Link
                      to="/post-lost"
                      className="fb-rail-link py-2"
                      onClick={() => setShowCreate(false)}
                    >
                      Report Lost Item
                    </Link>
                    <Link
                      to="/post-found"
                      className="fb-rail-link py-2"
                      onClick={() => setShowCreate(false)}
                    >
                      Report Found Item
                    </Link>
                    <Link
                      to="/post-marketplace"
                      className="fb-rail-link py-2"
                      onClick={() => setShowCreate(false)}
                    >
                      Sell or Buy on Marketplace
                    </Link>
                  </div>
                )}
              </div>

              {/* Notifications */}
              <div className="position-relative" ref={notifMenuRef}>
                <button
                  type="button"
                  className="fb-icon-circle"
                  onClick={() => {
                    setShowNotifs((p) => !p);
                    setShowCreate(false);
                  }}
                  title="Notifications"
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span
                      className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                      style={{ fontSize: '0.62rem' }}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifs && (
                  <div
                    className="fb-card position-absolute end-0 mt-2 p-2"
                    style={{ width: '320px', maxHeight: '380px', overflowY: 'auto', zIndex: 1050 }}
                  >
                    <div className="d-flex justify-content-between align-items-center px-2 py-1 border-bottom mb-2">
                      <span className="fw-bold small">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-decoration-none"
                          onClick={handleMarkAllRead}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length > 0 ? (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className="fb-rail-link flex-column align-items-start gap-0 py-2 mb-1"
                          style={{
                            backgroundColor: n.isRead ? 'transparent' : 'var(--fb-blue-soft)',
                          }}
                        >
                          <div className="small">{n.message}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--fb-text-muted)' }}>
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="text-center small py-3" style={{ color: 'var(--fb-text-muted)' }}>
                        No notifications yet
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="fb-icon-circle"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>

              {/* Profile */}
              <Link
                to="/profile"
                className="d-flex align-items-center gap-2 text-decoration-none ps-1"
                style={{ color: 'var(--fb-text)' }}
                title="My Profile"
              >
                <UserAvatar user={user} size={36} fontSize="0.8rem" />
              </Link>

              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Log out of SpotMyStuff?',
                    message: 'You can log back in anytime with your university account.',
                    confirmText: 'Log out',
                    variant: 'danger',
                  });
                  if (ok) logout();
                }}
                className="fb-icon-circle d-none d-sm-inline-flex"
                title="Log out"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="fb-icon-circle"
                title="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <Link className="btn btn-sm btn-light fw-semibold rounded-pill px-3" to="/login">
                Log In
              </Link>
              <Link
                className="btn btn-sm btn-primary fw-semibold rounded-pill px-3"
                style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                to="/signup"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Bottom Tab Bar (Instagram-style) */}
      {user && (
        <div className="d-flex d-md-none mobile-bottom-nav">
          <Link
            to="/"
            className="text-decoration-none d-flex flex-column align-items-center"
            style={{ color: isFeed ? 'var(--fb-blue)' : 'var(--fb-text-muted)' }}
          >
            <HomeIcon size={21} />
          </Link>
          <Link
            to="/marketplace"
            className="text-decoration-none d-flex flex-column align-items-center"
            style={{ color: isMarket ? 'var(--fb-blue)' : 'var(--fb-text-muted)' }}
          >
            <ShoppingBag size={21} />
          </Link>
          <Link
            to="/post-lost"
            className="text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
            style={{
              width: 34,
              height: 34,
              backgroundColor: 'var(--fb-blue)',
              color: '#fff',
            }}
          >
            <Plus size={20} />
          </Link>
          <Link
            to="/messages"
            className="text-decoration-none position-relative d-flex flex-column align-items-center"
            style={{ color: isMessages ? 'var(--fb-blue)' : 'var(--fb-text-muted)' }}
          >
            <MessageCircle size={21} />
            {unreadMsgs > 0 && (
              <span
                className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                style={{ fontSize: '0.55rem' }}
              >
                {unreadMsgs}
              </span>
            )}
          </Link>
          <Link
            to="/profile"
            className="text-decoration-none d-flex flex-column align-items-center"
            style={{
              color: location.pathname === '/profile' ? 'var(--fb-blue)' : 'var(--fb-text-muted)',
            }}
          >
            <UserIcon size={21} />
          </Link>
        </div>
      )}
    </>
  );
};

export default Navbar;
