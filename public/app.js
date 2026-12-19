import { esc, icon, stepper, avatar } from './ui.js';
import * as Local from './browser-account.js';
import {
  normalizeWorkspace, emptyWorkspace, buildPlan, newItemId, PROFESSION_BY_ID, PROJECT_BY_ID, gapAnalysis, journey,
} from './shared/careers.js';
import { home } from './views/home.js';
import { discover, matches, professionRows, professionDialog, howMatchDialog } from './views/discover.js';
import { gap } from './views/gap.js';
import { portfolio, itemDialog } from './views/portfolio.js';
import { identity, cvSheet } from './views/identity.js';
import { progress } from './views/progress.js';
import { ask, messageHtml } from './views/ask.js';
import { trainView, chatView, skillsView, sessionsView } from './views/train.js';
import { startRecording, stopRecording, isRecording, voiceSupported, speak, stopSpeaking } from './voice.js';
import { authView, settingsView, adminView, logo } from './views/system.js';

const root = document.getElementById('app'), dlg = document.getElementById('dlg'), toastEl = document.getElementById('toast');
const s = { boot: null, user: null, ws: emptyWorkspace(), view: 'home', auth: 'login', busy: false, error: '', menu: false, ui: { cluster: 'all', q: '', explain: {}, kpis: null, users: null, settingsTab: 'profile' } };
let csrf = '';

const STEP_NAV = [['discover', 'اكتشاف الملف', 'user'], ['matches', 'مطابقة المسارات', 'compass'], ['gap', 'تحليل المهارات', 'gap'], ['portfolio', 'بناء الكفاءة', 'folder'], ['identity', 'الهوية المهنية', 'id'], ['progress', 'متابعة التقدم', 'chart']];
const TRAIN_NAV = [['train', 'تدريب المقابلات', 'star'], ['skills', 'مهارات المقابلة', 'chart'], ['sessions', 'سجل الجلسات', 'gap']];
const NAV = [['home', 'الرئيسية', 'home'], ...STEP_NAV, ...TRAIN_NAV, ['ask', 'اسأل لمّاح', 'chat']];
const VIEWS = { home, discover, matches, gap, portfolio, identity, progress, ask, settings: settingsView, admin: adminView, train: trainView, chat: chatView, skills: skillsView, sessions: sessionsView };
const TITLES = Object.fromEntries([...NAV.map(([k, t]) => [k, t]), ['settings', 'الإعدادات'], ['admin', 'الإدارة'], ['chat', 'المقابلة التعريفية']]);

// ———————————————— الاتصال ————————————————
// بعد إعادة تشغيل الخادم تضيع الجلسة (وفي وضع المتصفح يضيع حساب الذاكرة): نجدّد الجلسة والحساب ونعيد الطلب مرة واحدة
async function resync() {
  const b = await fetch('/api/bootstrap').then((r) => r.json());
  csrf = b.csrf;
  if (s.boot?.browserLogin) { const acc = Local.currentAccount(); if (acc) await api('/api/auth/browser', { method: 'POST', body: { accessKey: acc.accessKey, workspace: acc.workspace } }, true); }
}
async function api(path, { method = 'GET', body } = {}, retried = false) {
  const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf };
  const acc = s.boot?.browserLogin ? Local.currentAccount() : null;
  if (acc) headers['X-Browser-Account'] = acc.accessKey;
  let r;
  try { r = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw Error('تعذر الاتصال بالخادم. تأكد أن لمّاح يعمل وأعد المحاولة.'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const stale = (r.status === 403 && /انتهت صلاحية/.test(data.error || '')) || (r.status === 401 && s.boot?.browserLogin && Local.currentAccount());
    if (stale && !retried && !path.startsWith('/api/auth/')) { await resync(); return api(path, { method, body }, true); }
    throw Error(data.error || 'تعذر إكمال العملية.');
  }
  return data;
}

function toast(msg, kind = '') {
  toastEl.textContent = msg; toastEl.className = 'show ' + kind;
  clearTimeout(toast.t); toast.t = setTimeout(() => (toastEl.className = ''), 4200);
}

