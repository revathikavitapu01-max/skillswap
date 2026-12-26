import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, authStore, checkBackend, OLD_BACKEND } from '../api';
import { Avatar, Icon, LogoMark } from './ui';
import ErrorBoundary from './ErrorBoundary';

const NAV = [
  { group: 'Discover', items: [
    { to: '/', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/explore', label: 'Explore skills', icon: 'search' },
    { to: '/matches', label: 'Mutual matches', icon: 'swap' },
  ] },
  { group: 'Exchange', items: [
    { to: '/my-skills', label: 'My skills', icon: 'book' },
    { to: '/requests', label: 'Requests', icon: 'inbox' },
    { to: '/sessions', label: 'Sessions', icon: 'calendar' },
    { to: '/messages', label: 'Messages', icon: 'message', badge: 'messages' },
    { to: '/reviews', label: 'Reviews', icon: 'star' },
  ] },
  { group: 'Account', items: [
    { to: '/notifications', label: 'Notifications', icon: 'bell', badge: 'notifications' },
    { to: '/profile', label: 'Profile', icon: 'user' },
  ] },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(authStore.user);
  const [unread, setUnread] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [backendOutdated, setBackendOutdated] = useState(false);

  useEffect(() => {
    checkBackend().then((r) => setBackendOutdated(r.outdated)).catch(() => {});
  }, []);

  useEffect(() => {
    api('/notifications').then((d) => setUnread(d.unread)).catch(() => {});
    if (authStore.user?.role !== 'admin') {
      api('/messages/conversations').then((d) => setUnreadMessages(d.totalUnread)).catch(() => {});
    }
  }, [location.pathname]);

  useEffect(() => {
    const sync = () => setUser(authStore.user);
    const syncUnread = (e) => { if (typeof e.detail === 'number') setUnread(e.detail); };
    const syncMessages = (e) => { if (typeof e.detail === 'number') setUnreadMessages(e.detail); };
    window.addEventListener('skillswap-user', sync);
    window.addEventListener('skillswap-unread', syncUnread);
    window.addEventListener('skillswap-messages-unread', syncMessages);
    return () => {
      window.removeEventListener('skillswap-user', sync);
      window.removeEventListener('skillswap-unread', syncUnread);
      window.removeEventListener('skillswap-messages-unread', syncMessages);
    };
  }, []);

  const logout = () => { authStore.clear(); navigate('/login'); };
  const isAdmin = user?.role === 'admin';

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <LogoMark />
          <div>
            <div className="brand-name">SkillSwap</div>
            <div className="brand-tag">Peer skill exchange</div>
          </div>
        </div>

        <nav className="nav">
          {isAdmin && (
            <div className="nav-group">
              <div className="nav-group-label">Administration</div>
              {[
                { to: '/admin', label: 'Overview', icon: 'grid', section: null },
                { to: '/admin?section=users', label: 'Users', icon: 'user', section: 'users' },
                { to: '/admin?section=listings', label: 'Skill listings', icon: 'book', section: 'listings' },
                { to: '/admin?section=activity', label: 'Activity log', icon: 'inbox', section: 'activity' },
              ].map((item) => {
                const current = new URLSearchParams(location.search).get('section');
                const active = location.pathname === '/admin' && (current || null) === item.section;
                return (
                  <NavLink key={item.label} to={item.to} className={`nav-link${active ? ' active' : ''}`}>
                    <Icon name={item.icon} /><span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          )}
          {(isAdmin ? NAV.filter((section) => section.group === 'Account') : NAV).map((section) => (
            <div className="nav-group" key={section.group}>
              <div className="nav-group-label">{section.group}</div>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {item.badge === 'notifications' && unread > 0 && <span className="badge">{unread}</span>}
                  {item.badge === 'messages' && unreadMessages > 0 && <span className="badge">{unreadMessages}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-user">
            <Avatar user={user} size={36} />
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{isAdmin ? 'Administrator' : 'Student'}{user?.college ? ` · ${user.college}` : ''}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={logout}><Icon name="logout" size={15} /> Log out</button>
        </div>
      </aside>

      <div className="main-col">
        <main className="container">
          {backendOutdated && <div className="alert alert-error" role="alert">{OLD_BACKEND}</div>}
          {/* key resets the boundary when navigating to another page */}
          <ErrorBoundary key={location.pathname}><Outlet /></ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
