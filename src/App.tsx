import { Outlet, useLocation } from 'react-router-dom';

export default function App() {
  const { pathname } = useLocation();

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Our Wedding 首頁">
          <span className="brand-mark">✳</span>
          <span>OUR WEDDING <small> / RSVP</small></span>
        </a>
        <a className="header-link" href={pathname === '/' ? '#conversation' : '/#conversation'}>開始回覆 <span aria-hidden="true">↗</span></a>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <span>MADE WITH LOVE <span aria-hidden="true">♡</span></span>
        <span>期待與你一同留下美好回憶</span>
      </footer>
    </div>
  );
}
