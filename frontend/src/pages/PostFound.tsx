import { useEffect, useState } from 'react';
import API from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import { CAMPUS_COORDS, CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';
import { useToast } from '../context/ToastContext';

const PostFound = () => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [eventDate, setEventDate] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (title.trim().length < 3) {
      setDuplicates([]);
      return;
    }
    const t = setTimeout(() => {
      API.get(`/found/check-duplicate?title=${encodeURIComponent(title.trim())}`)
        .then((res) => setDuplicates(res.data || []))
        .catch(() => setDuplicates([]));
    }, 350);
    return () => clearTimeout(t);
  }, [title]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.length > 0) {
      setImages(files);
      setPreviews(files.map((f) => URL.createObjectURL(f)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('location', location);
    formData.append('category', category);
    if (eventDate) formData.append('eventDate', eventDate);
    formData.append('isUrgent', String(isUrgent));
    const coords = CAMPUS_COORDS[location.trim()];
    if (coords) {
      formData.append('lat', String(coords.lat));
      formData.append('lng', String(coords.lng));
    }
    images.forEach((img) => formData.append('images', img));

    try {
      await API.post('/found', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showToast('Found report published!', 'success');
      navigate('/');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error uploading. Please try again.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 py-5" style={{ background: '#fcfcfc' }}>
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-6 col-md-8">
            
            {/* Back Button */}
            <Link to="/" className="text-decoration-none text-muted small d-flex align-items-center mb-4">
              <span className="me-2">←</span> Back to Home
            </Link>

            <div className="card border-0 shadow-lg p-4 p-md-5" style={{ borderRadius: '24px' }}>
              <div className="text-center mb-4">
                {/* Icon Circle - Green for Found */}
                <div className="bg-success-subtle text-success rounded-circle d-inline-flex align-items-center justify-content-center mb-3" 
                     style={{ width: '60px', height: '60px' }}>
                  <span className="fs-3">🎁</span>
                </div>
                <h2 className="fw-bold text-dark">Report Found Item</h2>
                <p className="text-muted small">Help someone find their belongings by providing accurate details.</p>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Image Preview / Upload Area */}
                <div className="mb-4 text-center">
                  <label htmlFor="found-upload" className="w-100 cursor-pointer">
                    <div className="border border-2 border-dashed rounded-4 p-4" 
                         style={{ 
                           borderColor: '#198754', 
                           backgroundColor: previews.length > 0 ? 'transparent' : '#f0fff4',
                           cursor: 'pointer'
                         }}>
                      {previews.length > 0 ? (
                        <div className="d-flex flex-wrap justify-content-center gap-2">
                          {previews.map((src, idx) => (
                            <img key={idx} src={src} alt={`Preview ${idx + 1}`} className="img-fluid rounded-3 shadow-sm" style={{ maxHeight: '140px' }} />
                          ))}
                        </div>
                      ) : (
                        <div className="py-3">
                          <p className="mb-1 fw-bold text-success">📸 Upload photos (up to 4)</p>
                          <p className="text-muted small mb-0">Multiple photos help owners identify it quickly</p>
                        </div>
                      )}
                    </div>
                  </label>
                  <input id="found-upload" type="file" multiple className="d-none" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                </div>

                <div className="form-floating mb-3">
                  <input 
                    type="text" 
                    className="form-control border-0 bg-light shadow-none" 
                    id="foundTitle" 
                    placeholder="e.g. Leather Wallet" 
                    style={{ borderRadius: '12px' }}
                    onChange={(e) => setTitle(e.target.value)} 
                    required 
                  />
                  <label htmlFor="foundTitle" className="text-muted">What did you find?</label>
                </div>

                {duplicates.length > 0 && (
                  <div className="alert alert-warning border-0 rounded-3 small mb-3">
                    <strong>Similar active found reports already exist:</strong>
                    <ul className="mb-0 mt-1 ps-3">
                      {duplicates.map((d) => (
                        <li key={d.id}>
                          <Link to={`/found/${d.id}`} className="fw-bold text-dark">
                            {d.title}
                          </Link>{' '}
                          ({d.location})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="form-floating mb-3">
                  <select
                    className="form-select border-0 bg-light shadow-none"
                    id="foundCategory"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ borderRadius: '12px' }}
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <label htmlFor="foundCategory" className="text-muted">Category</label>
                </div>

                <div className="form-floating mb-3">
                  <input 
                    type="text" 
                    className="form-control border-0 bg-light shadow-none" 
                    id="foundLoc" 
                    list="found-campus-locations"
                    placeholder="Location" 
                    style={{ borderRadius: '12px' }}
                    onChange={(e) => setLocation(e.target.value)} 
                    required 
                  />
                  <label htmlFor="foundLoc" className="text-muted">Where did you find it?</label>
                  <datalist id="found-campus-locations">
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>

                <div className="form-floating mb-4">
                  <textarea 
                    className="form-control border-0 bg-light shadow-none" 
                    id="foundDesc" 
                    placeholder="Description" 
                    style={{ borderRadius: '12px', height: '120px' }}
                    onChange={(e) => setDescription(e.target.value)} 
                    required
                  ></textarea>
                  <label htmlFor="foundDesc" className="text-muted">Provide a short description...</label>
                </div>

                <div className="row g-3 mb-4 align-items-center">
                  <div className="col-sm-7">
                    <label htmlFor="foundEventDate" className="form-label small text-muted mb-1">Date Found (optional)</label>
                    <input
                      type="date"
                      id="foundEventDate"
                      className="form-control border-0 bg-light shadow-none"
                      style={{ borderRadius: '12px' }}
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-5 pt-sm-3">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="foundUrgent"
                        checked={isUrgent}
                        onChange={(e) => setIsUrgent(e.target.checked)}
                      />
                      <label className="form-check-label small fw-bold text-success" htmlFor="foundUrgent">
                        ⚡ High Priority / Urgent
                      </label>
                    </div>
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="btn btn-success btn-lg w-100 shadow-sm border-0 py-3 mt-2" 
                  style={{ borderRadius: '14px', fontWeight: '700' }}
                  disabled={loading}
                >
                  {loading ? (
                    <><span className="spinner-border spinner-border-sm me-2"></span> Posting...</>
                  ) : 'Post Found Report'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PostFound;