async function loadBoot() {
  const first = await fetch('/api/bootstrap').then((r) => r.json());
  csrf = first.csrf; s.boot = first;
  if (first.browserLogin) {
    const acc = Local.currentAccount();
    if (acc) {
      await api('/api/auth/browser', { method: 'POST', body: { accessKey: acc.accessKey, workspace: acc.workspace } });
      s.boot = await api('/api/bootstrap');
      s.user = Local.accountUser(acc);
      s.ws = normalizeWorkspace(acc.workspace || s.boot.workspace);
    } else s.user = null;
  } else {
    s.user = first.user;
    s.ws = normalizeWorkspace(first.workspace);
  }
}
async function refreshProvider() { const b = await api('/api/bootstrap'); s.boot.provider = b.provider; }

// ———————————————— حفظ المساحة ————————————————
async function persist(next) {
  s.ws = normalizeWorkspace(next);
  if (s.boot.browserLogin) { try { Local.saveWorkspace(s.ws); } catch (e) { toast(e.message, 'error'); } }
  try {
    const r = await api('/api/workspace', { method: 'POST', body: { workspace: s.ws } });
    s.ws = normalizeWorkspace(r.workspace);
    if (s.boot.browserLogin) Local.saveWorkspace(s.ws);
  } catch (e) { toast(s.boot.browserLogin ? 'تم الحفظ في المتصفح، وتعذرت المزامنة مع الخادم.' : e.message, 'error'); }
}
async function mutate(fn, { rerender = true } = {}) {
  const copy = structuredClone(s.ws); fn(copy);
  await persist(copy);
  if (rerender) render();
}
async function busy(fn) {
  if (s.busy) return;
  s.busy = true; render();
  try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { s.busy = false; render(); }
}

// ———————————————— العرض ————————————————
function applyPrefs() {
  const pf = s.ws.prefs, d = document.documentElement.dataset;
  d.font = pf.fontSize; d.theme = pf.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pf.theme; d.contrast = pf.contrast ? 'high' : ''; d.motion = pf.reduceMotion ? 'reduced' : '';
}

function shell(content) {
  const admin = s.user.role === 'admin', j = journey(s.ws);
  const status = Object.fromEntries(j.steps.map((x) => [x.view, x.status]));
  const item = ([k, t, i], mark = false) => `<button class="nav-item ${s.view === k ? 'active' : ''}" data-nav="${k}" ${s.view === k ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span>${mark && status[k] === 'done' ? `<i class="done-mark" title="مكتملة">${icon('check')}</i>` : ''}</button>`;
  const pill = s.boot.provider.ready ? '<span class="pill ok">المساعد الذكي مفعّل</span>' : '<span class="pill">المساعد الذكي غير مفعّل</span>';
  const next = j.next ? `<div class="next-card">${icon('spark')}<b>خطوتك التالية</b><small>${esc(j.next.title)}</small><button class="text-button" data-nav="${j.next.view}">تابع الآن</button></div>` : '';
  return `<div class="app-shell ${s.menu ? 'menu-open' : ''}">
    <aside class="sidebar">${logo()}
      <nav aria-label="التنقل الرئيسي">${item(NAV[0])}<div class="nav-group">رحلتك المهنية</div>${STEP_NAV.map((n) => item(n, true)).join('')}<div class="nav-group">التدريب</div>${TRAIN_NAV.map((n) => item(n)).join('')}<div class="nav-group">المرشد</div>${item(NAV.at(-1))}${admin ? item(['admin', 'مؤشرات النجاح', 'users']) : ''}</nav>
      ${next}
      <div class="sidebar-foot">${item(['settings', 'الإعدادات', 'settings'])}
        <div class="user-row">${avatar(s.ws, s.user)}<div><b>${esc(s.user.name)}</b><small>${admin ? 'مسؤول' : 'حساب طالب'}</small></div><button class="icon-button" data-action="logout" aria-label="تسجيل الخروج">${icon('logout')}</button></div></div>
    </aside>
    <div class="scrim" data-action="toggle-menu"></div>
    <main class="workspace"><header class="topbar"><button class="icon-button menu-btn" data-action="toggle-menu" aria-label="القائمة">${icon('menu')}</button><span class="crumbs">لمّاح <i>/</i> <b>${esc(TITLES[s.view] || '')}</b></span><span class="mobile-brand">${logo()}</span>${pill}${avatar(s.ws, s.user, 'sm')}</header>
      <div class="content"><div class="advice-banner">${icon('spark')}<span>توجيه مهني متخصص يربط تخصصك بالمسار والمهارة والعمل التطبيقي. توصيات استرشادية وليست ضمانًا للتوظيف.</span></div>${content}
        <footer class="foot-note">إرشاد مهني استرشادي · المرجع: دليل المهن الإعلامية، الهيئة العامة لتنظيم الإعلام</footer></div></main></div>`;
}

