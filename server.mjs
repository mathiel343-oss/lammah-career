import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import {
  db, userSafe, hashPassword, verifyPassword, setting, putSetting, seal, apiKey,
  getWorkspace, putWorkspace, allWorkspaces, deleteUser,
} from './lib/storage.mjs';
import { AppError, reserveCall, refundCall, dailyLimit, textModel, responseText, baseUrl, explainMatches, aiPlan, cvSummary, ask, interviewReply, interviewEvaluate, transcribe, speech, AUDIO_TYPES } from './lib/ai.mjs';
import { SCENARIO_BY_ID } from './public/shared/interview-data.js';
const idOkId = (v) => (typeof v === 'string' && /^[a-zA-Z0-9-]{6,48}$/.test(v) ? v : '');
import { computeKpis, normalizeWorkspace, LIMITS } from './public/shared/careers.js';

export const VERSION = '2.2.3';
const browserLogin = process.env.BROWSER_LOGIN !== '0';
const prod = process.env.NODE_ENV === 'production';
const publicDir = resolve('public');
const origin = process.env.PUBLIC_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + (process.env.PORT || 3000);
const listenHost = process.env.HOST || '0.0.0.0';
if (prod && !origin.startsWith('https://')) throw Error('Production requires an HTTPS PUBLIC_ORIGIN.');

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && !db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get()) {
  if (process.env.ADMIN_PASSWORD.length < 12) throw Error('Admin password requires 12+ characters.');
  db.prepare('INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)')
    .run(randomUUID(), 'مسؤول لمّاح', process.env.ADMIN_EMAIL.toLowerCase(), await hashPassword(process.env.ADMIN_PASSWORD), 'admin');
}

// ———————————————— أدوات مساعدة ————————————————
const limiter = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of limiter) if (v.until < now) limiter.delete(k);
  db.prepare('DELETE FROM logins WHERE expires<?').run(now);
}, 60000).unref();
const digest = (v) => createHash('sha256').update(v).digest('hex');
function rate(key, max = 30, window = 60000) {
  const now = Date.now();
  let x = limiter.get(key);
  if (!x || x.until < now) x = { count: 0, until: now + window };
  x.count++; limiter.set(key, x);
  if (x.count > max) throw new AppError(429, 'طلبات كثيرة خلال وقت قصير. انتظر قليلًا ثم أعد المحاولة.');
}
const cookie = (res, token) => res.setHeader('Set-Cookie', `lammah_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${prod ? '; Secure' : ''}`);
function session(req, res) {
  const token = (req.headers.cookie || '').match(/(?:^|; )lammah_session=([a-f0-9]{64})/)?.[1];
  let row = token ? db.prepare('SELECT * FROM logins WHERE token=? AND expires>?').get(digest(token), Date.now()) : null;
  if (!row) {
    const t = randomBytes(32).toString('hex');
    row = { token: digest(t), csrf: randomBytes(32).toString('hex'), user_id: null, expires: Date.now() + 7 * 86400000 };
    db.prepare('INSERT INTO logins(token,user_id,csrf,expires) VALUES(?,?,?,?)').run(row.token, null, row.csrf, row.expires);
    cookie(res, t);
  }
  return row;
}
function login(res, previous, user) {
  db.prepare('DELETE FROM logins WHERE token=?').run(previous.token);
  const token = randomBytes(32).toString('hex'), csrf = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO logins(token,user_id,csrf,expires) VALUES(?,?,?,?)').run(digest(token), user.id, csrf, Date.now() + 7 * 86400000);
  cookie(res, token);
  return { user: userSafe(user), csrf };
}
const send = (res, data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
async function readJson(req) {
  const max = 4 * 1024 * 1024; const chunks = []; let size = 0;
  try {
    for await (const c of req) { size += c.length; if (size > max) throw new AppError(413, 'حجم الطلب أكبر من المسموح.'); chunks.push(c); }
    return JSON.parse(Buffer.concat(chunks).toString() || '{}');
  } catch (e) { if (e instanceof AppError) throw e; throw new AppError(400, 'بيانات الطلب غير صالحة.'); }
}
function clean(value, max = 100) {
  if (typeof value !== 'string' || value.trim().length > max) throw new AppError(400, 'تحقق من الحقول المطلوبة.');
  return value.trim();
}
function password(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) throw new AppError(400, 'كلمة المرور يجب أن تكون بين 12 و128 حرفًا.');
  return value;
}
function email(value) {
  value = clean(value, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new AppError(400, 'أدخل بريدًا إلكترونيًا صالحًا.');
  return value;
}
const requireUser = (u) => { if (!u) throw new AppError(401, 'سجّل الدخول للمتابعة.'); };
const requireAdmin = (u) => { requireUser(u); if (u.role !== 'admin') throw new AppError(403, 'هذه الصفحة مخصصة لمسؤول المنصة.'); };
const providerInfo = () => ({ ready: !!apiKey(), model: textModel(), dailyLimit: dailyLimit() });
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };

