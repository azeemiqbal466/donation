import { Bell, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';

export function Navbar() {
  const { user, unreadNotifications, navigate, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSectionLink = (sectionId: string) => {
    setMobileOpen(false);
    navigate('/');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'donor'
      ? '/donor'
      : '/beneficiary';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-left text-base sm:text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded"
        >
          Transparent Donation System
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('/requests');
            }}
            className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse Requests
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('transparency')}
            className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Transparency
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('ngo-partners')}
            className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            NGO Partners
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('contact')}
            className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Contact
          </button>
        </nav>

        {/* Zone 3: Actions */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {!user ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-4 py-2 text-sm font-medium text-[#0F2942] hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Up
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                aria-label="Notifications"
                className="relative p-2 text-slate-600 hover:text-[#0F2942] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-amber-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-tabular">
                    {unreadNotifications}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate(dashboardPath)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle Menu"
          className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('/requests');
            }}
            className="block w-full text-left py-2.5 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md"
          >
            Browse Requests
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="block w-full text-left py-2.5 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('transparency')}
            className="block w-full text-left py-2.5 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md"
          >
            Transparency
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('ngo-partners')}
            className="block w-full text-left py-2.5 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md"
          >
            NGO Partners
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('contact')}
            className="block w-full text-left py-2.5 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md"
          >
            Contact
          </button>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/login');
                  }}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-[#0F2942] border border-slate-300 rounded-md"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/signup');
                  }}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 rounded-md"
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(dashboardPath);
                  }}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2942] rounded-md"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/notifications');
                  }}
                  className="py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-md"
                >
                  Alerts ({unreadNotifications})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="py-2.5 px-4 text-sm font-medium text-red-700 border border-red-200 rounded-md"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
