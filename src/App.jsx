import { HashRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import BrowsePage from './pages/BrowsePage';
import CarDetailPage from './pages/CarDetailPage';
import SellPage from './pages/SellPage';
import AboutPage from './pages/AboutPage';
import WishlistPage from './pages/WishlistPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import ContactPage from './pages/ContactPage';
import ComparePage from './pages/ComparePage';
import TestDrivePage from './pages/TestDrivePage';
import WishlistToast from './components/WishlistToast';
import CarCaptchaModal from './components/CarCaptchaModal';
import CompareBar from './components/CompareBar';
import { ListingsProvider } from './context/ListingsContext';
import { WishlistProvider } from './context/WishlistContext';
import { CarCaptchaProvider } from './context/CarCaptchaContext';
import { CompareProvider } from './context/CompareContext';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppLayout() {
  const { pathname } = useLocation();
  const isGameRoute = pathname === '/test-drive';

  if (isGameRoute) {
    return (
      <main>
        <Routes>
          <Route path="/test-drive" element={<TestDrivePage />} />
        </Routes>
      </main>
    );
  }

  return (
    <>
      <ScrollToTop />
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/car/:id" element={<CarDetailPage />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/test-drive" element={<TestDrivePage />} />
        </Routes>
      </main>
      <WishlistToast />
      <CarCaptchaModal />
      <CompareBar />
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ListingsProvider>
        <WishlistProvider>
          <CarCaptchaProvider>
            <CompareProvider>
              <AppLayout />
            </CompareProvider>
          </CarCaptchaProvider>
        </WishlistProvider>
      </ListingsProvider>
    </HashRouter>
  );
}
