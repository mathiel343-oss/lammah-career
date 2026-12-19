// منطق «لمّاح» المشترك بين الخادم والمتصفح. دوال صافية دون اعتماد على أي واجهة.
import {
  TAGS, STAGES, MAJORS, PROFESSIONS, PROFESSION_BY_ID, PROFESSION_BY_NO, PROJECTS, PROJECT_BY_ID,
  TARGET_LEVEL, BEHAVIORAL_TIPS, CLUSTERS,
} from './careers-data.js';

export * from './careers-data.js';

export const LIMITS = { portfolio: 40, assessments: 30, checkins: 30, chat: 20, json: 262144 };
export const PREF_VALUES = { fontSize: ['sm', 'md', 'lg'], aiStyle: ['concise', 'detailed'], theme: ['light', 'dark', 'auto'], share: ['private', 'link', 'public'] };
export const INTERVIEW_VALUES = { style: ['lively', 'calm', 'formal'], wait: ['short', 'balanced', 'long'] };
export const STUDY_LEVELS = ['سنة أولى', 'سنة ثانية', 'سنة ثالثة', 'سنة رابعة', 'سنة خامسة', 'خريج', 'ماجستير', 'دكتوراه'];
const TAG_IDS = new Set(TAGS.map((t) => t.id));
const MAJOR_IDS = new Set(MAJORS.map((m) => m.id));
const STAGE_IDS = new Set(STAGES.map((s) => s.id));
const STATUSES = ['planned', 'doing', 'done'];
export const STATUS_LABELS = { planned: 'مخطط', doing: 'قيد التنفيذ', done: 'منجز' };

export const emptyWorkspace = () => ({
  version: 1,
  profile: {
    major: '', stage: 'student', university: '', gradYear: null, interests: [], strengths: [],
    clarityBefore: null, headline: '', summary: '', languages: '', links: [],
    phone: '', college: '', level: '', photo: '', skillLevels: {},
  },
  target: '',
  shortlist: [],
  assessments: [],
  portfolio: [],
  plan: null,
  checkins: [],
  chat: [],
  prefs: { fontSize: 'md', contrast: false, reduceMotion: false, aiStyle: 'concise', theme: 'light', share: 'private', notifyApp: true, notifyEmail: true, notifyWeekly: true, suggestions: true },
  interview: { style: 'lively', wait: 'balanced', hint: true, sessions: [] },
});

