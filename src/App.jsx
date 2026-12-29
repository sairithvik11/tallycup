import React from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home.jsx';
import OwnerAuth from './pages/OwnerAuth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import JoinCard from './pages/JoinCard.jsx';
import CustomerCard from './pages/CustomerCard.jsx';
import StaffAction from './pages/StaffAction.jsx';
import StaffLogin from './pages/StaffLogin.jsx';
import StaffHome from './pages/StaffHome.jsx';
import { BrandBadge } from './components/Brand.jsx';

function NotFound() {
  return (
    <main className="page page-center">
      <div className="panel panel-narrow center-text panel-animate">
        <BrandBadge />
        <h1>Page not found</h1>
        <p className="muted">That link doesn't exist. Check your QR code or return home.</p>
        <Link to="/" className="btn btn-primary btn-full">
          Go Home
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <div key={location.pathname} className="page-transition">
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<OwnerAuth mode="login" />} />
        <Route path="/signup" element={<OwnerAuth mode="signup" />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/join/:slug" element={<JoinCard />} />
        <Route path="/card/:token" element={<CustomerCard />} />
        <Route path="/staff-login/:slug" element={<StaffLogin />} />
        <Route path="/staff-home" element={<StaffHome />} />
        <Route path="/staff/:token" element={<StaffAction />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
