import { useEffect, useState } from 'react';
import API from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import { CAMPUS_COORDS, CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';
import { useToast } from '../context/ToastContext';

const PostLost = () => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [eventDate, setEventDate] = useState('');
  const [rewardNote, setRewardNote] = useState('');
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
      API.get(`/lost/check-duplicate?title=${encodeURIComponent(title.trim())}`)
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
    if (rewardNote.trim()) formData.append('rewardNote', rewardNote.trim());
    formData.append('isUrgent', String(isUrgent));
    const coords = CAMPUS_COORDS[location.trim()];
    if (coords) {
      formData.append('lat', String(coords.lat));
      formData.append('lng', String(coords.lng));
    }
    images.forEach((img) => formData.append('images', img));

    try {
      await API.post('/lost', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showToast('Lost report published!', 'success');
      navigate('/');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error uploading. Please try again.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 py-5" style={{ background: '#f8f9fa' }}>
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-6 col-md-8">
            
            {/* Navigation Back */}
            <Link to="/" className="text-decoration-none text-muted small d-inline-flex align-items-center mb-4 transition-all hover-translate-x">
              <span className="me-2">←</span> Back to Dashboard
            </Link>

            <div className="card border-0 shadow-lg p-4 p-md-5" style={{ borderRadius: '24px' }}>
              <div className="text-center mb-4">
                <div className="bg-danger-subtle text-danger rounded-circle d-inline-flex align-items-center justify-content-center mb-3" 
                     style={{ width: '64px', height: '64px' }}>
                  <span className="fs-3">📢</span>
                </div>
                <h2 className="fw-bold text-dark">Report Lost Item</h2>
                <p className="text-muted small px-md-4">
                  Please provide as much detail as possible to help others identify your item.
                </p>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Image Upload/Preview Section */}
                <div className="mb-4">
                  <label htmlFor="lost-upload" className="w-100">
                    <div className="border border-2 border-dashed rounded-4 p-4 text-center transition-all" 
                         style={{ 
                           borderColor: '#dc3545', 
                           backgroundColor: previews.length > 0 ? 'transparent' : '#fff5f5',
                           cursor: 'pointer'
                         }}>
                      {previews.length > 0 ? (
                        <div className="d-flex flex-wrap justify-content-center gap-2">
                          {previews.map((src, idx) => (
                            <img key={idx} src={src} alt={`Preview ${idx + 1}`} className="img-fluid rounded-3 shadow-sm" style={{ maxHeight: '140px' }} />
                          ))}
                        </div>
                      ) : (
                        <div className="py-2">
                          <div className="mb-2 fs-4 text-danger">📸</div>
                          <p className="mb-1 fw-bold text-dark">Add Reference Images (up to 4)</p>
                          <p className="text-muted extra-small mb-0">Multiple angles help people recognize the item quickly</p>
                        </div>
                      )}
                    </div>
                  </label>
                  <input id="lost-upload" type="file" multiple className="d-none" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                </div>

                {/* Input Fields with Floating Labels */}
                <div className="form-floating mb-3">
                  <input 
                    type="text" 
                    className="form-control border-0 bg-light shadow-none" 
                    id="lostTitle" 
                    placeholder="Title" 
                    style={{ borderRadius: '12px' }}
                    onChange={(e) => setTitle(e.target.value)} 
                    required 
                  />
                  <label htmlFor="lostTitle" className="text-muted">Item Name (e.g. Wallet, Keys)</label>
                </div>

                {duplicates.length > 0 && (
                  <div className="alert alert-warning border-0 rounded-3 small mb-3">
                    <strong>Similar active lost reports already exist:</strong>
                    <ul className="mb-0 mt-1 ps-3">
                      {duplicates.map((d) => (
                        <li key={d.id}>
                          <Link to={`/lost/${d.id}`} className="fw-bold text-dark">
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
                    id="lostCategory"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ borderRadius: '12px' }}
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <label htmlFor="lostCategory" className="text-muted">Category</label>
                </div>

                <div className="form-floating mb-3">
                  <input 
                    type="text" 
                    className="form-control border-0 bg-light shadow-none" 
                    id="lostLoc" 
                    list="lost-campus-locations"
                    placeholder="Location" 
                    style={{ borderRadius: '12px' }}
                    onChange={(e) => setLocation(e.target.value)} 
                    required 
                  />
                  <label htmlFor="lostLoc" className="text-muted">Last Seen Location</label>
                  <datalist id="lost-campus-locations">
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>

                <div className="form-floating mb-4">
                  <textarea 
                    className="form-control border-0 bg-light shadow-none" 
                    id="lostDesc" 
                    placeholder="Description" 
                    style={{ borderRadius: '12px', height: '130px' }}
                    onChange={(e) => setDescription(e.target.value)} 
                    required
                  ></textarea>
                  <label htmlFor="lostDesc" className="text-muted">Item Details (Color, Brand, Marks...)</label>
                </div>

                <div className="row g-3 mb-4 align-items-center">
                  <div className="col-sm-7">
                    <label htmlFor="lostEventDate" className="form-label small text-muted mb-1">Date Lost (optional)</label>
                    <input
                      type="date"
                      id="lostEventDate"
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
                        id="lostUrgent"
                        checked={isUrgent}
                        onChange={(e) => setIsUrgent(e.target.checked)}
                      />
                      <label className="form-check-label small fw-bold text-danger" htmlFor="lostUrgent">
                        🚨 Mark as Urgent
                      </label>
                    </div>
                  </div>
                </div>

                <div className="form-floating mb-4">
                  <input
                    type="text"
                    className="form-control border-0 bg-light shadow-none"
                    id="lostReward"
                    placeholder="Optional Reward"
                    style={{ borderRadius: '12px' }}
                    value={rewardNote}
                    onChange={(e) => setRewardNote(e.target.value)}
                  />
                  <label htmlFor="lostReward" className="text-muted">Optional Reward Note (e.g. Coffee treat)</label>
                </div>

                {/* Submit Button */}
                <button 
                  type="submit" 
                  className="btn btn-danger btn-lg w-100 shadow-sm border-0 py-3 mt-2" 
                  style={{ 
                    borderRadius: '16px', 
                    fontWeight: '700', 
                    letterSpacing: '0.5px',
                    transition: '0.3s' 
                  }}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Publishing...
                    </>
                  ) : 'Broadcast Lost Report'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Basic CSS for subtle animations */}
      <style>{`
        .hover-translate-x:hover { transform: translateX(-5px); }
        .extra-small { font-size: 0.75rem; }
        .form-control:focus { background-color: #fff !important; border: 1px solid #dc3545 !important; }
      `}</style>
    </div>
  );
};

export default PostLost;