// ———————————————— تنقية البيانات (مشتركة: الخادم يفرضها دائمًا) ————————————————
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '');
const int = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
const iso = (v, fallback) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) ? new Date(t).toISOString() : fallback; };
const url = (v) => { const s = str(v, 300); return /^https?:\/\/[^\s<>"']+$/i.test(s) ? s : ''; };
const idOk = (v) => (typeof v === 'string' && /^[a-zA-Z0-9-]{6,48}$/.test(v) ? v : '');
const uniq = (a) => [...new Set(a)];
const newId = () => (globalThis.crypto?.randomUUID?.() || 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36));

export function competencyNames(profession) {
  return profession ? [...profession.behavioral, ...profession.technical] : [];
}

export function normalizeWorkspace(raw) {
  const base = emptyWorkspace();
  const r = raw && typeof raw === 'object' ? raw : {};
  const p = r.profile && typeof r.profile === 'object' ? r.profile : {};
  const now = new Date().toISOString();

  base.profile = {
    major: MAJOR_IDS.has(p.major) || p.major === 'other' ? p.major : '',
    stage: STAGE_IDS.has(p.stage) ? p.stage : 'student',
    university: str(p.university, 80),
    gradYear: int(p.gradYear, 2000, 2045),
    interests: uniq((Array.isArray(p.interests) ? p.interests : []).filter((t) => TAG_IDS.has(t))),
    strengths: uniq((Array.isArray(p.strengths) ? p.strengths : []).filter((t) => TAG_IDS.has(t))),
    clarityBefore: int(p.clarityBefore, 1, 5),
    headline: str(p.headline, 100),
    skillLevels: Object.fromEntries(Object.entries(p.skillLevels && typeof p.skillLevels === 'object' ? p.skillLevels : {}).filter(([k, v]) => TAG_IDS.has(k) && Number.isInteger(v) && v >= 0 && v <= 3)),
    phone: str(p.phone, 20).replace(/[^0-9+\s-]/g, ''), college: str(p.college, 80), level: STUDY_LEVELS.includes(p.level) ? p.level : '',
    photo: typeof p.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo) && p.photo.length <= 60000 ? p.photo : '',
    summary: str(p.summary, 600),
    languages: str(p.languages, 100),
    links: (Array.isArray(p.links) ? p.links : []).slice(0, 3)
      .map((l) => ({ label: str(l?.label, 40), url: url(l?.url) })).filter((l) => l.url),
  };

  base.target = PROFESSION_BY_ID[r.target] ? r.target : '';
  base.shortlist = uniq((Array.isArray(r.shortlist) ? r.shortlist : []).filter((id) => PROFESSION_BY_ID[id])).slice(0, 8);

  base.assessments = (Array.isArray(r.assessments) ? r.assessments : []).slice(-LIMITS.assessments).map((a) => {
    const prof = PROFESSION_BY_ID[a?.professionId];
    if (!prof) return null;
    const allowed = new Set(competencyNames(prof));
    const ratings = {};
    for (const [k, v] of Object.entries(a.ratings && typeof a.ratings === 'object' ? a.ratings : {})) {
      if (allowed.has(k) && [0, 1, 2, 3].includes(v)) ratings[k] = v;
    }
    return { at: iso(a.at, now), professionId: prof.id, ratings };
  }).filter(Boolean);

  const seen = new Set();
  base.portfolio = (Array.isArray(r.portfolio) ? r.portfolio : []).slice(0, LIMITS.portfolio).map((it) => {
    if (!it || typeof it !== 'object') return null;
    const title = str(it.title, 90);
    if (!title) return null;
    let id = idOk(it.id); if (!id || seen.has(id)) id = newId(); seen.add(id);
    const status = STATUSES.includes(it.status) ? it.status : 'planned';
    const createdAt = iso(it.createdAt, now);
    return {
      id, title, description: str(it.description, 500), link: url(it.link),
      projectId: PROJECT_BY_ID[it.projectId] ? it.projectId : '',
      competencies: uniq((Array.isArray(it.competencies) ? it.competencies : []).map((c) => str(c, 80)).filter(Boolean)).slice(0, 8),
      status, createdAt, doneAt: status === 'done' ? iso(it.doneAt, createdAt) : '',
    };
  }).filter(Boolean);

  const pl = r.plan;
  if (pl && typeof pl === 'object' && PROFESSION_BY_ID[pl.professionId] && Array.isArray(pl.weeks)) {
    base.plan = {
      at: iso(pl.at, now), professionId: pl.professionId, hoursPerWeek: int(pl.hoursPerWeek, 1, 40) ?? 5,
      source: pl.source === 'ai' ? 'ai' : 'auto',
      weeks: pl.weeks.slice(0, 6).map((w) => ({
        title: str(w?.title, 120),
        actions: (Array.isArray(w?.actions) ? w.actions : []).slice(0, 5).map((a) => str(a, 240)).filter(Boolean),
      })).filter((w) => w.title && w.actions.length),
    };
    if (!base.plan.weeks.length) base.plan = null;
    else {
      // خطوات الخطة المنجزة: مفاتيح "أسبوع-إجراء" الموجودة فعلًا فقط
      const valid = new Set(base.plan.weeks.flatMap((w, wi) => w.actions.map((_, ai) => wi + '-' + ai)));
      base.plan.done = uniq((Array.isArray(pl.done) ? pl.done : []).filter((k) => typeof k === 'string' && valid.has(k)));
    }
  }

  // تفضيلات العرض والمساعد (لها أثر فعلي في الواجهة وفي ردود المساعد)
  const pf = r.prefs && typeof r.prefs === 'object' ? r.prefs : {};
  base.prefs = {
    fontSize: PREF_VALUES.fontSize.includes(pf.fontSize) ? pf.fontSize : 'md',
    contrast: pf.contrast === true, reduceMotion: pf.reduceMotion === true,
    aiStyle: PREF_VALUES.aiStyle.includes(pf.aiStyle) ? pf.aiStyle : 'concise',
    theme: PREF_VALUES.theme.includes(pf.theme) ? pf.theme : 'light',
    share: 'private', // النشر العام غير مدعوم: ملف الأعمال خاص دائمًا
    notifyApp: pf.notifyApp !== false, notifyEmail: pf.notifyEmail !== false, notifyWeekly: pf.notifyWeekly !== false,
    suggestions: pf.suggestions !== false,
  };

  // تدريب المقابلات: جلسات نصية محفوظة لدى المستخدم فقط
  const iv = r.interview && typeof r.interview === 'object' ? r.interview : {};
  base.interview = {
    style: INTERVIEW_VALUES.style.includes(iv.style) ? iv.style : 'lively',
    wait: INTERVIEW_VALUES.wait.includes(iv.wait) ? iv.wait : 'balanced',
    hint: iv.hint !== false,
    sessions: (Array.isArray(iv.sessions) ? iv.sessions : []).slice(-20).map((x) => {
      const id = idOk(x?.id); if (!id) return null;
      const ev = x.evaluation && typeof x.evaluation === 'object' ? x.evaluation : null;
      return {
        id, at: iso(x.at, now), scenarioId: typeof x.scenarioId === 'string' && /^[a-z-]{2,20}$/.test(x.scenarioId) ? x.scenarioId : 'intro', professionId: typeof x.professionId === 'string' ? x.professionId.slice(0, 40) : '',
        ended: x.ended === true,
        messages: (Array.isArray(x.messages) ? x.messages : []).slice(-40).map((m) => (m && ['user', 'assistant'].includes(m.role) && str(m.text, 2000) ? { role: m.role, text: str(m.text, 2000) } : null)).filter(Boolean),
        evaluation: ev ? { strengths: (Array.isArray(ev.strengths) ? ev.strengths : []).slice(0, 4).map((a) => str(a, 200)).filter(Boolean), improve: (Array.isArray(ev.improve) ? ev.improve : []).slice(0, 4).map((a) => str(a, 200)).filter(Boolean), summary: str(ev.summary, 400) } : null,
      };
    }).filter(Boolean),
  };

  base.checkins = (Array.isArray(r.checkins) ? r.checkins : []).slice(-LIMITS.checkins).map((c) => {
    const clarity = int(c?.clarity, 1, 5);
    return clarity ? { at: iso(c.at, now), clarity, note: str(c.note, 200) } : null;
  }).filter(Boolean);

  base.chat = (Array.isArray(r.chat) ? r.chat : []).slice(-LIMITS.chat).map((m) => (
    m && ['user', 'assistant'].includes(m.role) && str(m.text, 4000)
      ? { role: m.role, text: str(m.text, 4000), at: iso(m.at, now) } : null
  )).filter(Boolean);
  return base;
}

