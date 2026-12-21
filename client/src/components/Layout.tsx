import { Gift, Home, LogIn, LogOut, Menu, Sparkles, Users, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';

interface LayoutProps {
  children: ReactNode;
  userEmail?: string | null;
  onLogout?: () => void;
}

const navItems = [
  { to: '/', label: 'Головна', icon: Home, end: true },
  { to: '/rooms', label: 'Кімнати', icon: Users, end: false },
  { to: '/my-assignments', label: 'Мої підопічні', icon: Sparkles, end: false },
] as const;

export function Layout({ children, userEmail = null, onLogout }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const linkClassName = ({ isActive }: { isActive: boolean }) =>
    [
      'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive
        ? 'bg-red-50 text-red-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    ].join(' ');

  const mobileLinkClassName = ({ isActive }: { isActive: boolean }) =>
    [
      'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
      isActive
        ? 'bg-red-50 text-red-700'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
    ].join(' ');

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Бренд */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-red-700 hover:text-red-800"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Таємний Санта</span>
          </Link>

          {/* Десктопна навігація */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Головна навігація">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClassName}>
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Блок профілю (десктоп) */}
          <div className="hidden items-center gap-3 md:flex">
            {userEmail ? (
              <>
                <span
                  className="max-w-[200px] truncate rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                  title={userEmail}
                >
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Вийти</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-800"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Увійти</span>
              </Link>
            )}
          </div>

          {/* Кнопка мобільного меню */}
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Мобільна панель навігації */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Мобільна навігація">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={mobileLinkClassName}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="mt-3 border-t border-slate-100 pt-3">
              {userEmail ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-slate-700">{userEmail}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout?.();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Вийти</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-800"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Увійти</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