// ———————————————— الخادم ————————————————
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  if (prod) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    const url = new URL(req.url, origin), path = url.pathname;
    if (path === '/health') return send(res, { ok: true, version: VERSION, edition: 'windows-simple', browserLogin });

    if (!path.startsWith('/api/')) {
      if (!['GET', 'HEAD'].includes(req.method)) throw new AppError(405, 'الطريقة غير مدعومة.');
      let safe; try { safe = decodeURIComponent(path); } catch { throw new AppError(404, 'الصفحة غير موجودة.'); }
      if (safe.split('/').some((p) => p.startsWith('.'))) throw new AppError(404, 'الصفحة غير موجودة.');
      const file = resolve(publicDir, '.' + (safe === '/' ? '/index.html' : safe));
      if (!file.startsWith(publicDir + sep)) throw new AppError(404, 'الصفحة غير موجودة.');
      let actual = file;
      try { if (!(await stat(actual)).isFile()) throw Error(); } catch { if (!extname(safe)) actual = resolve(publicDir, 'index.html'); else throw new AppError(404, 'الملف غير موجود.'); }
      res.writeHead(200, { 'Content-Type': MIME[extname(actual)] || 'application/octet-stream', 'Cache-Control': ['.html', '.js', '.css'].includes(extname(actual)) ? 'no-cache' : 'public,max-age=3600' });
      return res.end(req.method === 'HEAD' ? undefined : await readFile(actual));
    }

    const ip = process.env.TRUST_PROXY === '1' ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress).toString().split(',')[0].trim() : req.socket.remoteAddress;
    rate('general:' + ip, 240);
    const s = session(req, res);
    const browserKey = req.headers['x-browser-account'] || '';
    const u = browserLogin
      ? (/^[a-f0-9]{64}$/.test(browserKey) ? db.prepare('SELECT * FROM users WHERE id=?').get(digest(browserKey)) : null)
      : (s.user_id ? db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id) : null);

    if (req.method !== 'GET') {
      const supplied = Buffer.from(req.headers['x-csrf-token'] || ''), expected = Buffer.from(s.csrf);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new AppError(403, 'انتهت صلاحية الصفحة. حدّثها ثم أعد المحاولة.');
      if (req.headers.origin && req.headers.origin !== origin) throw new AppError(403, 'مصدر الطلب غير مسموح.');
    }

    if (path === '/api/bootstrap' && req.method === 'GET') {
      return send(res, {
        csrf: s.csrf, browserLogin, backendUser: !!u, user: userSafe(u),
        configured: !!db.prepare('SELECT id FROM users WHERE role=? LIMIT 1').get('admin'),
        provider: providerInfo(), workspace: u ? getWorkspace(u.id) : null,
      });
    }

    // —— الدخول ——
    if (path === '/api/auth/browser' && req.method === 'POST') {
      if (!browserLogin) throw new AppError(404, 'الدخول المحلي غير مفعّل.');
      rate('browser-login:' + ip, 60, 900000);
      const b = await readJson(req);
      if (!/^[a-f0-9]{64}$/.test(b.accessKey || '')) throw new AppError(400, 'بيانات الحساب المحلي غير صالحة.');
      const id = digest(b.accessKey), existing = db.prepare('SELECT * FROM users WHERE id=?').get(id);
      if (!existing) {
        db.prepare('INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)').run(id, 'مستخدم محلي', id + '@browser.invalid', '!', 'student');
        if (b.workspace) putWorkspace(id, b.workspace); // استعادة المساحة المحفوظة في هذا المتصفح
      }
      return send(res, { csrf: s.csrf, user: userSafe(db.prepare('SELECT * FROM users WHERE id=?').get(id)) });
    }
    if (path === '/api/auth/register' && req.method === 'POST') {
      if (browserLogin) throw new AppError(404, 'التسجيل على الخادم غير مفعّل.');
      rate('register:' + ip, Number(process.env.REGISTER_LIMIT_PER_HOUR || 5), 3600000);
      if (!db.prepare('SELECT id FROM users WHERE role=?').get('admin')) throw new AppError(503, 'يحتاج المسؤول إلى إعداد المنصة أولًا.');
      const b = await readJson(req); const e = email(b.email), p = password(b.password), name = clean(b.name, 70);
      if (name.length < 2 || b.consent !== true) throw new AppError(400, 'أدخل اسمك ووافق على معالجة بياناتك المهنية.');
      if (db.prepare('SELECT id FROM users WHERE email=?').get(e)) throw new AppError(409, 'تعذر إنشاء الحساب بهذا البريد. استخدم تسجيل الدخول أو بريدًا آخر.');
      const user = { id: randomUUID(), name, email: e, password: await hashPassword(p), role: 'student' };
      db.prepare('INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)').run(user.id, name, e, user.password, user.role);
      return send(res, login(res, s, user), 201);
    }
    if (path === '/api/auth/login' && req.method === 'POST') {
      if (browserLogin) throw new AppError(404, 'الدخول على الخادم غير مفعّل.');
      rate('login:' + ip, 12, 900000);
      const b = await readJson(req); const e = email(b.email); rate('login-email:' + e, 12, 900000);
      const p = typeof b.password === 'string' && b.password.length <= 128 ? b.password : '';
      const user = db.prepare('SELECT * FROM users WHERE email=?').get(e);
      const verified = await verifyPassword(p, user?.password || '00000000000000000000000000000000:' + '0'.repeat(128));
      if (!user || !verified) throw new AppError(401, 'البريد أو كلمة المرور غير صحيح.');
      return send(res, login(res, s, user));
    }

    requireUser(u);

    if (path === '/api/auth/logout' && req.method === 'POST') {
      db.prepare('DELETE FROM logins WHERE token=?').run(s.token);
      res.setHeader('Set-Cookie', `lammah_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${prod ? '; Secure' : ''}`);
      return send(res, { ok: true });
    }
    if (path === '/api/profile' && req.method === 'POST') {
      const b = await readJson(req); const name = clean(b.name, 70);
      if (name.length < 2) throw new AppError(400, 'الاسم قصير جدًا.');
      db.prepare('UPDATE users SET name=? WHERE id=?').run(name, u.id);
      return send(res, { ok: true });
    }
    if (path === '/api/password' && req.method === 'POST') {
      if (browserLogin) throw new AppError(404, 'غيّر كلمة المرور من إعدادات الحساب المحلي.');
      rate('password:' + u.id, 5, 900000);
      const b = await readJson(req);
      if (typeof b.current !== 'string' || b.current.length > 128 || !(await verifyPassword(b.current, u.password))) throw new AppError(400, 'كلمة المرور الحالية غير صحيحة.');
      db.prepare('UPDATE users SET password=? WHERE id=?').run(await hashPassword(password(b.password)), u.id);
      db.prepare('DELETE FROM logins WHERE user_id=? AND token!=?').run(u.id, s.token);
      return send(res, { ok: true });
    }

    if (path === '/api/auth/logout-others' && req.method === 'POST') {
      if (browserLogin) throw new AppError(404, 'غير متاح في وضع حساب المتصفح.');
      const r = db.prepare('DELETE FROM logins WHERE user_id=? AND token!=?').run(u.id, s.token);
      return send(res, { ok: true, closed: Number(r.changes) });
    }
    if (path === '/api/account/delete' && req.method === 'POST') {
      rate('delete:' + u.id, 5, 900000);
      const b = await readJson(req);
      if (b.confirm !== 'حذف') throw new AppError(400, 'اكتب كلمة «حذف» للتأكيد.');
      if (u.role === 'admin') throw new AppError(403, 'لا يمكن حذف حساب المسؤول من الواجهة.');
      if (!browserLogin) {
        if (typeof b.password !== 'string' || b.password.length > 128 || !(await verifyPassword(b.password, u.password))) throw new AppError(400, 'كلمة المرور غير صحيحة.');
      }
      deleteUser(u.id);
      res.setHeader('Set-Cookie', `lammah_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${prod ? '; Secure' : ''}`);
      return send(res, { ok: true });
    }

    // —— المساحة المهنية ——
    if (path === '/api/workspace' && req.method === 'POST') {
      rate('workspace:' + u.id, 90);
      const b = await readJson(req);
      if (JSON.stringify(b.workspace ?? null).length > LIMITS.json * 2) throw new AppError(413, 'بيانات المساحة أكبر من المسموح.');
      return send(res, { workspace: putWorkspace(u.id, b.workspace) });
    }
    if (path === '/api/export' && req.method === 'GET') return send(res, { user: userSafe(u), workspace: getWorkspace(u.id), exportedAt: new Date().toISOString() });

    // —— المساعد الذكي (اختياري) ——
    const aiMatch = path.match(/^\/api\/ai\/(explain|plan|summary|ask|interview|transcribe|speak)$/);
    if (aiMatch && req.method === 'POST') {
      rate('ai:' + u.id, 12);
      const b = await readJson(req);
      // يُحفظ آخر وضع للمساحة أولًا حتى يعمل المساعد على بيانات المستخدم الحالية
      const ws = b.workspace ? putWorkspace(u.id, b.workspace) : getWorkspace(u.id);
      reserveCall(u);
      try {
      switch (aiMatch[1]) {
        case 'explain': return send(res, { items: await explainMatches(ws) });
        case 'summary': return send(res, { summary: await cvSummary(ws) });
        case 'plan': {
          const hours = Number.isInteger(b.hoursPerWeek) && b.hoursPerWeek >= 1 && b.hoursPerWeek <= 40 ? b.hoursPerWeek : 5;
          const plan = await aiPlan(ws, hours);
          return send(res, { workspace: putWorkspace(u.id, { ...ws, plan }) });
        }
        case 'interview': {
          // جلسة تدريب نصية: بدء (بلا text) أو متابعة أو إنهاء مع تقييم
          const sid = idOkId(b.sessionId); if (!sid) throw new AppError(400, 'جلسة غير صالحة.');
          const scenarioId = SCENARIO_BY_ID[b.scenarioId] ? b.scenarioId : 'intro';
          const iv = structuredClone(ws.interview);
          let ses = iv.sessions.find((x) => x.id === sid);
          if (!ses) { ses = { id: sid, at: new Date().toISOString(), scenarioId, professionId: ws.target || '', ended: false, messages: [], evaluation: null }; iv.sessions.push(ses); }
          if (b.end) {
            if (ses.messages.filter((m) => m.role === 'user').length < 1) throw new AppError(400, 'شارك بإجابة واحدة على الأقل قبل التقييم.');
            ses.evaluation = await interviewEvaluate(ws, ses); ses.ended = true;
          } else {
            const text = b.text === undefined ? '' : clean(b.text, 1500);
            if (text) ses.messages.push({ role: 'user', text });
            else if (ses.messages.length) throw new AppError(400, 'اكتب إجابتك أولًا.');
            ses.messages.push({ role: 'assistant', text: await interviewReply(ws, ses) });
          }
          return send(res, { workspace: putWorkspace(u.id, { ...ws, interview: iv }) });
        }
        case 'transcribe': {
          // الصوت يصل base64 داخل JSON (حد 2.5 ميغابايت ≈ دقيقتان). لا يُخزَّن.
          const mime = String(b.mime || '').split(';')[0].trim().toLowerCase();
          if (!AUDIO_TYPES[mime]) throw new AppError(400, 'صيغة الصوت غير مدعومة.');
          if (typeof b.audio !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b.audio)) throw new AppError(400, 'تسجيل غير صالح.');
          const buf = Buffer.from(b.audio, 'base64');
          if (buf.length < 1500) throw new AppError(400, 'التسجيل قصير جدًا. تكلّم ثم أوقف التسجيل.');
          if (buf.length > 2.5 * 1024 * 1024) throw new AppError(413, 'التسجيل أطول من المسموح. اجعله أقل من دقيقتين.');
          return send(res, { text: await transcribe(buf, mime) });
        }
        case 'speak': {
          const text = clean(b.text, 700); if (!text) throw new AppError(400, 'لا يوجد نص للقراءة.');
          return send(res, { audio: await speech(text), mime: 'audio/mpeg' });
        }
        case 'ask': {
          const text = clean(b.text, 1500); if (!text) throw new AppError(400, 'اكتب سؤالك أولًا.');
          const reply = await ask(ws, text), at = new Date().toISOString();
          const next = putWorkspace(u.id, { ...ws, chat: [...ws.chat, { role: 'user', text, at }, { role: 'assistant', text: reply, at }] });
          return send(res, { workspace: next, reply });
        }
      }
      } catch (e) { refundCall(u); throw e; }
    }

    // —— الإدارة ——
    if (path === '/api/admin/settings' && req.method === 'POST') {
      requireAdmin(u);
      const b = await readJson(req), model = clean(b.model, 100);
      if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new AppError(400, 'اسم النموذج غير صالح.');
      const limit = Number(b.dailyLimit ?? dailyLimit());
      if (!Number.isInteger(limit) || limit < 0 || limit > 100000) throw new AppError(400, 'حد الاستخدام غير صالح.');
      putSetting('model', model); putSetting('daily_ai_limit', String(limit));
      return send(res, { ok: true, provider: providerInfo() });
    }
    if (path === '/api/admin/test' && req.method === 'POST') {
      requireAdmin(u); rate('test:' + u.id, 3); reserveCall(u);
      await responseText('أجب بكلمة واحدة بالعربية.', 'قل جاهز.');
      return send(res, { ok: true, message: 'نجح الاتصال بالنموذج.' });
    }
    if (path === '/api/admin/reset-password' && req.method === 'POST') {
      requireAdmin(u);
      if (browserLogin) throw new AppError(404, 'غير متاح في وضع حساب المتصفح.');
      rate('reset:' + u.id, 10, 900000);
      const b = await readJson(req), target = db.prepare('SELECT * FROM users WHERE id=?').get(String(b.userId || ''));
      if (!target || target.role === 'admin') throw new AppError(404, 'الحساب غير موجود.');
      const temp = randomBytes(9).toString('base64url') + 'A1'; // 14 حرفًا يُعرض مرة واحدة فقط
      db.prepare('UPDATE users SET password=? WHERE id=?').run(await hashPassword(temp), target.id);
      db.prepare('DELETE FROM logins WHERE user_id=?').run(target.id);
      return send(res, { ok: true, temporaryPassword: temp });
    }
    if (path === '/api/admin/users' && req.method === 'GET') {
      requireAdmin(u);
      return send(res, db.prepare('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC LIMIT 500').all());
    }
    if (path === '/api/admin/kpis' && req.method === 'GET') {
      requireAdmin(u);
      return send(res, { ...computeKpis(allWorkspaces()), scope: browserLogin ? 'browser' : 'server' });
    }
    throw new AppError(404, 'المسار غير موجود.');
  } catch (e) {
    if (!(e instanceof AppError)) console.error('Request failed:', e.message);
    if (!res.headersSent) send(res, { error: e instanceof AppError ? e.message : 'تعذر إكمال العملية. حاول مرة أخرى.', ...(e instanceof AppError && e.details ? { details: e.details } : {}) }, e.status || 500);
    else res.end();
  }
});
server.requestTimeout = 70000; server.headersTimeout = 10000;
server.on('error', (error) => { console.error(error.code === 'EADDRINUSE' ? 'المنفذ مستخدم. أغلق نافذة لمّاح القديمة أو غيّر PORT وPUBLIC_ORIGIN معًا.' : 'تعذر تشغيل الخادم: ' + error.message); process.exit(1); });
server.listen(Number(process.env.PORT || 3000), listenHost, () => { console.log(`Lammah v${VERSION} listening on port ${process.env.PORT || 3000}.`); const k = apiKey(); console.log(k ? `مفتاح OpenAI: موجود (ينتهي بـ ${k.slice(-4)})` : 'مفتاح OpenAI: غير موجود (ضعه في OPENAI_API_KEY داخل .env)'); });
const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
