import { AdminPanel } from './components/AdminPanel.tsx';
import { AdminLoginPage, ForgotPasswordPage, LoginPage, SignupPage } from './components/AuthPages.tsx';
import { BeneficiaryDashboard } from './components/BeneficiaryDashboard.tsx';
import { DonorDashboard } from './components/DonorDashboard.tsx';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { NotificationsPage, ProfilePage } from './components/ProfileAndNotifications.tsx';
import { PublicHome } from './components/PublicHome.tsx';
import { RequestDetailPage } from './components/RequestDetailPage.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';

function AccessGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: string[];
  children: React.ReactNode;
}) {
  const { user, loading, navigate } = useAuth();

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#0F2942]">Authentication Required</h2>
        <p className="text-sm text-slate-600">Please sign in to access this protected area.</p>
        <button
          type="button"
          onClick={() => navigate(allowedRoles.includes('admin') ? '/admin/login' : '/login')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2942] rounded-md cursor-pointer"
        >
          Go to Login
        </button>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-red-700">Unauthorized Access</h2>
        <p className="text-sm text-slate-600">
          Your account role ({user.role.toUpperCase()}) does not have permission to view this dashboard.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2942] rounded-md cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

function AppRouter() {
  const { currentPath } = useAuth();

  // Dedicated Admin Panel & Admin Login (standalone layout without public navbar/footer)
  if (currentPath === '/admin/login') {
    return <AdminLoginPage />;
  }

  if (currentPath === '/admin') {
    return (
      <AccessGuard allowedRoles={['admin']}>
        <AdminPanel />
      </AccessGuard>
    );
  }

  // Request Detail Route (/requests/:id)
  const requestMatch = currentPath.match(/^\/requests\/([a-f0-9]{24})$/i);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF9]">
      <Navbar />
      <main className="flex-1">
        {currentPath === '/' && <PublicHome />}
        {currentPath === '/requests' && <PublicHome initialRequestsMode />}
        {requestMatch && <RequestDetailPage requestId={requestMatch[1]} />}
        {currentPath === '/login' && <LoginPage />}
        {currentPath === '/signup' && <SignupPage />}
        {currentPath === '/forgot-password' && <ForgotPasswordPage />}
        {currentPath === '/donor' && (
          <AccessGuard allowedRoles={['donor']}>
            <DonorDashboard />
          </AccessGuard>
        )}
        {currentPath === '/beneficiary' && (
          <AccessGuard allowedRoles={['beneficiary', 'ngo']}>
            <BeneficiaryDashboard />
          </AccessGuard>
        )}
        {currentPath === '/profile' && (
          <AccessGuard allowedRoles={['donor', 'beneficiary', 'ngo', 'admin']}>
            <ProfilePage />
          </AccessGuard>
        )}
        {currentPath === '/notifications' && (
          <AccessGuard allowedRoles={['donor', 'beneficiary', 'ngo', 'admin']}>
            <NotificationsPage />
          </AccessGuard>
        )}
        {currentPath !== '/' &&
          currentPath !== '/requests' &&
          !requestMatch &&
          currentPath !== '/login' &&
          currentPath !== '/signup' &&
          currentPath !== '/forgot-password' &&
          currentPath !== '/donor' &&
          currentPath !== '/beneficiary' &&
          currentPath !== '/profile' &&
          currentPath !== '/notifications' && <PublicHome />}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