function render() {
  document.title = (s.user ? TITLES[s.view] + ' — ' : '') + 'لمّاح';
  if (!s.boot) { root.innerHTML = '<div class="loading">نحمّل لمّاح…</div>'; return; }
  applyPrefs();
  if (!s.user) { root.innerHTML = authView(s); return; }
  const fn = VIEWS[s.view] || home;
  const step = journey(s.ws).steps;
  root.innerHTML = shell(fn(s).replace('<!--stepper-->', stepper(step, s.view)));
  if (s.view === 'ask' || s.view === 'chat') { const m = document.getElementById('messages'); if (m) m.scrollTop = m.scrollHeight; }
}

function go(view) {
  if (!VIEWS[view]) view = 'home';
  if (view !== s.view) voiceReset();
  s.view = view; s.menu = false;
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  render(); window.scrollTo(0, 0);
  if (view === 'admin' && s.user?.role === 'admin') loadAdmin();
}
async function loadAdmin() {
  try {
    [s.ui.kpis, s.ui.users] = await Promise.all([api('/api/admin/kpis'), api('/api/admin/users')]);
    if (s.view === 'admin') render();
  } catch (e) { toast(e.message, 'error'); }
}

const openDialog = (html) => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
const closeDialog = () => { if (dlg.open) dlg.close(); };
const form = (e) => Object.fromEntries(new FormData(e.target));
const checked = (f, name) => [...f.querySelectorAll(`input[name="${name}"]:checked`)].map((x) => x.value);
const itemOf = (id) => s.ws.portfolio.find((i) => i.id === id);

