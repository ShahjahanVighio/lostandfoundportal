import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS_COORDS } from '../constants/campusOptions';

interface CampusMapProps {
  lostItems: any[];
  foundItems: any[];
}

const BUILDING_POSITIONS: Record<string, { x: number; y: number }> = {
  'Main Gate': { x: 110, y: 310 },
  Parking: { x: 230, y: 315 },
  'Admin Block': { x: 260, y: 205 },
  Library: { x: 400, y: 155 },
  Cafeteria: { x: 525, y: 225 },
  'CS Block': { x: 645, y: 120 },
  Hostel: { x: 745, y: 260 },
};

const CampusMap = ({ lostItems, foundItems }: CampusMapProps) => {
  const [selectedZone, setSelectedZone] = useState<string>('Library');

  const getItemsForZone = (zone: string) => {
    const matchZone = (item: any) =>
      item.location?.toLowerCase().includes(zone.toLowerCase()) ||
      (item.lat &&
        CAMPUS_COORDS[zone] &&
        Math.abs(Number(item.lat) - CAMPUS_COORDS[zone].lat) < 0.0005 &&
        Math.abs(Number(item.lng) - CAMPUS_COORDS[zone].lng) < 0.0005);

    return {
      lost: lostItems.filter(matchZone),
      found: foundItems.filter(matchZone),
    };
  };

  const selectedData = getItemsForZone(selectedZone);

  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <div className="card border-0 shadow-sm rounded-4 p-3 bg-white">
          <div className="d-flex justify-content-between align-items-center mb-2 px-2">
            <h6 className="fw-bold mb-0">🗺️ Interactive University Campus Map</h6>
            <div className="d-flex gap-3 small">
              <span><span className="badge bg-danger rounded-circle"> </span> Lost</span>
              <span><span className="badge bg-success rounded-circle"> </span> Found</span>
            </div>
          </div>

          <svg viewBox="0 0 850 390" className="w-100 rounded-3 border" style={{ background: '#eef4f8' }}>
            {/* Campus pathways */}
            <path d="M 110 310 L 260 205 L 400 155 L 645 120" stroke="#cbd5e1" strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d="M 230 315 L 260 205 L 525 225 L 745 260" stroke="#cbd5e1" strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d="M 400 155 L 525 225" stroke="#cbd5e1" strokeWidth="8" fill="none" />

            {Object.entries(BUILDING_POSITIONS).map(([zone, pos]) => {
              const { lost, found } = getItemsForZone(zone);
              const isSelected = selectedZone === zone;
              return (
                <g
                  key={zone}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => setSelectedZone(zone)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x="-54"
                    y="-26"
                    width="108"
                    height="52"
                    rx="12"
                    fill={isSelected ? '#0f172a' : '#ffffff'}
                    stroke={isSelected ? '#00d4ff' : '#94a3b8'}
                    strokeWidth={isSelected ? 3 : 1.5}
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill={isSelected ? '#ffffff' : '#1e293b'}
                    fontSize="12"
                    fontWeight="bold"
                  >
                    {zone}
                  </text>
                  {lost.length > 0 && (
                    <g transform="translate(-32, -26)">
                      <circle r="11" fill="#dc3545" />
                      <text y="4" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">
                        {lost.length}
                      </text>
                    </g>
                  )}
                  {found.length > 0 && (
                    <g transform="translate(32, -26)">
                      <circle r="11" fill="#198754" />
                      <text y="4" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">
                        {found.length}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card border-0 shadow-sm rounded-4 p-4 bg-white h-100">
          <h6 className="fw-bold mb-1">📍 {selectedZone}</h6>
          <p className="text-muted small mb-3">
            {selectedData.lost.length} lost • {selectedData.found.length} found
          </p>

          <div style={{ maxHeight: '310px', overflowY: 'auto' }}>
            {selectedData.lost.map((item) => (
              <Link
                key={`map-l-${item.id}`}
                to={`/lost/${item.id}`}
                className="d-block text-decoration-none p-2 mb-2 rounded-3 bg-danger-subtle text-dark"
              >
                <div className="fw-bold small text-capitalize">{item.title}</div>
                <div className="text-danger" style={{ fontSize: '0.7rem' }}>LOST • {item.category}</div>
              </Link>
            ))}
            {selectedData.found.map((item) => (
              <Link
                key={`map-f-${item.id}`}
                to={`/found/${item.id}`}
                className="d-block text-decoration-none p-2 mb-2 rounded-3 bg-success-subtle text-dark"
              >
                <div className="fw-bold small text-capitalize">{item.title}</div>
                <div className="text-success" style={{ fontSize: '0.7rem' }}>FOUND • {item.category}</div>
              </Link>
            ))}
            {selectedData.lost.length === 0 && selectedData.found.length === 0 && (
              <div className="text-muted small text-center py-4">
                No items currently listed at {selectedZone}.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CampusMap;
