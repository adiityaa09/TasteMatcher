import { BrowserRouter, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import SharePage from './pages/SharePage';
import RoomPage from './pages/RoomPage';
import RevealPage from './pages/RevealPage';
import PublicRevealPage from './pages/PublicRevealPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/s/:shareId" element={<SharePage />} />
          <Route path="/room/:code" element={<RoomPage />} />
          <Route path="/room/:code/reveal/:revealId" element={<RevealPage />} />
          <Route path="/r/:revealId" element={<PublicRevealPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
