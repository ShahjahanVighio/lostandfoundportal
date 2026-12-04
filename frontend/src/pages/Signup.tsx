import React, { useState } from 'react';
import API from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';

const Signup = () => {
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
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
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center py-5" 
         style={{ background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)' }}>
      
      <div className="col-md-5 col-sm-10">
        <div className="card border-0 shadow-lg p-3" style={{ borderRadius: '25px', backdropFilter: 'blur(10px)', backgroundColor: 'rgba(255, 255, 255, 0.92)' }}>
          <div className="card-body">
            <div className="text-center mb-4">
              <h2 className="fw-bold text-dark mb-1">Create Account</h2>
              <p className="text-muted small">Join our community and help find lost items</p>
            </div>

            {error && (
              <div className="alert alert-danger border-0 small text-center mb-4" 
                   style={{ borderRadius: '12px', backgroundColor: '#ffe5e5', color: '#d9534f' }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-floating mb-3">
                <input
                  type="text"
                  className="form-control border-0 bg-light"
                  id="floatName"
                  placeholder="Full Name"
                  style={{ borderRadius: '12px' }}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  required
                />
                <label htmlFor="floatName" className="text-muted">Full Name</label>
              </div>

              <div className="form-floating mb-1">
                <input
                  type="email"
                  className="form-control border-0 bg-light"
                  id="floatEmail"
                  placeholder="student@shu.edu.pk"
                  style={{ borderRadius: '12px' }}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  required
                />
                <label htmlFor="floatEmail" className="text-muted">University Email (xyz@shu.edu.pk)</label>
              </div>
              <div className="small text-muted mb-3 ms-2">
                Only <strong>@shu.edu.pk</strong> email addresses are allowed.
              </div>

              <div className="form-floating mb-4">
                <input
                  type="password"
                  className="form-control border-0 bg-light"
                  id="floatPass"
                  placeholder="Password"
                  style={{ borderRadius: '12px' }}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required
                />
                <label htmlFor="floatPass" className="text-muted">Password</label>
              </div>

              <button type="submit" 
                      className="btn btn-primary btn-lg w-100 mb-3 shadow-sm border-0"
                      style={{ borderRadius: '12px', padding: '12px', fontWeight: '600', backgroundColor: '#000000' }}>
                Register Now
              </button>
            </form>

            <div className="text-center mt-3">
              <p className="text-muted small">
                Already have an account? 
                <Link to="/login" className="text-primary fw-bold text-decoration-none ms-1">Login here</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;