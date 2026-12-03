import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Preloader from './components/Preloader';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ScreenerPage from './pages/ScreenerPage';
import DashboardPage from './pages/DashboardPage';
import TherapyHubPage from './pages/TherapyHubPage';
import EmotionMirrorPage from './pages/EmotionMirrorPage';
import MagicCanvasPage from './pages/MagicCanvasPage';
import MagicDrumPage from './pages/MagicDrumPage';
import ResourcesPage from './pages/ResourcesPage';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Preloader />
      <Navbar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/screener" element={<ScreenerPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/therapy" element={<TherapyHubPage />} />
        <Route path="/therapy/emotion-mirror" element={<EmotionMirrorPage />} />
        <Route path="/therapy/magic-canvas" element={<MagicCanvasPage />} />
        <Route path="/therapy/magic-drum" element={<MagicDrumPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
      </Routes>
    </div>
  );
}
