import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await API.post('/auth/login', { email, password });
      const token = res.data?.access_token;
      const serverUser = res.data?.user;

      if (token) {
        const userData = {
          id: serverUser?.id,
          name: serverUser?.name || email.split('@')[0],
          email: serverUser?.email || email,
          role: serverUser?.role || 'user',
        };
        login(token, userData);
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 50);
      } else {
        setError('Login failed: Token not received.');
      }
    } catch (err: any) {
      const serverError = err.response?.data?.message;
      const finalMessage = Array.isArray(serverError)
        ? serverError[0]
        : typeof serverError === 'string'
          ? serverError
          : 'Invalid email or password.';
      setError(finalMessage);
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center py-5"
      style={{ backgroundColor: 'var(--fb-bg)' }}
    >
      <div className="container" style={{ maxWidth: '980px' }}>
        <div className="row align-items-center g-5">
          {/* Left: Facebook-style Brand Pitch */}
          <div className="col-lg-6 text-center text-lg-start">
            <div className="d-inline-flex align-items-center gap-2 mb-3">
              <img src="/logo.svg" alt="SpotMyStuff" width={46} height={46} className="rounded-circle" />
              <span className="fw-bold fs-2" style={{ color: 'var(--fb-blue)', letterSpacing: '-0.8px' }}>
                SpotMyStuff
              </span>
            </div>
            <h2 className="fw-normal fs-4 mb-2" style={{ color: 'var(--fb-text)' }}>
              Connect with your campus community to recover lost items, return found belongings, and buy or sell safely.
            </h2>
          </div>

          {/* Right: Clean Form Card */}
          <div className="col-lg-5 offset-lg-1">
            <div className="fb-card p-4">
              {error && (
                <div className="alert alert-danger border-0 small text-center mb-3 py-2">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <input
                    type="email"
                    className="form-control form-control-lg"
                    placeholder="University email (@shu.edu.pk)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3">
                  <input
                    type="password"
                    className="form-control form-control-lg"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg w-100 fw-bold mb-3"
                  style={{ backgroundColor: 'var(--fb-blue)', border: 'none' }}
                  disabled={loading}
                >
                  {loading ? 'Logging in...' : 'Log In'}
                </button>
              </form>

              <hr style={{ borderColor: 'var(--fb-border)' }} />

              <div className="text-center pt-1">
                <Link
                  to="/signup"
                  className="btn btn-success fw-bold px-4 py-2"
                  style={{ backgroundColor: '#42b72a', border: 'none' }}
                >
                  Create new account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