// ———————————————— الإجراءات ————————————————
const actions = {
  'toggle-menu': () => { s.menu = !s.menu; render(); },
  'auth-switch': () => { s.auth = s.auth === 'login' ? 'register' : 'login'; s.error = ''; render(); },
  'close-dialog': closeDialog,
  logout: async () => {
    try { if (s.boot.browserLogin) Local.signOut(); else await api('/api/auth/logout', { method: 'POST' }); } catch { /* نكمل الخروج */ }
    location.hash = ''; location.reload();
  },
  'how-match': () => openDialog(howMatchDialog()),
  'settings-tab': ({ tab }) => { s.ui.settingsTab = tab; render(); },
  'toggle-plan-step': async ({ k }) => {
    await mutate((w) => { if (!w.plan) return; const d = new Set(w.plan.done || []); d.has(k) ? d.delete(k) : d.add(k); w.plan.done = [...d]; });
  },
  'logout-others': () => busy(async () => { const r = await api('/api/auth/logout-others', { method: 'POST', body: {} }); toast(r.closed ? `أُغلقت ${r.closed} جلسة على أجهزة أخرى.` : 'لا توجد جلسات أخرى مفتوحة.', 'ok'); }),
  'reset-pw': async ({ id }) => {
    if (!confirm('سيُنشأ كلمة مرور مؤقتة لهذا الحساب وتُغلق جلساته. متابعة؟')) return;
    try {
      const r = await api('/api/admin/reset-password', { method: 'POST', body: { userId: id } });
      openDialog(`<div class="dialog-heading"><h2>كلمة مرور مؤقتة</h2><button type="button" class="icon-button" data-action="close-dialog" aria-label="إغلاق">${icon('close')}</button></div><p>سلّمها للمستخدم بوسيلة آمنة، وتُعرض هذه المرة فقط. يُنصح بتغييرها بعد الدخول.</p><p dir="ltr" class="temp-pw">${esc(r.temporaryPassword)}</p>`);
    } catch (e) { toast(e.message, 'error'); }
  },
  'open-prof': ({ id }) => openDialog(professionDialog(PROFESSION_BY_ID[id], s)),
  'set-target': async ({ id }) => {
    const first = !s.ws.target;
    await mutate((w) => { w.target = id; });
    closeDialog(); toast(`اخترت «${PROFESSION_BY_ID[id].name}» هدفًا مهنيًا.`, 'ok');
    go(first || !gapAnalysis(s.ws)?.assessed ? 'gap' : s.view);
  },
  'toggle-fav': async ({ id }) => {
    await mutate((w) => { w.shortlist = w.shortlist.includes(id) ? w.shortlist.filter((x) => x !== id) : [...w.shortlist, id]; });
    openDialog(professionDialog(PROFESSION_BY_ID[id], s));
  },
  explain: () => busy(async () => {
    const r = await api('/api/ai/explain', { method: 'POST', body: { workspace: s.ws } });
    s.ui.explain = Object.fromEntries(r.items.map((x) => [x.id, x]));
  }),
  'auto-plan': async () => {
    const hrs = Number(document.getElementById('plan-hours')?.value) || 5;
    await mutate((w) => { w.plan = buildPlan(w, hrs); }); toast('جهزنا خطتك.', 'ok');
  },
  'ai-plan': () => busy(async () => {
    const hrs = Number(document.getElementById('plan-hours')?.value) || 5;
    const r = await api('/api/ai/plan', { method: 'POST', body: { hoursPerWeek: hrs, workspace: s.ws } });
    s.ws = normalizeWorkspace(r.workspace); if (s.boot.browserLogin) Local.saveWorkspace(s.ws); toast('أنشأ المساعد خطتك.', 'ok');
  }),
  'add-project': async ({ id }) => {
    const pr = PROJECT_BY_ID[id];
    await mutate((w) => w.portfolio.push({ id: newItemId(), title: pr.title, description: 'المخرج المطلوب: ' + pr.deliverable, link: '', projectId: pr.id, competencies: pr.proves, status: 'planned', createdAt: new Date().toISOString(), doneAt: '' }));
    toast('أُضيف المشروع إلى ملف أعمالك.', 'ok');
  },
  'new-item': () => openDialog(itemDialog(null, PROFESSION_BY_ID[s.ws.target])),
  'edit-item': ({ id }) => openDialog(itemDialog(itemOf(id), PROFESSION_BY_ID[s.ws.target])),
  'delete-item': async ({ id }) => {
    if (!confirm('حذف هذا العمل من ملفك؟')) return;
    await mutate((w) => { w.portfolio = w.portfolio.filter((i) => i.id !== id); });
  },
  'ai-summary': () => {
    const f = document.getElementById('cv-form'); if (f) Object.assign(s.ws.profile, readCv(f)); // نحفظ ما كتبه المستخدم مؤقتًا قبل إعادة الرسم
    return busy(async () => {
    const r = await api('/api/ai/summary', { method: 'POST', body: { workspace: s.ws } });
    s.ws.profile.summary = r.summary; // مسودة تُعرض في الحقل ويحفظها المستخدم بنفسه
    toast('راجع الملخص المقترح وعدّله ثم اضغط حفظ.', 'ok');
    });
  },
  'print-cv': () => window.print(),
  suggest: ({ q }) => sendQuestion(q),
  'open-settings-profile': () => { s.ui.settingsTab = 'profile'; go('settings'); },
  'photo-remove': () => mutate((w) => { w.profile.photo = ''; }),
  'clear-chat': () => { if (!confirm('يُمسح سجل محادثات المرشد نهائيًا. متابعة؟')) return; mutate((w) => { w.chat = []; }).then(() => toast('مُسح سجل المحادثات.', 'ok')); },
  'plan-tab': ({ tab }) => { s.ui.planTab = tab; render(); },
  'copy-cv': async () => { const txt = document.getElementById('cv-preview')?.innerText || ''; try { await navigator.clipboard.writeText(txt); toast('نُسخت السيرة.', 'ok'); } catch { toast('تعذر النسخ في هذا المتصفح.', 'error'); } },
  'download-cv': () => { const txt = document.getElementById('cv-preview')?.innerText || ''; const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' })), download: 'lammah-cv.txt' }); a.click(); URL.revokeObjectURL(a.href); },
  'train-cat': ({ cat }) => { s.ui.trainCat = cat; render(); },
  'train-start': ({ id }) => { s.ui.scenarioId = id; s.ui.trainError = ''; s.ui.sessionId = crypto.randomUUID(); go('chat'); trainCall({}); },
  'train-retry': () => { if (!s.ui.sessionId) s.ui.sessionId = crypto.randomUUID(); trainCall({}); },
  'train-new': () => { s.ui.sessionId = null; go('train'); },
  'train-quick': ({ q }) => trainSend(q),
  'train-end': () => trainCall({ end: true }),
  'train-mode': ({ mode }) => { voiceReset(); s.ui.mode = mode; render(); if (mode === 'live') liveStart(); },
  'rec-toggle': () => { if (isRecording()) stopRecording(); else recStart(false); },
  'live-toggle': () => { if (s.ui.live) { voiceReset(); render(); } else liveStart(); },
  'train-open': ({ id }) => { const x = s.ws.interview.sessions.find((y) => y.id === id); if (!x) return; s.ui.sessionId = id; s.ui.scenarioId = x.scenarioId; go('chat'); },
  'train-del': ({ id }) => { if (!confirm('تُحذف هذه الجلسة نهائيًا. متابعة؟')) return; mutate((w) => { w.interview.sessions = w.interview.sessions.filter((x) => x.id !== id); }); },
  'train-clear': () => { if (!confirm('تُحذف جميع جلسات التدريب المحفوظة. متابعة؟')) return; s.ui.sessionId = null; mutate((w) => { w.interview.sessions = []; }); },
  'test-api': () => busy(async () => { const r = await api('/api/admin/test', { method: 'POST', body: {} }); toast(r.message, 'ok'); }),
  export: async () => {
    try {
      const data = await api('/api/export');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'lammah-data.json' });
      a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message, 'error'); }
  },
  'reset-workspace': async () => {
    if (!confirm('سيُمسح ملفك وتقييماتك وأعمالك ومحادثاتك نهائيًا. متابعة؟')) return;
    await persist(emptyWorkspace()); s.ui.explain = {}; toast('مُسحت مساحتك.'); go('home');
  },
};

