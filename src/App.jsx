import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import ScrollToTop from './components/Shared/ScrollToTop';

// 7 Core Pages
import Home from './pages/Home/Home';
import About from './pages/About/About';
import Campus from './pages/Campus/Campus';
import Learning from './pages/Learning/Learning';
import Classes from './pages/Classes/Classes';
import TimeTable from './pages/TimeTable/TimeTable';
import Contact from './pages/Contact/Contact';
import Privacy from './pages/Privacy/Privacy';
import { useModules, useSiteSettings } from './content/SiteContentContext';
import Maintenance from './pages/Maintenance/Maintenance';

// Admin panel is loaded only when /admin is opened, so visitors never download it
const Admin = lazy(() => import('./pages/Admin/Admin'));
// Blog & Careers load only when a developer has switched them on
const Blog = lazy(() => import('./pages/Blog/Blog'));
const BlogPost = lazy(() => import('./pages/Blog/BlogPost'));
const Careers = lazy(() => import('./pages/Careers/Careers'));

const PageFallback = () => <div style={{ minHeight: '70vh' }} />;

function LegacyRedirect() {
  React.useEffect(() => {
    window.location.replace('/previous-website.html');
  }, []);
  return null;
}

function AdminRoute() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#FBF8EA' }} />}>
      <Admin />
    </Suspense>
  );
}

function SiteLayout() {
  const { pathname } = useLocation();
  const on = useModules(); // developer module switches (Developer Console)
  const { maintenance } = useSiteSettings();
  // The admin panel has its own full-screen layout (no website navbar/footer)
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return <AdminRoute />;
  // Maintenance Mode: visitors see a friendly "back soon" page (the admin keeps working)
  if (maintenance.enabled) return <Maintenance title={maintenance.title} message={maintenance.message} />;

  const lazyPage = (Page) => (
    <Suspense fallback={<PageFallback />}>
      <Page />
    </Suspense>
  );

  return (
    <>
      <ScrollToTop />
      <div className="site-wrapper" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <main style={{ flex: '1 0 auto', position: 'relative', zIndex: 2 }}>
          <Routes>
            {/* Every page can be switched off in the Developer Console (Home is always on) */}
            <Route path="/" element={<Home />} />
            {on('about') && <Route path="/about" element={<About />} />}
            {on('campus') && <Route path="/campus" element={<Campus />} />}
            {on('learning') && <Route path="/learning" element={<Learning />} />}
            {on('classes') && <Route path="/classes" element={<Classes />} />}
            {on('timetable') && <Route path="/time-table" element={<TimeTable />} />}
            {on('timetable') && <Route path="/timetable" element={<Navigate to="/time-table" replace />} />}
            {on('contact') && <Route path="/contact" element={<Contact />} />}
            {on('blog') && <Route path="/blog" element={lazyPage(Blog)} />}
            {on('blog') && <Route path="/blog/:slug" element={lazyPage(BlogPost)} />}
            {on('careers') && <Route path="/careers" element={lazyPage(Careers)} />}
            {/* Child Data Protection & Privacy Policy */}
            {on('privacy') && <Route path="/privacy" element={<Privacy />} />}
            {on('privacy') && <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />}
            {/* Preserved Previous Website Direct Access */}
            <Route path="/previous-website" element={<LegacyRedirect />} />
            {/* Fallback to Home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SiteLayout />
    </BrowserRouter>
  );
}
