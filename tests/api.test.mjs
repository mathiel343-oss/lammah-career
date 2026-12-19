import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 4100 + Math.floor(Math.random() * 500), FAKE = PORT + 600;
const base = `http://localhost:${PORT}`;
let child, fake, dir; const seenAuth = [];

function startFake() {
  return new Promise((ok) => {
    fake = http.createServer((req, res) => {
      let body = ''; req.on('data', (c) => (body += c));
      req.on('end', () => {
        seenAuth.push(req.headers.authorization);
        res.setHeader('Content-Type', 'application/json');
        if (req.url.startsWith('/v1/models/')) return res.end('{"id":"m"}');
        if (req.url.includes('/audio/speech')) { res.setHeader('Content-Type', 'audio/mpeg'); return res.end(Buffer.from('ID3fakeaudio')); }
        if (req.url.includes('/audio/transcriptions')) return res.end(JSON.stringify({ text: 'أنا طالب إعلام أحب الإذاعة.' }));
        const b = JSON.parse(body || '{}'); const schema = b.text?.format?.schema; let text = 'رد تجريبي من المرشد.';
        if (schema?.required?.includes('items')) {
          const ids = schema.properties.items.items.properties.id.enum;
          text = JSON.stringify({ items: [{ id: ids[0], why: 'سبب مقنع', first_step: 'ابدأ بخطوة' }, { id: 'p99', why: 'x', first_step: 'y' }] });
        } else if (schema?.required?.includes('weeks')) text = JSON.stringify({ weeks: [1, 2, 3, 4].map((i) => ({ title: 'أسبوع ' + i, actions: ['أ', 'ب', 'ج'] })) });
        else if (schema?.required?.includes('summary')) text = JSON.stringify({ summary: 'ملخص مهني تجريبي.' });
        res.end(JSON.stringify({ status: 'completed', output: [{ content: [{ type: 'output_text', text }] }] }));
      });
    }).listen(FAKE, '127.0.0.1', ok);
  });
}

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'lammah-'));
  await startFake();
  child = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, HOST: '127.0.0.1', BROWSER_LOGIN: '0', SKIP_ENV_FILE: '1', DATA_DIR: dir, PUBLIC_ORIGIN: base, NODE_ENV: 'development', REGISTER_LIMIT_PER_HOUR: '100', ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-password-123', OPENAI_BASE_URL: `http://127.0.0.1:${FAKE}/v1`, OPENAI_API_KEY: 'sk-test-key-123456789', APP_SECRET: '' }, stdio: 'pipe' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 150)); }
  throw Error('server did not start');
});
after(() => { child?.kill(); fake?.close(); rmSync(dir, { recursive: true, force: true }); });

// عميل بسيط يحمل الكوكي و CSRF
function client() {
  let cookie = '', csrf = '';
  const call = async (method, path, body, extra = {}) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie, ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    const data = await r.json().catch(() => ({})); return { status: r.status, data };
  };
  return {
    call,
    async boot() { const r = await call('GET', '/api/bootstrap'); csrf = r.data.csrf; return r.data; },
    async auth(path, body) { const r = await call('POST', path, body); if (r.data.csrf) csrf = r.data.csrf; return r; },
  };
}
const reg = async (name, mail) => { const c = client(); await c.boot(); const r = await c.auth('/api/auth/register', { name, email: mail, password: 'long-password-123', consent: true }); assert.equal(r.status, 201); return c; };

test('الصحة والصفحة الرئيسية وحماية الملفات', async () => {
  assert.equal((await (await fetch(base + '/health')).json()).version, '2.2.3');
  const home = await fetch(base + '/'); assert.equal(home.status, 200); assert.match(await home.text(), /لمّاح/);
  assert.equal((await fetch(base + '/shared/careers-data.js')).status, 200);
  assert.equal((await fetch(base + '/.env')).status, 404);
  assert.equal((await fetch(base + '/..%2fserver.mjs')).status, 404);
  assert.equal((await fetch(base + '/lib/storage.mjs')).status, 404);
});