function trainSend(text) {
  text = (text || '').trim(); if (!text || s.busy) return;
  s.ui.pending = text;
  trainCall({ text });
}
async function trainCall(extra) {
  if (s.busy) return;
  s.busy = true; render();
  try {
    const r = await api('/api/ai/interview', { method: 'POST', body: { sessionId: s.ui.sessionId, scenarioId: s.ui.scenarioId, workspace: s.ws, ...extra } });
    s.ws = normalizeWorkspace(r.workspace); if (s.boot.browserLogin) Local.saveWorkspace(s.ws);
    s.ui.trainError = '';
  } catch (e) { s.ui.trainError = e.message || 'تعذر الاتصال بالمحاور.'; toast(s.ui.trainError, 'error'); }
  s.busy = false; s.ui.pending = ''; render();
}

// ———————————————— الصوت ————————————————
let voiceRun = 0;
const fmtSec = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
function voiceReset() {
  voiceRun++; s.ui.live = false; s.ui.rec = 'idle'; s.ui.speaking = false;
  stopRecording(); stopSpeaking();
}
const fetchAudio = (x) => api('/api/ai/speak', { method: 'POST', body: { text: x.slice(0, 700) } });
// اللقاء المباشر يبدأ بنفسه: ينطق المحاور آخر سؤال له، ثم يسمعك تلقائيًا
async function liveStart() {
  const ses = s.ws.interview.sessions.find((x) => x.id === s.ui.sessionId);
  if (!ses || ses.evaluation || s.busy || s.ui.live) return;
  const run = ++voiceRun; s.ui.live = true; s.ui.liveMiss = 0; render();
  const last = ses.messages.at(-1);
  if (last?.role === 'assistant') {
    s.ui.speaking = true; render();
    await speak(last.text, fetchAudio);
    if (run !== voiceRun) return;
    s.ui.speaking = false;
  }
  s.ui.live = false; recStart(true);
}

