import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="layout">
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="brand">
            🎅 Таємний Санта
          </Link>
        </div>
      </header>
      <main className="main">{children}</main>
    </div>
  );
}
