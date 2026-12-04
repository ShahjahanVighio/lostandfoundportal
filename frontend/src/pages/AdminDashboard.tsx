import { useEffect, useState } from 'react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import UserAvatar from '../components/UserAvatar';
import { exportToCsv } from '../utils/csvExport';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';

const AdminDashboard = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [lostItems, setLostItems] = useState<any[]>([]);
  const [foundItems, setFoundItems] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [trashItems, setTrashItems] = useState<any[]>([]);
  const [flags, setFlags] = useState<any[]>([]);
  const [etlData, setEtlData] = useState<any>(null);
  const [explainData, setExplainData] = useState<any>(null);
  const [viewsData, setViewsData] = useState<any>(null);
  const [deskOpen, setDeskOpen] = useState(false);
  const [deskForm, setDeskForm] = useState({
    title: '',
    description: '',
    location: 'Main Gate',
    category: 'Other',
  });
  const [tab, setTab] = useState<'items' | 'claims' | 'users' | 'analytics' | 'audit' | 'trash' | 'flags' | 'adbms'>('items');
  const [loading, setLoading] = useState(true);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const [lostRes, foundRes, usersRes, claimsRes, analyticsRes, auditRes, trashRes, flagsRes] = await Promise.all([
        API.get('/lost?limit=100'),
        API.get('/found?limit=100'),
        API.get('/admin/users'),
        API.get('/admin/claims'),
        API.get('/admin/analytics'),
        API.get('/admin/audit-logs'),
        API.get('/admin/trash'),
        API.get('/flags/admin'),
      ]);

      setLostItems(lostRes.data.data || lostRes.data);
      setFoundItems(foundRes.data.data || foundRes.data);
      setUsers(usersRes.data);
      setClaims(claimsRes.data);
      setAnalytics(analyticsRes.data);
      setAuditLogs(auditRes.data || []);
      setTrashItems(trashRes.data || []);
      setFlags(flagsRes.data || []);
    } catch (err) {
      console.error("Admin data fetch error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const deleteItem = async (id: number, type: 'lost' | 'found') => {
    const ok = await confirm({
      title: 'Delete item?',
      message: 'This action will move the item to trash or remove it.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (ok) {
      try {
        await API.delete(`/admin/${type}/${id}`);
        showToast('Item deleted', 'info');
        fetchAdminData();
      } catch (err) {
        showToast('Error deleting item', 'danger');
      }
    }
  };

  const handleClaimAction = async (id: number, action: 'approve' | 'reject') => {
    try {
      await API.patch(`/admin/claims/${id}/${action}`);
      showToast(`Claim ${action}d`, 'success');
      fetchAdminData();
    } catch (err) {
      showToast(`Error trying to ${action} claim`, 'danger');
    }
  };

  const handleToggleRole = async (targetUser: any) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    const ok = await confirm({
      title: `Change user role to ${nextRole.toUpperCase()}?`,
      message: `${targetUser.name} will be granted ${nextRole} permissions.`,
      confirmText: 'Change Role',
      variant: 'primary',
    });
    if (!ok) return;
    try {
      await API.patch(`/admin/users/${targetUser.id}/role`, { role: nextRole });
      showToast(`Updated ${targetUser.name} to ${nextRole}`, 'success');
      fetchAdminData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update user role', 'danger');
    }
  };

  const handleRestore = async (type: 'lost' | 'found', id: number) => {
    try {
      await API.patch(`/admin/trash/${type}/${id}/restore`);
      showToast('Item restored from trash', 'success');
      fetchAdminData();
    } catch {
      showToast('Failed to restore item', 'danger');
    }
  };

  const handlePurge = async (type: 'lost' | 'found', id: number) => {
    const ok = await confirm({
      title: 'Permanently delete item?',
      message: 'This item and its uploaded images will be permanently erased.',
      confirmText: 'Delete Forever',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await API.delete(`/admin/trash/${type}/${id}/purge`);
      showToast('Item permanently deleted', 'info');
      fetchAdminData();
    } catch {
      showToast('Failed to purge item', 'danger');
    }
  };

  const handleRunEtl = async () => {
    try {
      const res = await API.post('/admin/adbms/etl');
      setEtlData(res.data);
      showToast(`KDD ETL completed (${res.data.totalFacts} facts loaded)`, 'success');
    } catch {
      showToast('Failed to run ETL', 'danger');
    }
  };

  const handleRunExplain = async () => {
    try {
      const res = await API.get('/admin/adbms/explain?keyword=charger');
      setExplainData(res.data);
      showToast('EXPLAIN ANALYZE plan loaded', 'info');
    } catch {
      showToast('Failed to run EXPLAIN ANALYZE', 'danger');
    }
  };

  const handleLoadViews = async () => {
    try {
      const res = await API.get('/admin/adbms/views');
      setViewsData(res.data);
      showToast('External SQL Views loaded', 'info');
    } catch {
      showToast('Failed to load views', 'danger');
    }
  };

  const handleArchiveOld = async () => {
    try {
      const res = await API.post('/admin/adbms/archive', { days: 30 });
      showToast(`Archive procedure ran (${res.data.archivedCount} total archived)`, 'success');
      fetchAdminData();
    } catch {
      showToast('Failed to run archive procedure', 'danger');
    }
  };

  const handleFlagAction = async (id: number, status: 'reviewed' | 'dismissed') => {
    try {
      await API.patch(`/flags/admin/${id}/${status}`);
      showToast(`Flag marked as ${status}`, 'info');
      fetchAdminData();
    } catch {
      showToast('Failed to update flag', 'danger');
    }
  };

  const handleDeskIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/desk-intake', deskForm);
      showToast(`Logged walk-in item with tag ${res.data.deskTagCode}`, 'success');
      setDeskOpen(false);
      setDeskForm({ title: '', description: '', location: 'Main Gate', category: 'Other' });
      fetchAdminData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to log desk intake', 'danger');
    }
  };

  const getItemTitle = (itemType: string, itemId: number) => {
    const list = itemType === 'lost' ? lostItems : foundItems;
    return list.find((i) => i.id === itemId)?.title || `#${itemId}`;
  };

  const pendingClaimsCount = claims.filter((c) => c.status === 'pending').length;

  if (loading) return <div className="text-center mt-5 p-5"><div className="spinner-border text-dark"></div></div>;

  return (
    <div className="min-vh-100 bg-light pb-5">
      {/* --- Admin Header Section --- */}
      <div className="bg-dark text-white py-5 mb-4 shadow">
        <div className="container">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h1 className="fw-bold mb-1" style={{ letterSpacing: '-1px' }}>🛠️ Control Center</h1>
              <p className="text-muted mb-0">Manage community reports and registered members</p>
            </div>
            <button onClick={fetchAdminData} className="btn btn-outline-light btn-sm rounded-pill px-3">
              Refresh Data
            </button>
          </div>

          {/* --- Quick Stats --- */}
          <div className="row mt-4 g-3">
            <div className="col-md-3">
              <div className="card bg-secondary text-white border-0 shadow-sm p-3 rounded-4">
                <small className="opacity-75">Total Users</small>
                <h3 className="fw-bold m-0">{users.length}</h3>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-danger text-white border-0 shadow-sm p-3 rounded-4">
                <small className="opacity-75">Lost Reports</small>
                <h3 className="fw-bold m-0">{lostItems.length}</h3>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-success text-white border-0 shadow-sm p-3 rounded-4">
                <small className="opacity-75">Found Items</small>
                <h3 className="fw-bold m-0">{foundItems.length}</h3>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-warning text-dark border-0 shadow-sm p-3 rounded-4">
                <small className="opacity-75">Pending Claims</small>
                <h3 className="fw-bold m-0">{pendingClaimsCount}</h3>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        {/* --- Aesthetic Tab Navigation --- */}
        <div className="d-flex bg-white p-2 rounded-pill shadow-sm mb-4 border w-fit-content mx-auto" style={{ width: 'fit-content' }}>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'items' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('items')}
          >
            All Items
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'claims' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('claims')}
          >
            Claims ({claims.length})
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'users' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('users')}
          >
            User Database
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'analytics' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('analytics')}
          >
            Analytics
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'audit' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('audit')}
          >
            Audit Logs
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'trash' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('trash')}
          >
            Trash ({trashItems.length})
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'flags' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('flags')}
          >
            Flags ({flags.filter((f) => f.status === 'pending').length})
          </button>
          <button 
            className={`btn rounded-pill px-4 fw-bold ${tab === 'adbms' ? 'btn-dark' : 'btn-light'}`}
            onClick={() => setTab('adbms')}
          >
            ADBMS Lab
          </button>
        </div>

        <div className="d-flex justify-content-end mb-3 gap-2">
          {tab === 'items' && (
            <>
              <button
                className="btn btn-sm btn-dark rounded-pill px-3"
                onClick={() => setDeskOpen(true)}
              >
                🏷️ Log Walk-In Desk Item
              </button>
              <button
                className="btn btn-sm btn-outline-dark rounded-pill px-3"
              onClick={() =>
                exportToCsv('spotmystuff_items.csv', [
                  ...lostItems.map((i) => ({ type: 'lost', id: i.id, title: i.title, category: i.category, location: i.location, status: i.status, createdAt: i.createdAt })),
                  ...foundItems.map((i) => ({ type: 'found', id: i.id, title: i.title, category: i.category, location: i.location, status: i.status, createdAt: i.createdAt })),
                ])
              }
            >
              ⬇ Export Items CSV
              </button>
            </>
          )}
          {tab === 'claims' && (
            <button
              className="btn btn-sm btn-outline-dark rounded-pill px-3"
              onClick={() =>
                exportToCsv(
                  'spotmystuff_claims.csv',
                  claims.map((c) => ({ id: c.id, itemType: c.itemType, itemId: c.itemId, claimant: c.user?.email, status: c.status, otp: c.otp, createdAt: c.createdAt })),
                )
              }
            >
              ⬇ Export Claims CSV
            </button>
          )}
          {tab === 'audit' && (
            <button
              className="btn btn-sm btn-outline-dark rounded-pill px-3"
              onClick={() =>
                exportToCsv(
                  'spotmystuff_audit_logs.csv',
                  auditLogs.map((l) => ({ id: l.id, tableName: l.tableName, recordId: l.recordId, action: l.action, createdAt: l.createdAt })),
                )
              }
            >
              ⬇ Export Audit CSV
            </button>
          )}
        </div>

        {tab === 'items' ? (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">Item Details</th>
                    <th>Type</th>
                    <th>Location</th>
                    <th>Reporter</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {[...lostItems.map(i => ({...i, type: 'lost'})), ...foundItems.map(i => ({...i, type: 'found'}))].map((item) => (
                    <tr key={`${item.type}-${item.id}`}>
                      <td className="ps-4 py-3">
                        <div className="fw-bold text-dark">{item.title}</div>
                        <small className="text-muted">ID: #{item.id}</small>
                      </td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-2 ${item.type === 'lost' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'}`}>
                          {item.type.toUpperCase()}
                        </span>
                      </td>
                      <td className="text-muted small">{item.location}</td>
                      <td>
                        <div className="fw-medium small text-dark">{item.createdBy?.name || 'Unknown'}</div>
                        <div className="text-muted" style={{ fontSize: '0.7rem' }}>{item.createdBy?.email}</div>
                      </td>
                      <td className="text-end pe-4">
                        <button className="btn btn-sm btn-outline-danger border-0 rounded-circle" 
                                style={{ width: '32px', height: '32px', padding: '0' }}
                                onClick={() => deleteItem(item.id, item.type as any)}>
                          🗑️
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'claims' ? (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">Item</th>
                    <th>Type</th>
                    <th>Claimant</th>
                    <th>OTP</th>
                    <th>Status</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {claims.length > 0 ? claims.map((c) => (
                    <tr key={c.id}>
                      <td className="ps-4 py-3">
                        <div className="fw-bold text-dark text-capitalize">{getItemTitle(c.itemType, c.itemId)}</div>
                        <small className="text-muted">Claim #{c.id}</small>
                      </td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-2 ${c.itemType === 'lost' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'}`}>
                          {c.itemType?.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div className="fw-medium small text-dark">{c.user?.name || 'Unknown'}</div>
                        <div className="text-muted" style={{ fontSize: '0.7rem' }}>{c.user?.email}</div>
                      </td>
                      <td className="fw-bold">{c.otp}</td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-2 text-uppercase ${
                          c.status === 'approved' ? 'bg-success' : c.status === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="text-end pe-4">
                        {c.status === 'pending' && (
                          <div className="d-inline-flex gap-2">
                            <button
                              className="btn btn-sm btn-success rounded-pill px-3"
                              onClick={() => handleClaimAction(c.id, 'approve')}
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger rounded-pill px-3"
                              onClick={() => handleClaimAction(c.id, 'reject')}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">No claims submitted yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'analytics' ? (
          <div className="row g-4">
            <div className="col-md-4">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="text-muted text-uppercase small fw-bold">Recovery Rate</h6>
                <h2 className="display-5 fw-bold text-success mb-1">{analytics?.recoveryRate ?? 0}%</h2>
                <p className="text-muted small mb-0">
                  {analytics?.totalResolved ?? 0} resolved out of {(analytics?.totalLost ?? 0) + (analytics?.totalFound ?? 0)} total reports
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="text-muted text-uppercase small fw-bold mb-3">Top Campus Hotspots</h6>
                {analytics?.topLocations?.length ? analytics.topLocations.map((loc: any) => (
                  <div key={loc.location} className="d-flex justify-content-between py-1 border-bottom small">
                    <span className="fw-medium">{loc.location}</span>
                    <span className="badge bg-dark rounded-pill">{loc.count}</span>
                  </div>
                )) : <p className="text-muted small mb-0">No location data yet.</p>}
              </div>
            </div>
            <div className="col-md-4">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="text-muted text-uppercase small fw-bold mb-3">Category Breakdown</h6>
                {analytics?.categoryBreakdown?.length ? analytics.categoryBreakdown.map((cat: any) => (
                  <div key={cat.category} className="d-flex justify-content-between py-1 border-bottom small">
                    <span className="fw-medium">{cat.category}</span>
                    <span className="badge bg-primary-subtle text-primary rounded-pill">{cat.count}</span>
                  </div>
                )) : <p className="text-muted small mb-0">No category data yet.</p>}
              </div>
            </div>
            <div className="col-md-6">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="text-muted text-uppercase small fw-bold mb-3">🏆 Top Campus Helpers Leaderboard</h6>
                {analytics?.leaderboard?.length ? analytics.leaderboard.map((h: any) => (
                  <div key={h.id} className="d-flex justify-content-between align-items-center py-2 border-bottom small">
                    <div>
                      <span className="badge bg-warning text-dark me-2">#{h.rank}</span>
                      <strong>{h.name}</strong>
                    </div>
                    <span className="text-muted">
                      {h.foundCount} found • <strong className="text-success">{h.resolvedCount} resolved</strong>
                    </span>
                  </div>
                )) : <p className="text-muted small mb-0">No helper activity yet.</p>}
              </div>
            </div>
            <div className="col-md-6">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="text-muted text-uppercase small fw-bold mb-3">📈 Monthly Report Trends</h6>
                {analytics?.monthlyTrends?.length ? analytics.monthlyTrends.map((m: any) => (
                  <div key={m.label} className="d-flex justify-content-between align-items-center py-2 border-bottom small">
                    <span className="fw-medium">{m.label}</span>
                    <span>
                      <strong>{m.total}</strong> total ({m.resolved} resolved){' '}
                      <span className={`badge ms-1 ${m.delta >= 0 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                        {m.delta >= 0 ? `+${m.delta}` : m.delta}
                      </span>
                    </span>
                  </div>
                )) : <p className="text-muted small mb-0">No monthly data yet.</p>}
              </div>
            </div>
          </div>
        ) : tab === 'audit' ? (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">Time</th>
                    <th>Table</th>
                    <th>Action</th>
                    <th>Record ID</th>
                    <th>Snapshot Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length > 0 ? auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="ps-4 small text-muted">{new Date(log.createdAt).toLocaleString()}</td>
                      <td className="fw-bold small">{log.tableName}</td>
                      <td>
                        <span className={`badge rounded-pill ${
                          log.action === 'INSERT' ? 'bg-success-subtle text-success' :
                          log.action === 'DELETE' ? 'bg-danger-subtle text-danger' : 'bg-warning-subtle text-dark'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="small">#{log.recordId}</td>
                      <td className="small text-muted" style={{ maxWidth: '340px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {JSON.stringify(log.newData || log.oldData)}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">No audit events recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'trash' ? (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">Item</th>
                    <th>Type</th>
                    <th>Deleted At</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trashItems.length > 0 ? trashItems.map((item) => (
                    <tr key={`trash-${item.type}-${item.id}`}>
                      <td className="ps-4 py-3">
                        <div className="fw-bold text-dark">{item.title}</div>
                        <small className="text-muted">{item.location}</small>
                      </td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-2 ${item.type === 'lost' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'}`}>
                          {item.type.toUpperCase()}
                        </span>
                      </td>
                      <td className="small text-muted">{new Date(item.deletedAt).toLocaleString()}</td>
                      <td className="text-end pe-4">
                        <div className="d-inline-flex gap-2">
                          <button
                            className="btn btn-sm btn-outline-success rounded-pill px-3"
                            onClick={() => handleRestore(item.type, item.id)}
                          >
                            Restore
                          </button>
                          <button
                            className="btn btn-sm btn-outline-danger rounded-pill px-3"
                            onClick={() => handlePurge(item.type, item.id)}
                          >
                            Delete Forever
                          </button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={4} className="text-center text-muted py-4">Trash is empty.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'flags' ? (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">Item</th>
                    <th>Reason</th>
                    <th>Flagged By</th>
                    <th>Status</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {flags.length > 0 ? flags.map((f) => (
                    <tr key={f.id}>
                      <td className="ps-4 py-3">
                        <div className="fw-bold text-dark">{f.itemTitle}</div>
                        <small className="text-muted">{f.itemType?.toUpperCase()} #{f.itemId}</small>
                      </td>
                      <td className="small">{f.reason}</td>
                      <td className="small text-muted">{f.user?.email}</td>
                      <td>
                        <span className={`badge rounded-pill ${
                          f.status === 'reviewed' ? 'bg-success' : f.status === 'dismissed' ? 'bg-secondary' : 'bg-warning text-dark'
                        }`}>
                          {f.status}
                        </span>
                      </td>
                      <td className="text-end pe-4">
                        {f.status === 'pending' && (
                          <div className="d-inline-flex gap-2">
                            <button
                              className="btn btn-sm btn-outline-danger rounded-pill px-3"
                              onClick={async () => {
                                await deleteItem(f.itemId, f.itemType);
                                await handleFlagAction(f.id, 'reviewed');
                              }}
                            >
                              Move to Trash
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                              onClick={() => handleFlagAction(f.id, 'dismissed')}
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">No flagged reports.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'adbms' ? (
          <div className="row g-4">
            <div className="col-12">
              <div className="card border-0 shadow-sm rounded-4 p-4">
                <h5 className="fw-bold mb-2">🧪 PostgreSQL ADBMS Lab</h5>
                <p className="text-muted small mb-3">
                  Execute Star Schema KDD ETL, inspect live EXPLAIN (ANALYZE, BUFFERS) plans, query External RBAC Views, and run Stored Procedures.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <button className="btn btn-dark btn-sm rounded-pill px-4" onClick={handleRunEtl}>
                    Run KDD ETL (Star Schema)
                  </button>
                  <button className="btn btn-outline-primary btn-sm rounded-pill px-4" onClick={handleRunExplain}>
                    Run EXPLAIN ANALYZE
                  </button>
                  <button className="btn btn-outline-success btn-sm rounded-pill px-4" onClick={handleLoadViews}>
                    Inspect External SQL Views
                  </button>
                  <button className="btn btn-outline-secondary btn-sm rounded-pill px-4" onClick={handleArchiveOld}>
                    Archive Resolved (&gt;30d)
                  </button>
                </div>
              </div>
            </div>

            {etlData && (
              <div className="col-md-6">
                <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                  <h6 className="fw-bold mb-3">⭐ Star Schema Fact Summary ({etlData.totalFacts} facts)</h6>
                  {etlData.olapByCategory?.map((row: any) => (
                    <div key={row.category} className="d-flex justify-content-between py-1 border-bottom small">
                      <span>{row.category}</span>
                      <span><strong>{row.total}</strong> ({row.resolved} resolved)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {explainData && (
              <div className="col-md-6">
                <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                  <h6 className="fw-bold mb-2">⚡ EXPLAIN ANALYZE Plans</h6>
                  <div className="small mb-2">
                    <strong>FTS GIN Plan Node:</strong>{' '}
                    <span className="badge bg-info text-dark">{explainData.ftsPlan?.Plan?.['Node Type']}</span>{' '}
                    ({explainData.ftsPlan?.['Execution Time']} ms)
                  </div>
                  <div className="small">
                    <strong>Partitioned Activity Logs Node:</strong>{' '}
                    <span className="badge bg-success">{explainData.partitionPlan?.Plan?.['Node Type']}</span>{' '}
                    ({explainData.partitionPlan?.['Execution Time']} ms)
                  </div>
                </div>
              </div>
            )}

            {viewsData && (
              <div className="col-12">
                <div className="card border-0 shadow-sm rounded-4 p-4">
                  <h6 className="fw-bold mb-2">👁️ External Schema View (v_public_lost_items)</h6>
                  <pre className="bg-light p-3 rounded-3 small mb-0" style={{ maxHeight: '220px', overflow: 'auto' }}>
                    {JSON.stringify(viewsData.publicLost, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-light">
                  <tr className="text-muted small text-uppercase">
                    <th className="ps-4">User</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Joined Date</th>
                    <th className="text-end pe-4">Role Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="ps-4 py-3">
                        <div className="d-flex align-items-center gap-3">
                          <UserAvatar user={user} size={35} fontSize="0.85rem" />
                          <div className="fw-bold">{user.name}</div>
                        </div>
                      </td>
                      <td className="text-muted">{user.email}</td>
                      <td>
                        <span className="badge bg-info-subtle text-info rounded-pill px-3 py-2 text-uppercase" style={{ fontSize: '0.7rem' }}>
                          {user.role}
                        </span>
                      </td>
                      <td className="text-muted small">{new Date(user.createdAt).toLocaleDateString()}</td>
                      <td className="text-end pe-4">
                        <button
                          type="button"
                          disabled={user.id === currentUser?.id}
                          onClick={() => handleToggleRole(user)}
                          className={`btn btn-sm rounded-pill px-3 ${
                            user.role === 'admin' ? 'btn-outline-secondary' : 'btn-outline-dark'
                          }`}
                        >
                          {user.id === currentUser?.id
                            ? 'Current Admin'
                            : user.role === 'admin'
                            ? 'Demote to User'
                            : 'Make Admin'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {deskOpen && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-0 pb-0">
                <h5 className="modal-title fw-bold">🏷️ Walk-In Desk Intake</h5>
                <button type="button" className="btn-close" onClick={() => setDeskOpen(false)}></button>
              </div>
              <form onSubmit={handleDeskIntake}>
                <div className="modal-body">
                  <div className="mb-2">
                    <label className="form-label small fw-bold">Item Title</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deskForm.title}
                      onChange={(e) => setDeskForm({ ...deskForm, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <label className="form-label small fw-bold">Category</label>
                      <select
                        className="form-select"
                        value={deskForm.category}
                        onChange={(e) => setDeskForm({ ...deskForm, category: e.target.value })}
                      >
                        {ITEM_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold">Drop-off Location</label>
                      <select
                        className="form-select"
                        value={deskForm.location}
                        onChange={(e) => setDeskForm({ ...deskForm, location: e.target.value })}
                      >
                        {CAMPUS_LOCATIONS.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="form-label small fw-bold">Description</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={deskForm.description}
                      onChange={(e) => setDeskForm({ ...deskForm, description: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="modal-footer border-0 pt-0">
                  <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => setDeskOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-dark rounded-pill px-4">
                    Generate Desk Tag &amp; Save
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

export default AdminDashboard;