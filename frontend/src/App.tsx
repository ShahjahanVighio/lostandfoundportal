import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Home from './pages/Home';

const Profile = lazy(() => import('./pages/Profile'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const ItemDetails = lazy(() => import('./pages/ItemDetails'));
const PostLost = lazy(() => import('./pages/PostLost'));
const PostFound = lazy(() => import('./pages/PostFound'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Messages = lazy(() => import('./pages/Messages'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const PostMarketplace = lazy(() => import('./pages/PostMarketplace'));
const MarketplaceDetails = lazy(() => import('./pages/MarketplaceDetails'));

const PageFallback = () => (
  <div className="d-flex align-items-center justify-content-center py-5">
    <div className="spinner-border text-primary" />
  </div>
);

function App() {
  return (
    <Router>
      <Navbar />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/user/:id" element={<ProtectedRoute><PublicProfile /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/post-lost" element={<ProtectedRoute><PostLost /></ProtectedRoute>} />
          <Route path="/post-found" element={<ProtectedRoute><PostFound /></ProtectedRoute>} />
          <Route path="/marketplace" element={<ProtectedRoute><Marketplace /></ProtectedRoute>} />
          <Route path="/post-marketplace" element={<ProtectedRoute><PostMarketplace /></ProtectedRoute>} />
          <Route path="/marketplace/:id" element={<ProtectedRoute><MarketplaceDetails /></ProtectedRoute>} />
          <Route path="/:type/:id" element={<ProtectedRoute><ItemDetails /></ProtectedRoute>} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly={true}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