// لم يُلتقط كلام: في اللقاء المباشر نعيد الاستماع مرة، ثم نوقفه حتى لا يستمر بلا فائدة
function missed(live, run) {
  if (run !== voiceRun) return;
  s.ui.liveMiss = (s.ui.liveMiss || 0) + 1;
  if (live && s.ui.liveMiss < 2) { toast('ما التقطت صوتك. تكلّم بعد الإشارة وقرّب الميكروفون.'); s.ui.rec = 'idle'; return recStart(true); }
  s.ui.liveMiss = 0; voiceReset(); render();
  toast('ما التقطت صوتك. تأكد من الميكروفون في إعدادات المتصفح ثم أعد المحاولة.', 'error');
}
async function recStart(live) {
  if (s.busy || isRecording() || s.ui.rec === 'transcribing') return;
  if (!voiceSupported()) return toast('متصفحك لا يدعم التسجيل الصوتي. جرّب Chrome أو Edge أو Safari حديث.', 'error');
  const run = ++voiceRun; s.ui.live = !!live; s.ui.rec = 'recording'; s.ui.trainError = ''; render();
  try {
    const h = await startRecording({ autoStop: !!live, onTick: (n, lv) => { const el = document.getElementById('rec-time'); if (el) el.textContent = fmtSec(n); document.getElementById('me-talk')?.style.setProperty('--lv', String(lv || 0)); } });
    const r = await h.done;
    if (run !== voiceRun) return; // أُلغي (تغيير الشاشة أو إيقاف اللقاء)
    if (r.ms < 1200) return missed(live, run);
    s.ui.rec = 'transcribing'; render();
    const t = await api('/api/ai/transcribe', { method: 'POST', body: { audio: r.b64, mime: r.mime } });
    if (run !== voiceRun) return;
    if (!t.text) return missed(live, run);
    s.ui.liveMiss = 0; s.ui.rec = 'idle'; s.ui.pending = t.text;
    await trainCall({ text: t.text });
    if (run !== voiceRun) return;
    const ses = s.ws.interview.sessions.find((x) => x.id === s.ui.sessionId), last = ses?.messages.at(-1);
    if (s.ui.trainError || last?.role !== 'assistant') { if (live) { voiceReset(); render(); } return; }
    s.ui.speaking = true; render();
    await speak(last.text, fetchAudio);
    if (run !== voiceRun) return;
    s.ui.speaking = false;
    if (live && s.view === 'chat' && !ses.evaluation) recStart(true); else render();
  } catch (e) { if (run === voiceRun) { voiceReset(); render(); toast(e.message || 'تعذر إكمال التسجيل.', 'error'); } }
}

async function sendQuestion(text) {
  text = (text || '').trim(); if (!text || s.busy) return;
  const box = document.getElementById('messages');
  if (box) { box.querySelector('.empty')?.remove(); box.insertAdjacentHTML('beforeend', messageHtml({ role: 'user', text }) + '<div class="msg assistant"><div class="bubble typing">يكتب…</div></div>'); box.scrollTop = box.scrollHeight; }
  s.busy = true;
  try {
    const r = await api('/api/ai/ask', { method: 'POST', body: { text, workspace: s.ws } });
    s.ws = normalizeWorkspace(r.workspace); if (s.boot.browserLogin) Local.saveWorkspace(s.ws);
  } catch (e) { toast(e.message, 'error'); }
  s.busy = false; render();
}

