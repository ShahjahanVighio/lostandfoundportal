import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useToast } from '../context/ToastContext';

const Signup = () => {
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = formData.email.trim().toLowerCase();
    if (!/^[a-zA-Z0-9._%+-]+@shu\.edu\.pk$/i.test(normalizedEmail)) {
      const msg = 'Only @shu.edu.pk email addresses are allowed';
      setError(msg);
      showToast(msg, 'danger');
      return;
    }

    setSubmitting(true);
    try {
      await API.post('/auth/signup', {
        ...formData,
        email: normalizedEmail,
      });
      showToast('Signup successful! Please login.', 'success');
      navigate('/login');
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      const finalMsg = Array.isArray(serverMsg)
        ? serverMsg[0]
        : typeof serverMsg === 'string'
          ? serverMsg
          : 'Signup failed. Please try again.';
      setError(finalMsg);
      showToast(finalMsg, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center py-5"
      style={{ backgroundColor: 'var(--fb-bg)' }}
    >
      <div className="container" style={{ maxWidth: '460px' }}>
        <div className="text-center mb-4">
          <Link to="/" className="d-inline-flex align-items-center gap-2 text-decoration-none">
            <img src="/logo.svg" alt="SpotMyStuff" width={40} height={40} className="rounded-circle" />
            <span className="fw-bold fs-2" style={{ color: 'var(--fb-blue)', letterSpacing: '-0.8px' }}>
              SpotMyStuff
            </span>
          </Link>
        </div>

        <div className="fb-card p-4">
          <h4 className="fw-bold mb-1">Create a new account</h4>
          <p className="small mb-3" style={{ color: 'var(--fb-text-muted)' }}>
            Use your official university email (@shu.edu.pk) to join.
          </p>

          {error && (
            <div className="alert alert-danger border-0 small text-center mb-3 py-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <input
                type="text"
                className="form-control"
                placeholder="Full name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            <div className="mb-3">
              <input
                type="email"
                className="form-control"
                placeholder="name@shu.edu.pk"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="mb-3">
              <input
                type="password"
                className="form-control"
                placeholder="New password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-success w-100 fw-bold py-2 mb-3"
              style={{ backgroundColor: '#42b72a', border: 'none' }}
              disabled={submitting}
            >
              {submitting ? 'Creating account...' : 'Sign Up'}
            </button>
          </form>

          <div className="text-center small">
            <Link to="/login" className="text-decoration-none fw-semibold">
              Already have an account? Log in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
