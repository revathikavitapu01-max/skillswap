// Shared UI pieces: avatars, ratings, status pills, page headers, icons.
import { useState } from 'react';
import { assetUrl } from '../api';

const PATHS = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  swap: 'M4 8h13l-3.5-3.5M20 16H7l3.5 3.5',
  book: 'M6 3h13v18H6zM6 3v18M10 8h5',
  inbox: 'M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h6l2 3h2l2-3h6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  star: 'M12 4l2.3 4.9 5.2.7-3.8 3.7.9 5.2L12 16l-4.6 2.5.9-5.2L4.5 9.6l5.2-.7z',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15zM10 21a2.2 2.2 0 0 0 4 0',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
  arrow: 'M4 12h15M14 6l6 6-6 6',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  pin: 'M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21zM12 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  check: 'M4.5 12.5 10 18 19.5 6',
  logout: 'M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9',
  video: 'M3 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 10.5l5-3v9l-5-3',
  message: 'M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12zM8.5 11h7M8.5 14h4',
  copy: 'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  send: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
};

export function Icon({ name, size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] || PATHS.grid} />
    </svg>
  );
}

export function LogoMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#c9f16f" />
      <path d="M8 12h13l-3.5-3.5M24 20H11l3.5 3.5" stroke="#12141b" strokeWidth="2.6"
        fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Avatar({ user, size = 44 }) {
  const [broken, setBroken] = useState(false);
  if (user?.avatar && !broken) {
    return <img className="avatar" style={{ width: size, height: size }}
      src={assetUrl(user.avatar)} alt={user.name} onError={() => setBroken(true)} />;
  }
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <div className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials}</div>;
}

export function Stars({ value }) {
  if (value === null || value === undefined) return <span className="muted">No ratings yet</span>;
  const full = Math.round(value);
  return (
    <span className="stars" title={`${value}/5`}>
      <span className="stars-glyphs">{'★'.repeat(full)}<span className="stars-empty">{'★'.repeat(5 - full)}</span></span>
      <span className="stars-num">{value}</span>
    </span>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}><span className="pill-dot" />{status}</span>;
}

export function ErrorBox({ error }) {
  return error ? <div className="alert alert-error" role="alert">{error}</div> : null;
}

export function PageHead({ eyebrow, title, sub, action }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {action && <div className="page-head-action">{action}</div>}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <div className="empty-title">{title}</div>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="loading"><span className="loading-bar" />Loading</div>;
}

export const CATEGORIES = ['Programming', 'Design', 'Creative', 'Music', 'Communication', 'Languages', 'Academics', 'Other'];
export const PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

// ---- Date / time formatting (stored as yyyy-mm-dd + hh:mm) ----
export function fmtDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const d = new Date(); d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function fmtDateTime(iso) {
  if (!iso) return '';
  // Activity-log timestamps are UTC "yyyy-mm-dd hh:mm:ss"; ISO strings carry their zone.
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function isPastSession(s) {
  return new Date(`${s.date}T${s.time}:00`).getTime() < Date.now();
}