// ———————————————— النماذج ————————————————
const forms = {
  'auth-form': async (e) => {
    const d = form(e), register = s.auth === 'register';
    if (register && d.password !== d.confirm) { s.error = 'كلمتا المرور غير متطابقتين.'; return render(); }
    s.busy = true; s.error = ''; render();
    try {
      if (s.boot.browserLogin) {
        const acc = await Local.authenticate(d, register);
        await api('/api/auth/browser', { method: 'POST', body: { accessKey: acc.accessKey, workspace: acc.workspace } });
      } else {
        const r = await api(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: { ...d, consent: d.consent === 'on' } });
        csrf = r.csrf;
      }
      await loadBoot(); s.error = ''; go(location.hash.slice(1) || 'home');
    } catch (err) { s.error = err.message; }
    s.busy = false; render();
  },
  'profile-form': async (e) => {
    const f = e.target, d = form(e), interests = checked(f, 'interests');
    if (!d.major) return toast('اختر تخصصك الأكاديمي.', 'error');
    if (!interests.length) return toast('اختر اهتمامًا واحدًا على الأقل.', 'error');
    const skillLevels = Object.fromEntries([...f.querySelectorAll('select[name^="skill-"]')].map((x) => [x.name.slice(6), Number(x.value)]));
    await mutate((w) => Object.assign(w.profile, {
      stage: d.stage, major: d.major, interests, skillLevels, strengths: Object.keys(skillLevels).filter((k) => skillLevels[k] > 0),
      clarityBefore: d.clarityBefore ? Number(d.clarityBefore) : null,
    }));
    toast('حفظنا ملفك.', 'ok'); go('matches');
  },
  'assess-form': async (e) => {
    const t = s.ws.target; if (!t) return;
    const ratings = {};
    e.target.querySelectorAll('fieldset[data-comp]').forEach((fs) => {
      const v = fs.querySelector('input:checked')?.value; ratings[fs.dataset.comp] = v === undefined ? 0 : Number(v);
    });
    await mutate((w) => w.assessments.push({ at: new Date().toISOString(), professionId: t, ratings }));
    toast(`جاهزيتك الحالية ${gapAnalysis(s.ws).readiness}%.`, 'ok');
  },
  'pform': async (e) => {
    const d = form(e), pid = e.target.dataset.pid, id = e.target.dataset.id, pr = PROJECT_BY_ID[pid], now = new Date().toISOString();
    if (d.link && !/^https?:\/\//i.test(d.link)) return toast('الرابط يجب أن يبدأ بـ https://', 'error');
    await mutate((w) => {
      const it = id ? w.portfolio.find((x) => x.id === id) : null;
      if (it) { Object.assign(it, { status: d.status, link: d.link, description: d.description || it.description }); it.doneAt = d.status === 'done' ? (it.doneAt || now) : ''; }
      else w.portfolio.push({ id: newItemId(), title: pr.title, description: d.description || 'المخرج المطلوب: ' + pr.deliverable, link: d.link, projectId: pr.id, competencies: pr.proves, status: d.status, createdAt: now, doneAt: d.status === 'done' ? now : '' });
    });
    toast('حُفظ مشروعك.', 'ok');
  },
  'item-form': async (e) => {
    const d = form(e), id = e.target.dataset.id, now = new Date().toISOString();
    await mutate((w) => {
      const it = id ? w.portfolio.find((x) => x.id === id) : null;
      const shown = new Set([...e.target.querySelectorAll('input[name="comp"]')].map((x) => x.value));
      const picked = checked(e.target, 'comp');
      if (it) { const kept = it.competencies.filter((c) => !shown.has(c)); Object.assign(it, { title: d.title, description: d.description, link: d.link, status: d.status, competencies: [...kept, ...picked].slice(0, 8) }); if (d.status === 'done' && !it.doneAt) it.doneAt = now; }
      else w.portfolio.push({ id: newItemId(), title: d.title, description: d.description, link: d.link, projectId: '', competencies: picked.slice(0, 8), status: d.status, createdAt: now, doneAt: d.status === 'done' ? now : '' });
    });
    closeDialog(); toast('حفظنا العمل.', 'ok');
  },
  'cv-form': async (e) => {
    const d = readCv(e.target);
    await mutate((w) => Object.assign(w.profile, d)); toast('حفظنا هويتك المهنية.', 'ok');
  },
  'checkin-form': async (e) => {
    const d = form(e);
    await mutate((w) => w.checkins.push({ at: new Date().toISOString(), clarity: Number(d.clarity), note: d.note || '' }));
    toast('سجّلنا تقييمك.', 'ok');
  },
  'train-form': (e) => { const t = new FormData(e.target).get('text'); e.target.reset(); trainSend(t); },
  'train-prefs': (e) => { const f = new FormData(e.target); mutate((w) => { w.interview.style = f.get('style'); w.interview.wait = f.get('wait'); w.interview.hint = f.get('hint') === 'on'; }).then(() => toast('حُفظ جو الحوار.', 'ok')); },
  'home-ask': (e) => { const q = new FormData(e.target).get('text'); go('ask'); sendQuestion(q); },
  'ask-form': (e) => { const t = new FormData(e.target).get('text'); e.target.reset(); sendQuestion(t); },
  'settings-profile-form': (e) => busy(async () => {
    const d = form(e), name = d.name.trim();
    if (s.boot.browserLogin) Local.saveName(name); else await api('/api/profile', { method: 'POST', body: { name } });
    s.user.name = name;
    await mutate((w) => Object.assign(w.profile, { stage: d.stage, major: d.major, university: d.university, college: d.college, level: d.level, phone: d.phone, summary: d.summary, gradYear: d.gradYear ? Number(d.gradYear) : null }), { rerender: false });
    toast('حُفظت بياناتك.', 'ok');
  }),
  'prefs-form': async (e) => {
    const d = form(e);
    await mutate((w) => { Object.assign(w.prefs, { fontSize: d.fontSize, aiStyle: d.aiStyle, theme: d.theme, contrast: d.contrast === 'on', reduceMotion: d.reduceMotion === 'on', notifyApp: d.notifyApp === 'on', notifyEmail: d.notifyEmail === 'on', notifyWeekly: d.notifyWeekly === 'on', suggestions: d.suggestions === 'on' }); });
    toast('حُفظت تفضيلاتك.', 'ok');
  },
  'delete-form': (e) => busy(async () => {
    const d = form(e);
    if (d.confirm.trim() !== 'حذف') throw Error('اكتب كلمة «حذف» للتأكيد.');
    if (!confirm('سيُحذف حسابك وكل بياناتك نهائيًا. هل أنت متأكد؟')) return;
    if (s.boot.browserLogin) { await Local.checkPassword(d.password); await api('/api/account/delete', { method: 'POST', body: { confirm: 'حذف' } }).catch(() => {}); Local.removeAccount(); }
    else await api('/api/account/delete', { method: 'POST', body: { confirm: 'حذف', password: d.password } });
    location.hash = ''; location.reload();
  }),
  'password-form': (e) => busy(async () => {
    const d = form(e);
    if (s.boot.browserLogin) await Local.changePassword(d); else await api('/api/password', { method: 'POST', body: d });
    e.target.reset(); toast('حُدّثت كلمة المرور.', 'ok');
  }),
  'provider-form': (e) => busy(async () => {
    const d = form(e);
    await api('/api/admin/settings', { method: 'POST', body: { model: d.model, dailyLimit: Number(d.dailyLimit) } });
    await refreshProvider(); toast('حُفظت إعدادات المساعد.', 'ok');
  }),
};

