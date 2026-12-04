import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useToast } from '../context/ToastContext';

const CATEGORIES = [
  'Books & Notes',
  'Electronics',
  'Hostel & Room',
  'Accessories',
  'Cycles & Transport',
  'Other',
];

const CAMPUS_LOCATIONS = [
  'Library',
  'Main Gate',
  'Cafeteria',
  'FBS',
  'Sports Complex',
  'Masjid',
  'Ground',
  'Parking',
];

const PostMarketplace = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [listingType, setListingType] = useState<'sell' | 'buy'>('sell');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Books & Notes');
  const [price, setPrice] = useState('');
  const [isNegotiable, setIsNegotiable] = useState(false);
  const [condition, setCondition] = useState('good');
  const [location, setLocation] = useState('Library');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast('Please enter a title and description.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('listingType', listingType);
      form.append('title', title.trim());
      form.append('category', category);
      if (price.trim() !== '') form.append('price', price.trim());
      form.append('isNegotiable', String(isNegotiable));
      if (listingType === 'sell') form.append('condition', condition);
      form.append('location', location.trim() || 'Campus');
      form.append('description', description.trim());
      files.slice(0, 4).forEach((f) => form.append('images', f));

      const res = await API.post('/marketplace', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('Listing posted to Campus Marketplace!', 'success');
      navigate(`/marketplace/${res.data.id}`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to post listing.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4" style={{ maxWidth: '720px' }}>
      <div className="card border-0 shadow-sm rounded-4 p-4">
        <h3 className="fw-bold mb-1">🛒 Post to Campus Marketplace</h3>
        <p className="text-muted small mb-4">
          Post an item you want to sell or request something you want to buy.
        </p>

        {/* Sell / Buy Toggle */}
        <div className="btn-group w-100 mb-4" role="group">
          <button
            type="button"
            className={`btn fw-semibold ${listingType === 'sell' ? 'btn-success' : 'btn-outline-success'}`}
            onClick={() => setListingType('sell')}
          >
            🏷️ I Want to Sell
          </button>
          <button
            type="button"
            className={`btn fw-semibold ${listingType === 'buy' ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setListingType('buy')}
          >
            🔎 I Want to Buy
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold small">
              {listingType === 'sell' ? 'Item Title' : 'What are you looking to buy?'}
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={
                listingType === 'sell'
                  ? 'e.g., Casio fx-991EX Scientific Calculator'
                  : 'e.g., Looking for 7th Semester Compiler Design Book'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold small">Category</label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">
                {listingType === 'sell' ? 'Price (PKR)' : 'Target Budget (PKR, optional)'}
              </label>
              <input
                type="number"
                min="0"
                className="form-control"
                placeholder={listingType === 'sell' ? 'e.g., 2500' : 'e.g., 1500'}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="row g-3 mb-3 align-items-center">
            {listingType === 'sell' && (
              <div className="col-md-6">
                <label className="form-label fw-semibold small">Condition</label>
                <select
                  className="form-select"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  <option value="new">New</option>
                  <option value="like_new">Like New</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                </select>
              </div>
            )}

            <div className={listingType === 'sell' ? 'col-md-6 pt-md-4' : 'col-12'}>
              <div className="form-check">
                <input
                  id="negotiableCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={isNegotiable}
                  onChange={(e) => setIsNegotiable(e.target.checked)}
                />
                <label htmlFor="negotiableCheck" className="form-check-label small fw-medium">
                  Price / Budget is negotiable
                </label>
              </div>
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold small">Campus Meetup Location</label>
            <input
              type="text"
              className="form-control mb-2"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Library, FBS, Cafeteria"
            />
            <div className="d-flex flex-wrap gap-1">
              {CAMPUS_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`btn btn-sm rounded-pill ${
                    location === loc ? 'btn-dark' : 'btn-outline-secondary'
                  }`}
                  style={{ fontSize: '0.72rem' }}
                  onClick={() => setLocation(loc)}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold small">Description</label>
            <textarea
              className="form-control"
              rows={4}
              placeholder={
                listingType === 'sell'
                  ? 'Describe condition, usage, included accessories, and meetup availability...'
                  : 'Describe what edition, specs, or condition you need...'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold small">
              Photos (up to 4, optional)
            </label>
            <input
              type="file"
              accept="image/*"
              multiple
              className="form-control"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))}
            />
            {files.length > 0 && (
              <div className="small text-muted mt-1">{files.length} image(s) selected</div>
            )}
          </div>

          <div className="d-flex gap-2">
            <button
              type="submit"
              className="btn btn-primary rounded-pill px-4 fw-semibold"
              disabled={submitting}
            >
              {submitting ? 'Posting...' : 'Publish Listing'}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary rounded-pill px-4"
              onClick={() => navigate('/marketplace')}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PostMarketplace;
