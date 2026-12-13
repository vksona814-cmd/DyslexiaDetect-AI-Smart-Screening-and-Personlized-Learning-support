import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { ActiveUser, PageRoute } from '../types/app';

interface TopNavProps {
  currentRoute: PageRoute;
  activeUser: ActiveUser | null;
  onNavigate: (route: PageRoute) => void;
  onSignOut: () => void;
}

export function TopNav({ currentRoute, activeUser, onNavigate, onSignOut }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleGo = (route: PageRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const dashboardRoute: PageRoute =
    activeUser?.role === 'teacher'
      ? 'teacher-dashboard'
      : activeUser?.role === 'parent'
        ? 'parent-dashboard'
        : 'child-dashboard';

  const isAuthPage =
    currentRoute.startsWith('login-') ||
    currentRoute.startsWith('register-') ||
    currentRoute === 'get-started';

  return (
    <header className="sticky top-0 z-40 bg-[#FFF9ED]/92 backdrop-blur-md border-b-2 border-[#FDE68A]/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-18 flex items-center justify-between gap-8">
        {/* Left: Project logo and Dyslexia Detect AI name */}
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-2xl py-1 shrink-0 cursor-pointer group"
        >
          <span
            className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF8A4C] to-[#EA580C] border-2 border-white shadow-md flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
            aria-hidden="true"
          >
            <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
              <path
                d="M7 11L13 15L18 11L23 15L29 11L27 25C26.5 28 22.5 30 18 30C13.5 30 9.5 28 9 25L7 11Z"
                fill="#FFFBF4"
              />
              <circle cx="14" cy="20" r="1.8" fill="#1E293B" />
              <circle cx="22" cy="20" r="1.8" fill="#1E293B" />
              <path d="M16.5 23.5L18 25L19.5 23.5" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="font-display font-bold text-xl sm:text-2xl text-[#1E293B] tracking-tight whitespace-nowrap shrink-0">
            Dyslexia Detect AI
          </span>
        </button>

        {/* Right: Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-6" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => handleGo('home')}
            className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
              currentRoute === 'home'
                ? 'text-[#EA580C] border-[#EA580C]'
                : 'text-[#475569] border-transparent hover:text-[#1E293B]'
            }`}
          >
            Home
          </button>

          <button
            type="button"
            onClick={() => handleGo('about')}
            className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
              currentRoute === 'about'
                ? 'text-[#EA580C] border-[#EA580C]'
                : 'text-[#475569] border-transparent hover:text-[#1E293B]'
            }`}
          >
            About
          </button>

          {activeUser ? (
            <>
              <button
                type="button"
                onClick={() => handleGo(dashboardRoute)}
                className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
                  currentRoute === dashboardRoute ||
                  currentRoute.startsWith('quest-') ||
                  currentRoute === 'rewards-shop'
                    ? 'text-[#4F46E5] border-[#4F46E5]'
                    : 'text-[#475569] border-transparent hover:text-[#1E293B]'
                }`}
              >
                {activeUser.role === 'child'
                  ? 'Adventure Map'
                  : activeUser.role === 'parent'
                    ? 'Family Hub'
                    : 'Classroom'}
              </button>

              {activeUser.role === 'child' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleGo('assessments-hub')}
                    className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
                      currentRoute === 'assessments-hub'
                        ? 'text-[#4F46E5] border-[#4F46E5]'
                        : 'text-[#475569] border-transparent hover:text-[#1E293B]'
                    }`}
                  >
                    Screenings
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('activities-hub')}
                    className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
                      currentRoute === 'activities-hub'
                        ? 'text-[#4F46E5] border-[#4F46E5]'
                        : 'text-[#475569] border-transparent hover:text-[#1E293B]'
                    }`}
                  >
                    Games
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handleGo('results-report')}
                className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
                  currentRoute === 'results-report'
                    ? 'text-[#4F46E5] border-[#4F46E5]'
                    : 'text-[#475569] border-transparent hover:text-[#1E293B]'
                }`}
              >
                Reports
              </button>

              <button
                type="button"
                onClick={() => handleGo('ai-assistant')}
                className={`font-display font-semibold text-sm lg:text-base whitespace-nowrap shrink-0 transition-colors pb-1 border-b-3 cursor-pointer ${
                  currentRoute === 'ai-assistant'
                    ? 'text-[#4F46E5] border-[#4F46E5]'
                    : 'text-[#475569] border-transparent hover:text-[#1E293B]'
                }`}
              >
                AI Guide
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FFE4E6] hover:bg-[#FECDD3] text-[#9F1239] font-display font-bold text-sm border-b-4 border-[#FDA4AF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('get-started')}
              className={`btn-tactile px-6 py-2.5 rounded-2xl font-display font-bold text-base whitespace-nowrap shrink-0 cursor-pointer border-b-4 ${
                isAuthPage
                  ? 'bg-[#4338CA] text-white border-[#312E81]'
                  : 'bg-[#4F46E5] hover:bg-[#4338CA] text-white border-[#312E81]'
              }`}
            >
              Sign In
            </button>
          )}
        </nav>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden w-11 h-11 rounded-2xl bg-[#FEF3C7] border-2 border-[#FCD34D] flex items-center justify-center text-[#1E293B] cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#FDE68A] bg-[#FFF9ED] px-4 py-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => handleGo('home')}
            className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleGo('about')}
            className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
          >
            About
          </button>
          {activeUser ? (
            <>
              <button
                type="button"
                onClick={() => handleGo(dashboardRoute)}
                className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#4F46E5] bg-[#EDE9FE] cursor-pointer"
              >
                {activeUser.role === 'child'
                  ? 'Adventure Map'
                  : activeUser.role === 'parent'
                    ? 'Family Hub'
                    : 'Classroom'}
              </button>
              {activeUser.role === 'child' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleGo('assessments-hub')}
                    className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    Screenings
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('activities-hub')}
                    className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    Learning Games
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => handleGo('results-report')}
                className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
              >
                Screening Reports
              </button>
              <button
                type="button"
                onClick={() => handleGo('ai-assistant')}
                className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#1E293B] bg-white/80 hover:bg-[#FEF3C7] cursor-pointer"
              >
                AI Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="text-left px-4 py-3 rounded-2xl font-display font-bold text-[#9F1239] bg-[#FFE4E6] cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('get-started')}
              className="text-center px-5 py-3 rounded-2xl font-display font-bold text-white bg-[#4F46E5] border-b-4 border-[#312E81] cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      )}
    </header>
  );
}