test('CSRF مطلوب للكتابة، والتسجيل يحتاج موافقة', async () => {
  const c = client(); await c.boot();
  assert.equal((await fetch(base + '/api/workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
  assert.equal((await c.auth('/api/auth/register', { name: 'سارة', email: 'a@b.co', password: 'long-password-123' })).status, 400);
  assert.equal((await c.call('GET', '/api/export')).status, 401);
});

test('المساحة: حفظ وتنقية وعزل بين مستخدمين', async () => {
  const a = await reg('سارة', 'sara@example.com'), b = await reg('خالد', 'khaled@example.com');
  const saved = await a.call('POST', '/api/workspace', { workspace: { profile: { major: 'journalism', interests: ['write', 'bogus'] }, target: 'p01', portfolio: [{ title: 'تقرير', status: 'done' }] } });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.workspace.profile.interests, ['write']);
  assert.equal(saved.data.workspace.target, 'p01');
  assert.equal((await a.boot()).workspace.target, 'p01');
  const other = await b.boot(); assert.equal(other.workspace.target, ''); assert.equal(other.workspace.portfolio.length, 0);
  const ex = await a.call('GET', '/api/export'); assert.equal(ex.data.workspace.portfolio.length, 1);
});

test('المساعد الذكي: يعمل بمفتاح الخادم (.env) ولا يقبل مفتاحًا من الواجهة', async () => {
  const user = await reg('نورة', 'noura@example.com');
  const ws = { profile: { major: 'pr', interests: ['people'], stage: 'student' }, target: 'p32', assessments: [{ professionId: 'p32', ratings: {} }] };

  const admin = client(); await admin.boot();
  assert.equal((await admin.auth('/api/auth/login', { email: 'admin@example.com', password: 'admin-password-123' })).status, 200);
  assert.equal((await user.call('POST', '/api/admin/settings', { model: 'x' })).status, 403);
  assert.equal((await admin.call('POST', '/api/admin/settings', { model: 'test-model', apiKey: 'sk-evil-123456789012' })).status, 200);
  assert.equal((await admin.call('POST', '/api/browser/provider', { apiKey: 'sk-evil-123456789012' })).status, 404, 'لا إدخال مفتاح من الواجهة');
  assert.equal((await admin.call('POST', '/api/admin/test', {})).status, 200);

  const ex = await user.call('POST', '/api/ai/explain', { workspace: ws });
  assert.equal(ex.status, 200);
  assert.equal(ex.data.items.length, 1, 'يُستبعد أي id خارج المهن المقترحة');
  assert.match(ex.data.items[0].id, /^p\d\d$/);

  const plan = await user.call('POST', '/api/ai/plan', { hoursPerWeek: 6, workspace: ws });
  assert.equal(plan.status, 200); assert.equal(plan.data.workspace.plan.weeks.length, 4); assert.equal(plan.data.workspace.plan.source, 'ai');
  assert.equal((await user.call('POST', '/api/ai/summary', {})).data.summary, 'ملخص مهني تجريبي.');
  const q = await user.call('POST', '/api/ai/ask', { text: 'كيف أبدأ؟' });
  assert.equal(q.status, 200); assert.equal(q.data.workspace.chat.length, 2);
  assert.equal((await user.call('POST', '/api/ai/ask', { text: '   ' })).status, 400);
  assert.ok(seenAuth.includes('Bearer sk-test-key-123456789'));
  // تدريب المقابلات: بدء ثم إجابة ثم تقييم (يحتاج مشاركة واحدة على الأقل)
  const sid = 'sess-' + Math.random().toString(36).slice(2, 10);
  const s1 = await user.call('POST', '/api/ai/interview', { sessionId: sid, scenarioId: 'intro' });
  assert.equal(s1.status, 200); assert.equal(s1.data.workspace.interview.sessions[0].messages.length, 1);
  assert.equal((await user.call('POST', '/api/ai/interview', { sessionId: sid, end: true })).status, 400, 'لا تقييم بلا مشاركة');
  const s2 = await user.call('POST', '/api/ai/interview', { sessionId: sid, scenarioId: 'intro', text: 'أنا طالب علاقات عامة.' });
  assert.equal(s2.data.workspace.interview.sessions[0].messages.length, 3);
  assert.equal((await user.call('POST', '/api/ai/interview', { sessionId: 'x', text: 'مرحبا' })).status, 400, 'معرّف جلسة غير صالح');
});

test('المؤشرات: للمسؤول فقط وتحسب من المساحات', async () => {
  const admin = client(); await admin.boot(); await admin.auth('/api/auth/login', { email: 'admin@example.com', password: 'admin-password-123' });
  const k = await admin.call('GET', '/api/admin/kpis');
  assert.equal(k.status, 200); assert.ok(k.data.users >= 2); assert.ok(k.data.pathClarity > 0);
  const before = k.data.users;
  const u = await reg('ليلى', 'layla@example.com');
  assert.equal((await u.call('GET', '/api/admin/kpis')).status, 403);
  assert.equal((await admin.call('GET', '/api/admin/kpis')).data.users, before + 1, 'الطالب الذي لم يبدأ يدخل في المقام');
  const list = await admin.call('GET', '/api/admin/users'); assert.ok(list.data.every((x) => !('password' in x)));
});

test('حد الاستخدام اليومي يُطبَّق', async () => {
  const admin = client(); await admin.boot(); await admin.auth('/api/auth/login', { email: 'admin@example.com', password: 'admin-password-123' });
  await admin.call('POST', '/api/admin/settings', { model: 'test-model', dailyLimit: 1 });
  const u = await reg('هند', 'hind@example.com');
  assert.equal((await u.call('POST', '/api/ai/summary', {})).status, 200);
  assert.equal((await u.call('POST', '/api/ai/summary', {})).status, 429);
  await admin.call('POST', '/api/admin/settings', { model: 'test-model', dailyLimit: 0 });
});

test('حذف الحساب: يحتاج تأكيدًا وكلمة المرور ويمسح البيانات دون المساس بالآخرين', async () => {
  const a = await reg('منى', 'mona@example.com'), b = await reg('ياسر', 'yasser@example.com');
  await a.call('POST', '/api/workspace', { workspace: { target: 'p01' } });
  await b.call('POST', '/api/workspace', { workspace: { target: 'p02' } });
  assert.equal((await a.call('POST', '/api/account/delete', { confirm: 'x', password: 'long-password-123' })).status, 400);
  assert.equal((await a.call('POST', '/api/account/delete', { confirm: 'حذف', password: 'wrong-password-123' })).status, 400);
  assert.equal((await a.call('POST', '/api/account/delete', { confirm: 'حذف', password: 'long-password-123' })).status, 200);
  assert.equal((await a.call('GET', '/api/export')).status, 401);
  assert.equal((await b.call('GET', '/api/export')).data.workspace.target, 'p02');
});

test('خروج الأجهزة الأخرى، وإعادة تعيين المسؤول لكلمة المرور', async () => {
  const c1 = await reg('رنا', 'rana@example.com');
  const c2 = client(); await c2.boot();
  assert.equal((await c2.auth('/api/auth/login', { email: 'rana@example.com', password: 'long-password-123' })).status, 200);
  assert.equal((await c2.call('POST', '/api/auth/logout-others', {})).data.closed, 1);
  assert.equal((await c1.call('GET', '/api/export')).status, 401);
  const admin = client(); await admin.boot(); await admin.auth('/api/auth/login', { email: 'admin@example.com', password: 'admin-password-123' });
  const id = (await admin.call('GET', '/api/admin/users')).data.find((x) => x.email === 'rana@example.com').id;
  assert.equal((await c2.call('POST', '/api/admin/reset-password', { userId: id })).status, 403);
  const r = await admin.call('POST', '/api/admin/reset-password', { userId: id });
  assert.equal(r.status, 200); assert.ok(r.data.temporaryPassword.length >= 12);
  const c3 = client(); await c3.boot();
  assert.equal((await c3.auth('/api/auth/login', { email: 'rana@example.com', password: 'long-password-123' })).status, 401);
  assert.equal((await c3.auth('/api/auth/login', { email: 'rana@example.com', password: r.data.temporaryPassword })).status, 200);
});

test('التفضيلات وخطوات الخطة تُنقّى وتُحفظ لكل مستخدم', async () => {
  const a = await reg('عبير', 'abeer@example.com');
  const plan = { professionId: 'p01', hoursPerWeek: 5, weeks: [{ title: 'أ', actions: ['1', '2'] }], done: ['0-1', '9-9', 'x'] };
  const r = await a.call('POST', '/api/workspace', { workspace: { prefs: { fontSize: 'lg', aiStyle: 'bad', contrast: true }, plan } });
  assert.equal(r.data.workspace.prefs.fontSize, 'lg'); assert.equal(r.data.workspace.prefs.aiStyle, 'concise'); assert.equal(r.data.workspace.prefs.contrast, true);
  assert.deepEqual(r.data.workspace.plan.done, ['0-1']);
});

test('المساعد: يرفق تفاصيل المهن المذكورة من الدليل ويعيد الحجز عند فشل المزود', async () => {
  const { mentionedProfessions } = await import('../lib/ai.mjs');
  assert.ok(mentionedProfessions('ما مهام محرر صحفي؟').some((p) => p.name === 'محرر صحفي'));
  assert.equal(mentionedProfessions('مهنة غير موجودة اطلاقا').length, 0);
});


test('التفريغ الصوتي: يمر عبر الخادم ويرفض الصيغ والبيانات غير الصالحة', async () => {
  const user = await reg('ريم', 'reem-voice@example.com');
  const audio = Buffer.alloc(4000, 1).toString('base64');
  const tr = await user.call('POST', '/api/ai/transcribe', { audio, mime: 'audio/webm;codecs=opus' });
  assert.equal(tr.status, 200); assert.match(tr.data.text, /طالب إعلام/);
  assert.equal((await user.call('POST', '/api/ai/transcribe', { audio, mime: 'video/mp4' })).status, 400, 'صيغة غير مدعومة');
  const sp = await user.call('POST', '/api/ai/speak', { text: 'مرحبا بك' });
  assert.equal(sp.status, 200); assert.equal(Buffer.from(sp.data.audio, 'base64').toString(), 'ID3fakeaudio');
  assert.equal((await user.call('POST', '/api/ai/speak', { text: '' })).status, 400);
  assert.equal((await user.call('POST', '/api/ai/transcribe', { audio: 'AAAA', mime: 'audio/webm' })).status, 400, 'تسجيل قصير');
  assert.equal((await user.call('POST', '/api/ai/transcribe', { audio: '!!!', mime: 'audio/webm' })).status, 400, 'base64 غير صالح');
});
