import { lazy, Suspense, useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen, shouldShowSplash } from './components/SplashScreen';
import { LandingPage } from './components/LandingPage';
import { LoginModal } from './components/LoginModal';

const DashboardShell = lazy(() =>
  import('./components/dashboard/DashboardShell').then((m) => ({
    default: m.DashboardShell,
  })),
);

function AppContent() {
  const { user, authReady, enterAsGuest } = useAuth();
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowSplash());
  const [loginOpen, setLoginOpen] = useState(false);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleEnterGuest = async () => {
    const ok = await enterAsGuest();
    if (ok) {
      setLoginOpen(false);
      navigate('/app/ringkasan', { replace: true });
    } else {
      setLoginOpen(true);
    }
  };

  const handleLoginSuccess = () => {
    setLoginOpen(false);
    navigate('/app/ringkasan', { replace: true });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center">
        <p className="text-sm text-[#5A635C]">Memuat MYCOCONTROL...</p>
      </div>
    );
  }

  return (
    <>
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}

      <Routes>
        <Route
          path="/"
          element={
            user ? (
              <Navigate to="/app/ringkasan" replace />
            ) : (
              <LandingPage
                onOpenLogin={() => setLoginOpen(true)}
                onEnterGuest={handleEnterGuest}
                isAuthenticated={false}
                onGoToDashboard={() => navigate('/app/ringkasan')}
              />
            )
          }
        />
        <Route path="/app" element={<Navigate to="/app/ringkasan" replace />} />
        <Route
          path="/app/:section"
          element={
            user ? (
              <Suspense
                fallback={
                  <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center">
                    <p className="text-sm text-[#5A635C]">Memuat dashboard...</p>
                  </div>
                }
              >
                <DashboardShell
                  onBackToLanding={() => navigate('/', { replace: true })}
                  onOpenLogin={() => setLoginOpen(true)}
                />
              </Suspense>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="*"
          element={<Navigate to={user ? '/app/ringkasan' : '/'} replace />}
        />
      </Routes>

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
