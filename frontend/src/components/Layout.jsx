import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { themeFor } from '../theme';
import { fileUrl } from '../api/client';
import { fetchApplicants } from '../api/admissions';
import {
  HomeIcon,
  UsersIcon,
  AcademicCapIcon,
  BriefcaseIcon,
  ClipboardIcon,
  ChartBarIcon,
  CalendarCheckIcon,
  HeartHandIcon,
  WalletIcon,
  BanknotesIcon,
  PaletteIcon,
  MenuIcon,
  XIcon,
  LogoutIcon,
  BookIcon,
  MegaphoneIcon,
  CalendarIcon,
  ActivityIcon,
  BoxIcon,
  TrendingUpIcon,
} from './icons';

const UNREAD_POLL_MS = 20000;

const NAV_LINKS = [
  { to: '/dashboard', label: 'Tableau de bord', icon: HomeIcon, roles: ['admin', 'teacher', 'parent'] },
  { to: '/children', label: 'Mes enfants', icon: UsersIcon, roles: ['parent'] },
  {
    to: '/students',
    label: 'Élèves',
    labelByRole: { teacher: 'Mes élèves' },
    icon: UsersIcon,
    roles: ['admin', 'teacher'],
  },
  {
    to: '/classes',
    label: 'Classes',
    labelByRole: { teacher: 'Mes classes' },
    icon: AcademicCapIcon,
    roles: ['admin', 'teacher'],
  },
  { to: '/teachers', label: 'Professeurs', icon: BriefcaseIcon, roles: ['admin'] },
  { to: '/parents', label: 'Parents', icon: HeartHandIcon, roles: ['admin'] },
  { to: '/timetable', label: 'Emploi du temps', icon: CalendarIcon, roles: ['admin', 'teacher', 'parent'] },
  { to: '/grades', label: 'Notes', icon: ChartBarIcon, roles: ['admin', 'teacher', 'parent'] },
  { to: '/attendance', label: 'Présences', icon: CalendarCheckIcon, roles: ['admin', 'teacher', 'parent'] },
  { to: '/promotion', label: 'Passage de classe', icon: TrendingUpIcon, roles: ['admin'] },
  {
    to: '/finance',
    label: 'Finances',
    labelByRole: { parent: 'Paiement' },
    icon: WalletIcon,
    roles: ['admin', 'parent'],
  },
  { to: '/admissions', label: 'Admissions', icon: ClipboardIcon, roles: ['admin'] },
  { to: '/payroll', label: 'Paie', icon: BanknotesIcon, roles: ['admin'] },
  { to: '/inventory', label: 'Logistique', icon: BoxIcon, roles: ['admin'] },
  { to: '/audit', label: 'Audit', icon: ActivityIcon, roles: ['admin'] },
  { to: '/settings', label: 'Personnalisation', icon: PaletteIcon, roles: ['admin'] },
  {
    to: '/announcements',
    label: 'Annonces',
    icon: MegaphoneIcon,
    roles: ['admin', 'teacher', 'parent'],
  },
];

export default function Layout() {
  const { user, school, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingApplicantsCount, setPendingApplicantsCount] = useState(0);
  const theme = themeFor(user?.role);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    function poll() {
      fetchApplicants({ status: 'pending' })
        .then((data) => {
          if (!cancelled) setPendingApplicantsCount(data.length);
        })
        .catch(() => {});
    }
    poll();
    const interval = setInterval(poll, UNREAD_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user]);

  const links = NAV_LINKS.filter((link) => link.roles.includes(user?.role));
  const initials = (user?.full_name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const schoolName = school?.name || 'EduGestPro';
  const schoolLogo = fileUrl(school?.logo_url);

  const brandStyle =
    school?.primary_color && school?.secondary_color
      ? { background: `linear-gradient(165deg, ${school.primary_color}, ${school.secondary_color})` }
      : undefined;
  const brandClassName = brandStyle ? '' : `bg-gradient-to-br ${theme.gradient}`;

  return (
    <div className="min-h-screen bg-gray-50/60">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden w-64 flex-col lg:flex print:hidden ${brandClassName}`}
        style={brandStyle}
      >
        <SidebarContent
          links={links}
          user={user}
          initials={initials}
          logout={logout}
          theme={theme}
          schoolName={schoolName}
          schoolLogo={schoolLogo}
          pendingApplicantsCount={pendingApplicantsCount}
        />
      </aside>

      <div
        className={`flex h-16 items-center justify-between px-4 lg:hidden print:hidden ${brandClassName}`}
        style={brandStyle}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-2 text-white/90 hover:bg-white/10"
          aria-label="Ouvrir le menu"
        >
          <MenuIcon className="h-6 w-6" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-lg bg-white/15">
            {schoolLogo ? (
              <img src={schoolLogo} alt={schoolName} className="h-full w-full object-cover" />
            ) : (
              <BookIcon className="h-4 w-4 text-white" />
            )}
          </div>
          <span className="truncate text-base font-semibold text-white">{schoolName}</span>
        </div>
        <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
          {initials}
        </div>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className={`fixed inset-y-0 left-0 flex w-72 flex-col shadow-xl ${brandClassName}`} style={brandStyle}>
            <div className="flex h-16 items-center justify-end px-4">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-2 text-white/90 hover:bg-white/10"
                aria-label="Fermer le menu"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent
              links={links}
              user={user}
              initials={initials}
              logout={logout}
              theme={theme}
              schoolName={schoolName}
              schoolLogo={schoolLogo}
              pendingApplicantsCount={pendingApplicantsCount}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-64 print:pl-0">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function SidebarContent({
  links,
  user,
  initials,
  logout,
  theme,
  schoolName,
  schoolLogo,
  pendingApplicantsCount,
  onNavigate,
}) {
  return (
    <>
      <div className="hidden h-16 items-center gap-2 border-b border-white/15 px-6 lg:flex">
        <div className="flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-lg bg-white/15">
          {schoolLogo ? (
            <img src={schoolLogo} alt={schoolName} className="h-full w-full object-cover" />
          ) : (
            <BookIcon className="h-4 w-4 text-white" />
          )}
        </div>
        <span className="truncate text-base font-semibold text-white">{schoolName}</span>
      </div>

      {user?.role !== 'admin' && (
        <div className="hidden px-6 pt-4 lg:block">
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium text-white ring-1 ring-inset ring-white/20">
            {theme.label}
          </span>
        </div>
      )}

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <link.icon className="h-5 w-5 flex-none" />
            <span className="flex-1">{link.labelByRole?.[user?.role] || link.label}</span>
            {link.to === '/admissions' && pendingApplicantsCount > 0 && (
              <span className="flex-none rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {pendingApplicantsCount > 99 ? '99+' : pendingApplicantsCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/15 p-4">
        <Link
          to="/account"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg p-1.5 transition hover:bg-white/10"
        >
          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.full_name}</p>
            <p className="truncate text-xs text-white/70">{user?.email}</p>
          </div>
        </Link>
        <button
          onClick={logout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-white/20 px-3 py-1.5 text-sm text-white/90 transition hover:bg-white/10"
        >
          <LogoutIcon className="h-4 w-4" />
          Déconnexion
        </button>
      </div>
    </>
  );
}
