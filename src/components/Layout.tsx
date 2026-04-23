import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Home, ClipboardList, AlertCircle, LogOut, ShieldCheck, TrendingUp, FileText } from 'lucide-react';
import { cn } from '../lib/utils';
import { OfflineBanner } from './OfflineBanner';
import { FreezeEventBanner } from './FreezeEventBanner';
import { SyncStatusBadge } from './SyncStatusBadge';
import logoLight from '../assets/infinity-exotics-logo.png';
import logoDark from '../assets/infinity-exotics-logo-dark-text.png';
import { ThemeToggle } from './ThemeToggle';
import { useTheme } from '../lib/ThemeContext';

export function Layout() {
  const { profile, logout } = useAuth();
  const { theme } = useTheme();
  const logoUrl = theme === 'light' ? logoDark : logoLight;
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Operations', path: '/', icon: Home, roles: ['hand', 'manager', 'owner'] },
    { label: 'Executive Overview', path: '/owner-summary', icon: ShieldCheck, roles: ['manager', 'owner'] },
    { label: 'Failure Intelligence', path: '/analytics', icon: TrendingUp, roles: ['manager', 'owner'] },
    { label: 'Weekly Ledger', path: '/weekly-report', icon: FileText, roles: ['manager', 'owner'] },
    { label: 'Asset Registry', path: '/inventory', icon: ClipboardList, roles: ['hand', 'manager', 'owner'] },
    { label: 'Incident Desk', path: '/report-issue', icon: AlertCircle, roles: ['hand', 'manager'] },
  ];

  const filteredNav = navItems.filter(item => item.roles.includes(profile?.role || ''));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-ranch-dark relative">
      <div className="md:hidden">
        <OfflineBanner />
        <FreezeEventBanner />
      </div>
      
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 bg-ranch-sidebar border-r border-ranch-line flex-col sticky top-0 h-screen">
        <div className="p-6">
          <Link to="/" className="block">
            <img
              src={logoUrl}
              alt="Infinity Exotics"
              className="w-full max-w-[140px] h-auto"
            />
          </Link>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          {filteredNav.map((item) => (
            <Link 
              key={item.path} 
              to={item.path}
              className={cn(
                "flex items-center gap-4 px-4 py-4 rounded-xl font-bold transition-all group",
                location.pathname === item.path 
                  ? "bg-ranch-field text-white shadow-[0_10px_20px_-10px_rgba(249,71,5,0.5)]" 
                  : "text-ranch-sage hover:bg-ranch-line hover:text-ranch-beige"
              )}
            >
              <item.icon size={22} className={cn("transition-transform group-hover:scale-110", location.pathname === item.path ? "text-white" : "text-ranch-field")} />
              <span className="uppercase text-xs tracking-widest">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="p-6 border-t border-ranch-line bg-ranch-dark/30">
          <div className="flex items-center gap-4 mb-6">
            <div className="h-12 w-12 rounded-2xl bg-ranch-field/10 border border-ranch-field/30 flex items-center justify-center text-xl font-serif text-ranch-field shadow-inner">
              {profile?.displayName?.[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-ranch-field uppercase font-black tracking-widest leading-none mb-1">{profile?.role}</p>
              <p className="text-sm font-bold text-ranch-beige truncate">{profile?.displayName}</p>
            </div>
          </div>
          <div className="mb-4 flex justify-start">
            <SyncStatusBadge />
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleLogout}
              className="flex-1 btn-secondary bg-transparent hover:bg-ranch-field hover:border-ranch-field border-ranch-line py-3 text-xs uppercase tracking-widest flex items-center justify-center gap-2 rounded-xl"
            >
              <LogOut size={16} />
              Secure Exit
            </button>
            <ThemeToggle className="h-[42px] w-[42px]" />
          </div>
        </div>
      </aside>

      {/* Mobile/Shared Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden bg-ranch-sidebar text-white p-4 border-b border-ranch-line shadow-md sticky top-0 z-50">
          <div className="flex justify-between items-center px-4">
            <Link to="/" className="flex items-center">
              <img
                src={logoUrl}
                alt="Infinity Exotics"
                className="h-7 w-auto"
              />
            </Link>
            
            <div className="flex items-center gap-2">
              <SyncStatusBadge compact />
              <div className="text-right">
                 <p className="text-[8px] font-black uppercase text-ranch-field leading-none">{profile?.role}</p>
                 <p className="text-[10px] font-bold text-ranch-beige truncate max-w-[100px]">{profile?.displayName}</p>
              </div>
              <ThemeToggle size={16} className="p-1.5" />
              <button 
                onClick={handleLogout}
                className="p-2 text-ranch-field rounded-lg"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full mx-auto p-4 md:p-10 pb-28 md:pb-10">
          <div className="hidden md:block mb-6">
            <OfflineBanner />
            <FreezeEventBanner />
          </div>
          <Outlet />
        </main>

        {/* Mobile Nav (Bottom) */}
        <nav className="md:hidden fixed bottom-6 left-6 right-6 bg-ranch-sidebar/95 backdrop-blur-md border border-ranch-line rounded-3xl shadow-2xl px-6 py-4 flex items-center justify-around z-50">
          {filteredNav.map((item) => (
            <Link 
              key={item.path} 
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-1.5 transition-all active:scale-95 px-4",
                location.pathname === item.path ? "text-ranch-field" : "text-ranch-sage"
              )}
            >
              <item.icon size={24} />
              <span className="text-[8px] font-black uppercase tracking-widest text-center">{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