function readCv(f) {
  const d = Object.fromEntries(new FormData(f));
  return {
    headline: (d.headline || '').trim(), summary: (d.summary || '').trim(), languages: (d.languages || '').trim(),
    links: [0, 1, 2].map((i) => ({ label: (d['label' + i] || '').trim(), url: (d['url' + i] || '').trim() })).filter((l) => l.url),
  };
}

// ———————————————— الأحداث ————————————————
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) { e.preventDefault(); closeDialog(); return go(nav.dataset.nav); }
  const el = e.target.closest('[data-action]');
  if (el && el.tagName !== 'SELECT') actions[el.dataset.action]?.(el.dataset);
});
document.addEventListener('submit', (e) => {
  const fn = forms[e.target.id || e.target.dataset.form];
  if (fn) { e.preventDefault(); Promise.resolve(fn(e)).catch((err) => toast(err.message, 'error')); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.matches('select[data-action="set-status"]')) {
    await mutate((w) => { const it = w.portfolio.find((x) => x.id === t.dataset.id); if (it) { it.status = t.value; it.doneAt = t.value === 'done' ? new Date().toISOString() : ''; } });
  } else if (t.id === 'import-file' && t.files?.[0]) {
    try {
      const f = t.files[0]; if (f.size > 600000) throw Error('الملف أكبر من المسموح.');
      const data = JSON.parse(await f.text());
      const incoming = data && typeof data === 'object' && data.workspace ? data.workspace : data;
      if (!incoming || typeof incoming !== 'object' || !('profile' in incoming)) throw Error('الملف ليس نسخة بيانات من لمّاح.');
      if (!confirm('سيحل محتوى الملف محل مساحتك الحالية. متابعة؟')) { t.value = ''; return; }
      await persist(incoming); toast('استُوردت بياناتك.', 'ok'); render();
    } catch (err) { toast(err.message || 'تعذر قراءة الملف.', 'error'); }
  } else if (t.id === 'photo-file' && t.files?.[0]) {
    try {
      const f = t.files[0]; if (f.size > 5e6) throw Error('الصورة كبيرة؛ اختر صورة أصغر من 5 ميجابايت.');
      const img = await createImageBitmap(f), side = 200, c = document.createElement('canvas'); c.width = c.height = side;
      const k = Math.max(side / img.width, side / img.height), w = img.width * k, h = img.height * k;
      c.getContext('2d').drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
      const data = c.toDataURL('image/jpeg', 0.82);
      await mutate((w2) => { w2.profile.photo = data; }); toast('حُدّثت الصورة.', 'ok');
    } catch (err) { toast(err.message || 'تعذر قراءة الصورة.', 'error'); }
  } else if (t.id === 'prof-cluster') { s.ui.cluster = t.value; document.getElementById('prof-list').innerHTML = professionRows(s); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'prof-q') { s.ui.q = t.value; document.getElementById('prof-list').innerHTML = professionRows(s); }
  else if (t.form?.dataset.live === 'cv') document.getElementById('cv-preview').innerHTML = cvSheet(s, readCv(t.form));
});
dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
window.addEventListener('hashchange', () => { if (s.user) { const v = location.hash.slice(1); if (v !== s.view) go(v); } });

// ———————————————— البدء ————————————————
(async function init() {
  render();
  try { await loadBoot(); } catch (e) { s.error = e.message; }
  s.view = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  render();
  if (s.view === 'admin' && s.user?.role === 'admin') loadAdmin();
})();
