import { useState } from 'react';
import API from '../api/axios';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../constants/campusOptions';
import { useToast } from '../context/ToastContext';

interface EditItemModalProps {
  item: any;
  type: 'lost' | 'found';
  onClose: () => void;
  onSaved: () => void;
}

const EditItemModal = ({ item, type, onClose, onSaved }: EditItemModalProps) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState(item.title || '');
  const [location, setLocation] = useState(item.location || '');
  const [category, setCategory] = useState(item.category || 'Other');
  const [description, setDescription] = useState(item.description || '');
  const [eventDate, setEventDate] = useState(item.eventDate || '');
  const [isUrgent, setIsUrgent] = useState(Boolean(item.isUrgent));
  const [image, setImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('location', location);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('eventDate', eventDate);
      formData.append('isUrgent', String(isUrgent));
      if (image) formData.append('image', image);

      await API.patch(`/${type}/${item.id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('Report updated successfully', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update report', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex={-1}
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg rounded-4">
          <div className="modal-header border-0 pb-0">
            <h5 className="modal-title fw-bold">
              Edit {type === 'lost' ? 'Lost' : 'Found'} Report
            </h5>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <div className="mb-3">
                <label className="form-label small fw-bold">Title</label>
                <input
                  type="text"
                  className="form-control"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="row g-2 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Category</label>
                  <select
                    className="form-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Location</label>
                  <input
                    type="text"
                    className="form-control"
                    list="edit-campus-locations"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                  />
                  <datalist id="edit-campus-locations">
                    {CAMPUS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-bold">Description</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="row g-2 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-bold">
                    Date {type === 'lost' ? 'Lost' : 'Found'}
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div className="col-md-6 d-flex align-items-end">
                  <div className="form-check mb-2">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="editUrgentCheck"
                      checked={isUrgent}
                      onChange={(e) => setIsUrgent(e.target.checked)}
                    />
                    <label className="form-check-label small fw-bold text-danger" htmlFor="editUrgentCheck">
                      Mark as Urgent
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="form-label small fw-bold">
                  Replace Image (optional)
                </label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImage(e.target.files?.[0] || null)}
                />
              </div>
            </div>
            <div className="modal-footer border-0 pt-0">
              <button
                type="button"
                className="btn btn-light rounded-pill px-4"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn btn-dark rounded-pill px-4"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditItemModal;
