import { spawn } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import net from 'node:net';

const portFree = (p) => new Promise((res) => { const t = net.createServer(); t.once('error', () => res(false)); t.once('listening', () => t.close(() => res(true))); t.listen(p, '127.0.0.1'); });

// نستخدم مجلد المشروع دائمًا حتى لو شُغّل الملف بنقرتين من مكان آخر.
const projectDir = dirname(fileURLToPath(import.meta.url));
process.chdir(projectDir);
// أول تشغيل: ننشئ .env من القالب إن لم يوجد (المفتاح يُضاف فيه يدويًا)
if (!existsSync('.env') && existsSync('.env.example')) copyFileSync('.env.example', '.env');
const VERSION = '2.2.3';
let serverChild, stopping = false;
process.env.BROWSER_LOGIN = process.env.BROWSER_LOGIN || '1';
process.env.HOST = '127.0.0.1';
process.env.TRUST_PROXY = '0';

const message = (text) => console.log('\n' + text);
function runLocal(file) {
  return new Promise((res, rej) => {
    const child = spawn(process.execPath, [file], { cwd: projectDir, stdio: 'inherit', env: process.env });
    child.once('error', rej);
    child.once('exit', (code, signal) => res({ code, signal }));
  });
}
async function ready(base) {
  try {
    const r = await fetch(base + '/health', { redirect: 'error', signal: AbortSignal.timeout(800) });
    if (!r.ok) return false;
    const data = await r.json();
    if (data.ok !== true || data.version !== VERSION || data.edition !== 'windows-simple') return false;
    const page = await fetch(base + '/', { redirect: 'error', signal: AbortSignal.timeout(800) });
    return page.ok && (await page.text()).includes('<title>لمّاح');
  } catch { return false; }
}
function openBrowser(url) {
  if (process.env.LAMMAH_NO_BROWSER === '1') return;
  const args = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(args[0], args[1], { stdio: 'ignore', windowsHide: true });
  child.on('error', () => message('افتح هذا العنوان في المتصفح: ' + url));
  child.unref();
}
function stop() { if (stopping) return; stopping = true; if (serverChild && serverChild.exitCode === null) serverChild.kill('SIGTERM'); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13)) throw Error('ثبّت Node.js 24 أو إصدارًا لا يقل عن 22.13، ثم شغّل الملف مجددًا.');
  for (const file of ['server.mjs', 'scripts/setup.mjs', 'lib/storage.mjs', 'public/index.html']) {
    if (!existsSync(resolve(projectDir, file))) throw Error('ملفات المشروع ناقصة. فك ضغط النسخة الكاملة أولًا ثم شغّل START-WINDOWS.bat من داخل مجلد المشروع.');
  }
  const { db } = await import('./lib/storage.mjs');
  const configured = !!db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get();
  db.close();
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('قيمة PORT في .env غير صالحة.');
  const origin = new URL(process.env.PUBLIC_ORIGIN || 'http://localhost:' + port);
  if (process.env.NODE_ENV === 'production' || origin.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
    || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/' || Number(origin.port || 80) !== port) {
    throw Error('هذا المشغّل مخصص للتشغيل المحلي. اضبط NODE_ENV=development وPUBLIC_ORIGIN=http://localhost:' + port + ' في .env. للاستضافة استخدم: npm run server');
  }
  let address = origin.origin; process.env.PUBLIC_ORIGIN = address;

  if (await ready(address)) { message('تنبيه: لمّاح يعمل بالفعل في نافذة أخرى، وهي لا تقرأ تعديلات .env (مثل مفتاح OpenAI) إلا عند إعادة تشغيلها. إن عدّلت .env الآن فأغلق النافذة القديمة (Ctrl+C أو اضغط X) ثم شغّل START-WINDOWS.bat من جديد. نفتح المتصفح على النسخة العاملة.'); openBrowser(address); return; }

  // المنفذ مشغول بتطبيق آخر (أو نسخة قديمة لا تستجيب): نختار أول منفذ متاح بدل التوقف
  if (!(await portFree(port))) {
    let found = 0;
    for (let p = port + 1; p <= Math.min(port + 20, 65535); p++) if (await portFree(p)) { found = p; break; }
    if (!found) throw Error('كل المنافذ من ' + port + ' إلى ' + (port + 20) + ' مشغولة. أغلق البرامج الأخرى أو غيّر PORT في .env.');
    message('المنفذ ' + port + ' مشغول بتطبيق آخر، فسنستخدم المنفذ ' + found + '.');
    process.env.PORT = String(found); address = 'http://localhost:' + found; process.env.PUBLIC_ORIGIN = address;
  }

  if (process.env.BROWSER_LOGIN === '0' && !configured && !(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)) {
    message('أول تشغيل: أدخل اسم المسؤول وبريده وكلمة مرور من 12 حرفًا على الأقل (تُخفى أثناء الكتابة).');
    const result = await runLocal('scripts/setup.mjs');
    if (result.code !== 0) throw Error('لم يكتمل إعداد المسؤول. شغّل الملف مجددًا وأدخل بيانات صحيحة.');
  }
  message('نشغّل لمّاح… انتظر حتى يفتح المتصفح.');
  serverChild = spawn(process.execPath, ['server.mjs'], { cwd: projectDir, stdio: 'inherit', env: process.env });
  let launchError;
  const exited = new Promise((res) => {
    serverChild.once('error', (e) => { launchError = e; res({ code: 1 }); });
    serverChild.once('exit', (code, signal) => res({ code, signal }));
  });
  const deadline = Date.now() + 30000; let started = false;
  while (!stopping && Date.now() < deadline) {
    const outcome = await Promise.race([exited.then((result) => ({ result })), ready(address).then((isReady) => ({ isReady }))]);
    if (outcome.result) throw Error(launchError ? 'تعذر تشغيل Node.js.' : 'توقف الخادم أثناء التشغيل. راجع الرسالة أعلاه؛ قد يكون المنفذ مستخدمًا بتطبيق آخر.');
    if (outcome.isReady) { started = true; break; }
    await delay(300);
  }
  if (stopping) { await exited; return; }
  if (!started) { stop(); await exited; throw Error('لم يصبح التطبيق جاهزًا خلال 30 ثانية. راجع الرسالة أعلاه.'); }
  message('لمّاح جاهز: ' + address + '\nأبقِ هذه النافذة مفتوحة أثناء الاستخدام. للإيقاف اضغط Ctrl+C.');
  openBrowser(address);
  const result = await exited;
  if (!stopping && result.code !== 0) throw Error('توقف الخادم. راجع الخطأ أعلاه ثم شغّل الملف مرة ثانية.');
}
try { await main(); } catch (error) { message('تعذر التشغيل: ' + error.message); stop(); process.exitCode = 1; }
