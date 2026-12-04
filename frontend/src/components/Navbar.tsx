import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import API from '../api/axios';
import UserAvatar from './UserAvatar';

const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { socket, pushPermission, requestPushPermission } = useSocket();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await API.get('/notifications');
      setNotifications(res.data?.items || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Ignore transient errors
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

  // Real-time Socket.IO updates for notifications and direct messages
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

  return (
    <nav className="navbar navbar-expand-lg sticky-top" 
         style={{ 
           backdropFilter: 'blur(15px)', 
           backgroundColor: 'rgba(33, 37, 41, 0.95)', 
           borderBottom: '1px solid rgba(255,255,255,0.1)' 
         }}>
      <div className="container py-1">
        {/* Brand Logo */}
        <Link className="navbar-brand fw-bolder fs-4 d-flex align-items-center gap-2" to="/" 
              style={{ 
                background: 'linear-gradient(to right, #ffffff, #00d4ff)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '-0.8px'
              }}>
          <img src="/logo.svg" alt="Spotmystuff Logo" width={30} height={30} className="rounded-2" />
          <span>Spot<span style={{ color: '#00d4ff', WebkitTextFillColor: '#00d4ff' }}>my</span>stuff</span>
        </Link>
        
        <button className="navbar-toggler border-0 shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav">
          <span className="navbar-toggler-icon" style={{ filter: 'invert(1)' }}></span>
        </button>

        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-4">
            <li className="nav-item">
              <Link className="nav-link px-3 text-light opacity-75" to="/">Home</Link>
            </li>
            
            {user && (
              <>
                <li className="nav-item">
                  <Link className="nav-link px-3" to="/post-lost" style={{ color: '#ff6b6b' }}>
                    <i className="bi bi-plus-circle me-1"></i> Report Lost
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="nav-link px-3" to="/post-found" style={{ color: '#51cf66' }}>
                    <i className="bi bi-search me-1"></i> Report Found
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="nav-link px-3" to="/marketplace" style={{ color: '#74c0fc' }}>
                    🛒 Marketplace
                  </Link>
                </li>
              </>
            )}
          </ul>

          <div className="navbar-nav ms-auto align-items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-sm btn-outline-light rounded-circle me-1"
              style={{ width: '36px', height: '36px', padding: 0 }}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            {user ? (
              <>
                {/* ✅ STRICT ADMIN CHECK: Sirf admin ko nazar aayega */}
                {user.role === 'admin' && (
                  <Link to="/admin" className="btn btn-sm px-3 me-2" 
                        style={{ 
                          backgroundColor: '#fcc419', 
                          color: '#000', 
                          fontWeight: '700', 
                          borderRadius: '8px',
                          fontSize: '0.75rem',
                          boxShadow: '0 0 10px rgba(252, 196, 25, 0.3)'
                        }}>
                    ADMIN PANEL
                  </Link>
                )}
                
                <Link className="nav-link text-light px-3 small opacity-75" to="/profile">
                  My Profile
                </Link>

                <Link className="nav-link text-light px-3 small position-relative" to="/messages">
                  💬 Messages
                  {unreadMsgs > 0 && (
                    <span className="badge bg-danger rounded-pill ms-1" style={{ fontSize: '0.65rem' }}>
                      {unreadMsgs}
                    </span>
                  )}
                </Link>

                {pushPermission === 'default' && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info rounded-pill px-2 me-2"
                    style={{ fontSize: '0.72rem' }}
                    onClick={requestPushPermission}
                    title="Enable browser push notifications"
                  >
                    Enable Push
                  </button>
                )}

                {/* Notifications Bell */}
                <div className="position-relative me-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light position-relative rounded-circle"
                    style={{ width: '36px', height: '36px', padding: 0 }}
                    onClick={() => setShowNotifs((prev) => !prev)}
                    title="Notifications"
                  >
                    🔔
                    {unreadCount > 0 && (
                      <span
                        className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                        style={{ fontSize: '0.65rem' }}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {showNotifs && (
                    <div
                      className="card shadow-lg border-0 position-absolute end-0 mt-2 p-2"
                      style={{ width: '310px', maxHeight: '360px', overflowY: 'auto', zIndex: 1050, borderRadius: '14px' }}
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
                            className={`btn btn-sm text-start w-100 mb-1 rounded-3 ${
                              n.isRead ? 'btn-light text-muted' : 'bg-primary-subtle text-dark fw-medium'
                            }`}
                          >
                            <div className="small">{n.message}</div>
                            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                              {new Date(n.createdAt).toLocaleString()}
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="text-center text-muted small py-3">
                          No notifications yet
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="d-flex align-items-center bg-dark-subtle px-2 py-1 rounded-pill me-2 border border-secondary-subtle gap-2">
                  <UserAvatar user={user} size={24} fontSize="0.7rem" />
                  <span className="text-light small fw-medium pe-1">Hi, {user.name}</span>
                </div>
                
                <button 
                  onClick={logout} 
                  className="btn btn-sm px-4" 
                  style={{ 
                    borderRadius: '10px', 
                    border: '1px solid #fa5252', 
                    color: '#fa5252',
                    transition: '0.3s'
                  }}
                  onMouseOver={(e) => { e.currentTarget.style.backgroundColor = '#fa5252'; e.currentTarget.style.color = '#fff'; }}
                  onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#fa5252'; }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link className="nav-link text-light px-3" to="/login">Login</Link>
                <Link className="btn btn-primary btn-sm px-4 py-2 ms-2 shadow-sm" 
                      to="/signup"
                      style={{ borderRadius: '10px', fontWeight: '600' }}>
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;