import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, existsSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, createHash, createCipheriv, createDecipheriv, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { normalizeWorkspace, emptyWorkspace } from '../public/shared/careers.js';

const scrypt = promisify(scryptCb);

export function loadEnv() {
  if (process.env.SKIP_ENV_FILE === '1' || !existsSync('.env')) return;
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (!m) continue;
    const v = m[2].trim().replace(/^['"]|['"]$/g, '');
    // مفتاح OpenAI: ما في .env هو المرجع دائمًا (حتى لو فارغ)، فلا يتسلل مفتاح قديم من متغيرات النظام
    if (m[1] === 'OPENAI_API_KEY' || !process.env[m[1]]) process.env[m[1]] = v;
  }
}
loadEnv();

export const dataDir = resolve(process.env.DATA_DIR || './data');
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const secretPath = resolve(dataDir, 'secret');
if (process.env.NODE_ENV === 'production' && (!process.env.APP_SECRET || process.env.APP_SECRET.length < 32)) {
  throw Error('Set a random APP_SECRET of 32+ characters before production startup.');
}
if (!process.env.APP_SECRET && !existsSync(secretPath)) writeFileSync(secretPath, randomBytes(32).toString('hex'), { mode: 0o600 });
const key = createHash('sha256').update(process.env.APP_SECRET || readFileSync(secretPath, 'utf8')).digest();

// BROWSER_LOGIN=1 (الافتراضي): الحساب والمساحة محفوظان في المتصفح وقاعدة الخادم مؤقتة.
// BROWSER_LOGIN=0: حسابات حقيقية على الخادم وقاعدة SQLite دائمة.
export const db = new DatabaseSync(process.env.BROWSER_LOGIN === '0' ? resolve(dataDir, 'lammah.sqlite') : ':memory:');
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'student',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,csrf TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS workspace(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,data TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usage(user_id TEXT NOT NULL,day TEXT NOT NULL,calls INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,day));
PRAGMA user_version=10;`);

export function seal(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}
export function unseal(value) {
  const b = Buffer.from(value, 'base64');
  const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
export const setting = (name, fallback = '') => db.prepare('SELECT value FROM settings WHERE key=?').get(name)?.value ?? fallback;
export const putSetting = (name, value) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(name, value);
// المفتاح من ملف .env فقط (OPENAI_API_KEY)؛ لا يُدخل ولا يُخزَّن من الواجهة
export const apiKey = () => process.env.OPENAI_API_KEY || '';

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + Buffer.from(await scrypt(password, salt, 64)).toString('hex');
}
export async function verifyPassword(password, hash) {
  const [salt, hex] = hash.split(':');
  const derived = Buffer.from(await scrypt(password, salt, 64));
  const original = Buffer.from(hex, 'hex');
  return derived.length === original.length && timingSafeEqual(derived, original);
}
export function deleteUser(userId) {
  db.prepare('DELETE FROM usage WHERE user_id=?').run(userId);
  db.prepare('DELETE FROM users WHERE id=?').run(userId); // يحذف الجلسات والمساحة بالتتالي (ON DELETE CASCADE)
}
export const userSafe = (u) => (u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null);

// مساحة المستخدم: وثيقة JSON واحدة تُنقّى دائمًا عند القراءة والكتابة
export function getWorkspace(userId) {
  const row = db.prepare('SELECT data FROM workspace WHERE user_id=?').get(userId);
  if (!row) return emptyWorkspace();
  try { return normalizeWorkspace(JSON.parse(row.data)); } catch { return emptyWorkspace(); }
}
export function putWorkspace(userId, raw) {
  const ws = normalizeWorkspace(raw);
  db.prepare('INSERT INTO workspace(user_id,data,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data,updated_at=CURRENT_TIMESTAMP').run(userId, JSON.stringify(ws));
  return ws;
}
// كل حساب طالب يُحسب (حتى لو لم يبدأ بعد) كي تكون مقامات النسب صادقة؛ المسؤولون مستثنون.
export function allWorkspaces() {
  return db.prepare("SELECT w.data AS data FROM users u LEFT JOIN workspace w ON w.user_id=u.id WHERE u.role='student'").all().map((r) => {
    if (!r.data) return emptyWorkspace();
    try { return normalizeWorkspace(JSON.parse(r.data)); } catch { return emptyWorkspace(); }
  });
}
