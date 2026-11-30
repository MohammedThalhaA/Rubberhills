import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import ScrollToTop from './components/Shared/ScrollToTop';
import { SiteContentProvider } from './context/SiteContentContext';

// 7 Core Pages + Admin CMS
import Home from './pages/Home/Home';
import About from './pages/About/About';
import Campus from './pages/Campus/Campus';
import Learning from './pages/Learning/Learning';
import Classes from './pages/Classes/Classes';
import TimeTable from './pages/TimeTable/TimeTable';
import Contact from './pages/Contact/Contact';
import Privacy from './pages/Privacy/Privacy';
import Admin from './pages/Admin/Admin';

function LegacyRedirect() {
  React.useEffect(() => {
    window.location.replace('/previous-website.html');
  }, []);
  return null;
}

function AppLayout() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="site-wrapper" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!isAdminRoute && <Navbar />}
      <main style={{ flex: '1 0 auto', position: 'relative', zIndex: 2 }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/campus" element={<Campus />} />
          <Route path="/learning" element={<Learning />} />
          <Route path="/classes" element={<Classes />} />
          <Route path="/time-table" element={<TimeTable />} />
          <Route path="/timetable" element={<Navigate to="/time-table" replace />} />
          <Route path="/contact" element={<Contact />} />
          {/* Child Data Protection & Privacy Policy */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
          {/* Admin CMS Panel */}
          <Route path="/admin" element={<Admin />} />
          {/* Preserved Previous Website Direct Access */}
          <Route path="/previous-website" element={<LegacyRedirect />} />
          {/* Fallback to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <SiteContentProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AppLayout />
      </BrowserRouter>
    </SiteContentProvider>
  );
}