// ———————————————— المطابقة (الخطوة 2) ————————————————
export function majorFit(majorId, profession) {
  const m = MAJORS.find((x) => x.id === majorId);
  if (!m) return 0;
  if (m.primary.includes(profession.no)) return 50;
  if (m.related.includes(profession.no)) return 30;
  return 0;
}

const tagTitle = (id) => TAGS.find((t) => t.id === id)?.title || id;

// درجة استرشادية من 100: 50 للتخصص (مباشر) أو 30 (جزئي)، حتى 30 للميول، حتى 20 للخبرات السابقة.
export function matchProfessions(profile) {
  const interests = new Set(profile.interests || []);
  const strengths = new Set(profile.strengths || []);
  const major = MAJORS.find((m) => m.id === profile.major);
  return PROFESSIONS.map((prof) => {
    const fit = majorFit(profile.major, prof);
    const hitI = prof.tags.filter((t) => interests.has(t));
    const hitS = prof.tags.filter((t) => strengths.has(t));
    const score = Math.min(100, fit + Math.min(30, hitI.length * 10) + Math.min(20, hitS.length * 7));
    const reasons = [];
    if (fit === 50) reasons.push(`مرتبطة مباشرة بتخصصك «${major.title}»`);
    else if (fit === 30) reasons.push(`مرتبطة جزئيًا بتخصصك «${major.title}»`);
    if (hitI.length) reasons.push('تطابق اهتمامك بـ ' + hitI.map(tagTitle).join('، '));
    if (hitS.length) reasons.push('تبني على خبرتك في ' + hitS.map(tagTitle).join('، '));
    return { id: prof.id, score, reasons };
  }).sort((a, b) => b.score - a.score || PROFESSION_BY_ID[a.id].no - PROFESSION_BY_ID[b.id].no);
}

export const hasProfileSignal = (p) => !!(p.major || (p.interests || []).length || (p.strengths || []).length);

// ———————————————— تحليل الفجوة (الخطوة 3) ————————————————
export function evidenceFor(ws, profession) {
  const names = new Set(competencyNames(profession));
  const out = new Map();
  for (const it of ws.portfolio) {
    if (it.status !== 'done') continue;
    const proves = [...it.competencies, ...(PROJECT_BY_ID[it.projectId]?.proves || [])];
    for (const c of proves) if (names.has(c)) out.set(c, (out.get(c) || 0) + 1);
  }
  return out;
}

