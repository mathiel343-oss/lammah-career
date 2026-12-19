// أدوات عرض صغيرة مشتركة بين الشاشات
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PATHS = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  compass: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M16 8l-2 6-6 2 2-6z',
  gap: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  id: 'M3 5h18v14H3zM8 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 17c.5-2 1.7-3 3-3s2.5 1 3 3M14 9h5M14 13h5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  chat: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z',
  settings: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  check: 'M20 6 9 17l-5-5',
  plus: 'M12 5v14M5 12h14',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M6 6l12 12M6 18 18 6',
  logout: 'M9 21H3V3h6M10 12h12M18 8l4 4-4 4',
  spark: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z',
  download: 'M12 3v12M7 10l5 5 5-5M4 17v4h16v-4',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8',
  stop: 'M6 6h12v12H6z',
  send: 'M22 2 9 15M22 2l-8 20-5-7-7-5z',
  link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name] || PATHS.spark}"/></svg>`;

// صفحات الرحلة (kicker يبدأ بـ «الخطوة») تحمل علامة يستبدلها app.js بشريط الخطوات الستة
export const pageHead = (kicker, title, desc = '', action = '') =>
  `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ''}</div>${action}</div>${kicker.startsWith('الخطوة') ? '<!--stepper-->' : ''}`;
export const stepper = (steps, active) =>
  `<nav class="stepper" aria-label="خطوات الرحلة">${steps.map((st, i) => `<button class="step-tab ${st.view === active ? 'active' : ''} ${st.status}" data-nav="${st.view}" ${st.view === active ? 'aria-current="step"' : ''}><span>${esc(st.title)}</span><b>${i + 1}</b></button>`).join('')}</nav>`;
export const empty = (i, title, desc, action = '') => `<div class="empty">${icon(i)}<h3>${esc(title)}</h3><p>${esc(desc)}</p>${action}</div>`;
export const bar = (pct, label = '') => `<div class="bar" role="img" aria-label="${esc(label || pct + '%')}"><span style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`;
export const chip = (text, cls = '') => `<span class="chip ${cls}">${esc(text)}</span>`;

// حلقة نسبة مئوية
export function ring(pct, label = 'الجاهزية') {
  const r = 42, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return `<div class="ring" role="img" aria-label="${esc(label)} ${pct}%"><svg viewBox="0 0 100 100" width="112" height="112"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--blush)" stroke-width="9"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--plum)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div><b>${pct}%</b><small>${esc(label)}</small></div></div>`;
}

// مخطط خطي بسيط (قيم 0..100)
export function lineChart(points) {
  if (points.length < 2) return '';
  const W = 520, H = 160, p = 24, x = (i) => p + (i * (W - 2 * p)) / (points.length - 1), y = (v) => H - p - (v / 100) * (H - 2 * p);
  const d = points.map((pt, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(pt.v).toFixed(1)}`).join(' ');
  return `<svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="تطور الجاهزية عبر التقييمات">${[0, 50, 100].map((g) => `<line x1="${p}" x2="${W - p}" y1="${y(g)}" y2="${y(g)}" stroke="var(--line)"/><text x="4" y="${y(g) + 4}" font-size="10" fill="var(--muted)">${g}</text>`).join('')}<path d="${d}" fill="none" stroke="var(--plum)" stroke-width="2.5" stroke-linejoin="round"/>${points.map((pt, i) => `<circle cx="${x(i)}" cy="${y(pt.v)}" r="4.5" fill="var(--plum)"/><text x="${x(i)}" y="${y(pt.v) - 10}" font-size="11" text-anchor="middle" fill="var(--plum)">${pt.v}%</text>`).join('')}</svg>`;
}

export const dateAr = (iso) => { try { return new Intl.DateTimeFormat('ar', { month: 'short', day: 'numeric' }).format(new Date(iso)); } catch { return ''; } };

// صورة المستخدم: الصورة التي رفعها بنفسه، وإلا أول حرف من اسمه
export const avatar = (ws, user, size = '') => ws?.profile?.photo
  ? `<img class="avatar-img ${size}" src="${ws.profile.photo}" alt="${esc(user?.name || '')}" width="40" height="40">`
  : `<span class="avatar-img avatar-ph ${size}" role="img" aria-label="${esc(user?.name || '')}">${esc([...(user?.name || '؟')][0])}</span>`;
