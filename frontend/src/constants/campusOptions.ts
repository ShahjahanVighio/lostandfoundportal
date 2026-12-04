export const ITEM_CATEGORIES = [
  'Electronics',
  'ID Card / Documents',
  'Keys',
  'Wallet / Bag',
  'Books',
  'Accessories',
  'Other',
] as const;

export const CAMPUS_LOCATIONS = [
  'Library',
  'Cafeteria',
  'CS Block',
  'FBS',
  'Sports Complex',
  'Masjid',
  'Ground',
  'Hostel',
  'Parking',
  'Main Gate',
  'Admin Block',
] as const;

export const CAMPUS_COORDS: Record<string, { lat: number; lng: number }> = {
  Library: { lat: 24.8607, lng: 67.0011 },
  Cafeteria: { lat: 24.8614, lng: 67.0018 },
  'CS Block': { lat: 24.8621, lng: 67.0025 },
  FBS: { lat: 24.8618, lng: 67.0005 },
  'Sports Complex': { lat: 24.863, lng: 67.0014 },
  Masjid: { lat: 24.8605, lng: 67.0029 },
  Ground: { lat: 24.8626, lng: 67.0032 },
  Hostel: { lat: 24.8635, lng: 67.0038 },
  Parking: { lat: 24.8598, lng: 67.0004 },
  'Main Gate': { lat: 24.8592, lng: 66.9998 },
  'Admin Block': { lat: 24.8602, lng: 67.0009 },
};