export function latestAssessment(ws, professionId) {
  for (let i = ws.assessments.length - 1; i >= 0; i--) if (ws.assessments[i].professionId === professionId) return ws.assessments[i];
  return null;
}

// المهارة الموثقة بمشروع منجز تُحتسب «متوسط» على الأقل.
export function computeReadiness(profession, ratings, evidence = new Map()) {
  const items = [
    ...profession.technical.map((name) => ({ name, type: 'technical' })),
    ...profession.behavioral.map((name) => ({ name, type: 'behavioral' })),
  ].map((it) => {
    const self = ratings[it.name] ?? 0;
    const evidenced = evidence.has(it.name);
    const eff = evidenced ? Math.max(self, TARGET_LEVEL) : self;
    return { ...it, self, eff, evidenced, gap: Math.max(0, TARGET_LEVEL - eff) };
  });
  const total = items.length * TARGET_LEVEL;
  const got = items.reduce((s, i) => s + Math.min(i.eff, TARGET_LEVEL), 0);
  return { items, readiness: total ? Math.round((got / total) * 100) : 0 };
}

export function gapAnalysis(ws) {
  const profession = PROFESSION_BY_ID[ws.target];
  if (!profession) return null;
  const a = latestAssessment(ws, profession.id);
  const evidence = evidenceFor(ws, profession);
  const { items, readiness } = computeReadiness(profession, a?.ratings || {}, evidence);
  const gaps = items.filter((i) => i.gap > 0)
    .sort((x, y) => y.gap - x.gap || (x.type === y.type ? 0 : x.type === 'technical' ? -1 : 1));
  return { profession, assessed: !!a, assessedAt: a?.at || null, items, gaps, readiness };
}

export const projectsFor = (profession) => PROJECTS.filter((p) => p.cluster === profession.cluster);
export const projectsProving = (profession, name) => projectsFor(profession).filter((p) => p.proves.includes(name));
export const tipFor = (name) => BEHAVIORAL_TIPS[name] || '';

// ———————————————— الخطة التطويرية (الخطوتان 4 و6) ————————————————
export function buildPlan(ws, hoursPerWeek = 5) {
  const g = gapAnalysis(ws);
  if (!g) return null;
  const { profession, gaps } = g;
  const hrs = int(hoursPerWeek, 1, 40) ?? 5;
  const done = new Set(ws.portfolio.filter((p) => p.projectId).map((p) => p.projectId));
  const projs = projectsFor(profession).filter((p) => !done.has(p.id))
    .sort((a, b) => gaps.filter((x) => b.proves.includes(x.name)).length - gaps.filter((x) => a.proves.includes(x.name)).length);
  const g1 = gaps[0]?.name || 'أبرز جدارة في مهنتك المستهدفة';
  const g2 = gaps[1]?.name || g1;
  const g3 = gaps[2]?.name || g2;
  const p1 = projs[0]?.title || 'مشروع تطبيقي من اختيارك';
  const p2 = projs[1]?.title || 'مشروع ثانٍ يعمّق جدارة مختلفة';
  return {
    at: new Date().toISOString(), professionId: profession.id, hoursPerWeek: hrs, source: 'auto', done: [],
    weeks: [
      { title: 'الأسبوع 1 — التأسيس', actions: [
        `اقرأ وصف مهنة «${profession.name}» في دليل المهن واكتب ما يشدّك فيها وما يقلقك.`,
        `ابدأ تعلّم «${g1}» (خصّص ${Math.max(1, Math.round(hrs / 2))} ساعات هذا الأسبوع).`,
        `اختر مشروعك الأول: «${p1}»، وحدّد موعد تسليمه.`] },
      { title: 'الأسبوع 2 — التطبيق', actions: [
        `نفّذ مسودة «${p1}».`,
        `تدرّب على «${g2}» بتمرين صغير مرتبط بمشروعك.`,
        'اعرض مسودتك على مدرّس أو زميل متخصص واطلب ملاحظات محددة.'] },
      { title: 'الأسبوع 3 — الإتقان والتوثيق', actions: [
        'أنهِ المشروع في ضوء الملاحظات، وأضف له وصفًا ورابطًا أو ملفًا.',
        'غيّر حالته إلى «منجز» في ملف أعمالك لتُوثَّق مهاراته.',
        `ابدأ العمل على «${g3}».`] },
      { title: 'الأسبوع 4 — الهوية المهنية', actions: [
        'حدّث ملخصك المهني وسيرتك الذاتية من صفحة «هويتي المهنية».',
        `ابدأ مشروعك الثاني: «${p2}».`,
        'أعد تقييم مهاراتك وسجّل مدى وضوح مسارك في صفحة «تطوري».'] },
    ],
  };
}

