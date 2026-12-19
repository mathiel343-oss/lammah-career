// تسجيل الصوت من المتصفح وتحويله إلى base64 للإرسال إلى الخادم. لا مفاتيح هنا ولا حفظ للصوت.
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
export const voiceSupported = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export const speechSupported = () => 'speechSynthesis' in window;

let cur = null;
export const isRecording = () => !!cur;
export function stopRecording() { cur?.stop(); }

const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });

// autoStop: يوقف التسجيل بعد صمت (للقاء المباشر). يعيد { stop, done } و done يحلّ بـ { b64, mime, heard, ms }.
export async function startRecording({ autoStop = false, silenceMs = 1800, idleMs = 20000, maxMs = 90000, onTick } = {}) {
  if (cur) throw Error('التسجيل يعمل بالفعل.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { throw Error('لم أستطع الوصول إلى الميكروفون. اسمح للموقع باستخدامه من شريط العنوان ثم أعد المحاولة.'); }
  const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = []; rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const t0 = Date.now(); let heard = false, lastVoice = t0, ctx = null, timer = null, floor = null, thr = 0.012, peak = 0;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    timer = setInterval(() => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (const v of buf) { const d = (v - 128) / 128; sum += d * d; }
      const now = Date.now(), rms = Math.sqrt(sum / buf.length);
      // عتبة تتكيف مع ضجيج الغرفة وحساسية الميكروفون: أول نصف ثانية تحدد مستوى الخلفية
      if (now - t0 < 500) floor = Math.max(floor ?? 0, rms); else if (floor !== null) { thr = Math.min(0.02, Math.max(0.005, floor * 2.5)); floor = null; }
      peak = Math.max(peak, rms);
      const loud = rms > thr || (peak > 0.008 && rms > peak * 0.3); // يلتقط الميكروفون الهادئ أيضًا
      if (loud) { heard = true; lastVoice = now; }
      onTick?.(Math.floor((now - t0) / 1000), Math.min(1, rms * 8));
      if (now - t0 > maxMs) cur?.stop();
      else if (autoStop && ((heard && now - lastVoice > silenceMs) || (!heard && now - t0 > idleMs))) cur?.stop();
    }, 200);
  } catch { /* بدون كشف الصمت: يبقى الإيقاف يدويًا */ }
  const done = new Promise((resolve) => {
    rec.onstop = async () => {
      clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}); cur = null;
      const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
      resolve({ b64: await toBase64(blob), mime: (blob.type || 'audio/webm').split(';')[0], heard, ms: Date.now() - t0 });
    };
  });
  cur = { stop: () => { if (rec.state !== 'inactive') rec.stop(); } };
  rec.start(250);
  return { stop: cur.stop, done };
}

// قراءة رد المحاور: صوت الخادم أولًا (ثابت على كل الأجهزة)، وإن تعذر فصوت المتصفح.
let audioEl = null;
function playBase64(b64, mime) {
  return new Promise((ok, no) => {
    const a = audioEl = new Audio(`data:${mime};base64,${b64}`);
    a.onended = () => { audioEl = null; ok(true); }; a.onerror = () => { audioEl = null; no(Error('audio')); };
    a.play().catch((e) => { audioEl = null; no(e); });
  });
}
function browserSpeak(text) {
  return new Promise((ok) => {
    if (!speechSupported()) return ok(false);
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices().find((x) => /^ar/i.test(x.lang));
    if (v) u.voice = v; u.lang = v?.lang || 'ar-SA';
    const guard = setTimeout(() => ok(false), 60000);
    u.onend = u.onerror = () => { clearTimeout(guard); ok(true); };
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}
export async function speak(text, fetchAudio) {
  try { const r = await fetchAudio(text); return await playBase64(r.audio, r.mime); } catch { return browserSpeak(text); }
}
export const stopSpeaking = () => { if (audioEl) { audioEl.pause(); audioEl = null; } if (speechSupported()) speechSynthesis.cancel(); };
