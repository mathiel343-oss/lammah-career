// حساب محلي داخل المتصفح (وضع BROWSER_LOGIN=1): البيانات تبقى على جهازك.
const KEY = 'lammah.accounts.v2', SESSION = 'lammah.current.v2';
function accounts() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { throw Error('تعذر قراءة الحسابات المحفوظة في المتصفح.'); }
}
function write(rows) {
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { throw Error('تعذر الحفظ في المتصفح. تأكد من السماح بالتخزين ووجود مساحة كافية.'); }
}
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function hash(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 210000, hash: 'SHA-256' }, key, 256)));
}
export const currentAccount = () => accounts().find((a) => a.id === sessionStorage.getItem(SESSION)) || null;
export const signOut = () => sessionStorage.removeItem(SESSION);

export async function authenticate(data, register) {
  const email = String(data.email || '').trim().toLowerCase(), password = String(data.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('أدخل بريدًا إلكترونيًا صالحًا.');
  if (password.length < 6 || password.length > 128) throw Error('كلمة المرور من 6 إلى 128 حرفًا.');
  const rows = accounts();
  let account = rows.find((a) => a.email === email);
  if (register) {
    if (account?.passwordHash) throw Error('هذا البريد مسجل في هذا المتصفح. سجّل الدخول.');
    const name = String(data.name || '').trim();
    if (name.length < 2 || name.length > 70) throw Error('أدخل اسمك من حرفين إلى 70 حرفًا.');
    const salt = random();
    account = { id: crypto.randomUUID(), name, email, salt, passwordHash: await hash(password, salt), accessKey: random(), workspace: null };
    rows.push(account); write(rows);
  } else if (!account?.passwordHash || (await hash(password, account.salt)) !== account.passwordHash) {
    throw Error('البريد أو كلمة المرور غير صحيحة، أو الحساب غير مسجل في هذا المتصفح.');
  }
  sessionStorage.setItem(SESSION, account.id);
  return account;
}
export function saveWorkspace(workspace) {
  const a = currentAccount(); if (!a) return;
  const rows = accounts(); rows.find((x) => x.id === a.id).workspace = workspace; write(rows);
}
export function saveName(name) {
  const rows = accounts(), a = rows.find((x) => x.id === currentAccount()?.id);
  if (!a) throw Error('سجّل الدخول أولًا.');
  a.name = String(name || '').trim();
  if (a.name.length < 2 || a.name.length > 70) throw Error('تحقق من الاسم.');
  write(rows); return a;
}
export async function changePassword(data) {
  const rows = accounts(), a = rows.find((x) => x.id === currentAccount()?.id);
  if (!a || (await hash(data.current, a.salt)) !== a.passwordHash) throw Error('كلمة المرور الحالية غير صحيحة.');
  if (data.password.length < 6 || data.password.length > 128) throw Error('كلمة المرور من 6 إلى 128 حرفًا.');
  a.salt = random(); a.passwordHash = await hash(data.password, a.salt); write(rows);
}
export async function checkPassword(password) {
  const a = currentAccount();
  if (!a || (await hash(String(password || ''), a.salt)) !== a.passwordHash) throw Error('كلمة المرور غير صحيحة.');
}
export function removeAccount() {
  const a = currentAccount(); if (!a) return;
  write(accounts().filter((x) => x.id !== a.id)); signOut();
}
export const accountUser = (a) => (a ? { id: a.id, name: a.name, email: a.email, role: 'student', browserLogin: true } : null);