// ———————————————— رحلة المستخدم والمؤشرات ————————————————
export const JOURNEY = [
  { id: 'discover', title: 'اكتشاف الملف', desc: 'حدّد تخصصك واهتماماتك ومهاراتك الحالية', view: 'discover' },
  { id: 'match', title: 'مطابقة المسارات', desc: 'اختر المهنة الإعلامية الأنسب لملفك', view: 'matches' },
  { id: 'analyze', title: 'تحليل المهارات', desc: 'اعرف الفجوة بين مهاراتك ومتطلبات المهنة', view: 'gap' },
  { id: 'build', title: 'بناء الكفاءة', desc: 'نفّذ مشاريع تطبيقية مرتبطة بالمهنة', view: 'portfolio' },
  { id: 'identity', title: 'الهوية المهنية', desc: 'نظّم إنجازاتك في ملف أعمال وسيرة ذاتية', view: 'identity' },
  { id: 'track', title: 'متابعة التقدم', desc: 'تابع إنجازاتك وخطواتك التالية', view: 'progress' },
];

export function journey(ws) {
  const p = ws.profile;
  const asm = ws.target ? latestAssessment(ws, ws.target) : null;
  const doneCount = ws.portfolio.filter((i) => i.status === 'done').length;
  const state = {
    discover: !!(p.major && p.interests.length),
    match: !!ws.target,
    analyze: !!asm,
    build: doneCount > 0 || (ws.portfolio.length > 0 ? 'partial' : false),
    identity: !!(p.headline && p.summary),
    track: ws.checkins.length > 0 || ws.assessments.filter((a) => a.professionId === ws.target).length > 1,
  };
  const steps = JOURNEY.map((s) => ({ ...s, status: state[s.id] === true ? 'done' : state[s.id] === 'partial' ? 'partial' : 'todo' }));
  const next = steps.find((s) => s.status !== 'done') || null;
  return { steps, next, completed: steps.filter((s) => s.status === 'done').length };
}

export function myStats(ws) {
  const g = gapAnalysis(ws);
  const first = ws.checkins[0]?.clarity, last = ws.checkins.at(-1)?.clarity;
  return {
    pathChosen: !!ws.target,
    assessed: !!g?.assessed,
    planStarted: !!ws.plan || ws.portfolio.length > 0,
    planDone: ws.plan?.done?.length || 0,
    planTotal: ws.plan ? ws.plan.weeks.reduce((n, w) => n + w.actions.length, 0) : 0,
    projectsDone: ws.portfolio.filter((i) => i.status === 'done').length,
    projectsTotal: ws.portfolio.length,
    readiness: g?.assessed ? g.readiness : null,
    clarityBefore: ws.profile.clarityBefore,
    clarityNow: last ?? null,
    clarityDelta: ws.profile.clarityBefore && last ? last - ws.profile.clarityBefore : null,
    firstCheckin: first ?? null,
  };
}

// مؤشرات النجاح الأربعة على مستوى المنصة (مجمّعة، دون بيانات شخصية)
export function computeKpis(workspaces) {
  const n = workspaces.length;
  const s = workspaces.map(myStats);
  const pct = (c) => (n ? Math.round((c / n) * 100) : 0);
  const withDelta = s.filter((x) => x.clarityDelta !== null);
  return {
    users: n,
    pathClarity: pct(s.filter((x) => x.pathChosen).length),
    completion: pct(s.filter((x) => x.assessed && x.planStarted).length),
    projectsDone: s.reduce((a, x) => a + x.projectsDone, 0),
    avgProjects: n ? Math.round((s.reduce((a, x) => a + x.projectsDone, 0) / n) * 10) / 10 : 0,
    clarityUsers: withDelta.length,
    avgClarityDelta: withDelta.length ? Math.round((withDelta.reduce((a, x) => a + x.clarityDelta, 0) / withDelta.length) * 10) / 10 : null,
  };
}

// اكتمال الملف الشخصي (نسبة الحقول المعبأة فعليًا)
export function profileCompleteness(p) {
  const f = [p.major, p.university, p.gradYear, p.interests.length, p.strengths.length, p.clarityBefore, p.headline, p.summary];
  return Math.round((f.filter(Boolean).length / f.length) * 100);
}

export const newItemId = newId;
