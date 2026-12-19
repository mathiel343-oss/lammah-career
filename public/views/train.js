import { esc, icon, pageHead, avatar } from '../ui.js';
import { SCENARIOS, INTERVIEW_CATS, SCENARIO_BY_ID, STYLE_LABELS, WAIT_LABELS } from '../shared/interview-data.js';
import { PROFESSION_BY_ID } from '../shared/careers.js';

const botFace = (cls = '') => `<span class="bot ${cls}" aria-hidden="true"><svg viewBox="0 0 40 40" width="100%" height="100%"><rect x="5" y="9" width="30" height="24" rx="12" fill="#4f2142"/><circle cx="15" cy="21" r="3" fill="#f3e6f0"/><circle cx="25" cy="21" r="3" fill="#f3e6f0"/><path d="M20 9V4" stroke="#4f2142" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="4" r="2" fill="#d4a94c"/></svg></span>`;
const profName = (ws) => PROFESSION_BY_ID[ws.target]?.name || 'المهنة الإعلامية';
const fmt = (t) => new Date(t).toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' });

export function trainView(s) {
  const ai = s.boot.provider.ready, cat = s.ui.trainCat || 'all', p = profName(s.ws);
  const list = SCENARIOS.filter((x) => cat === 'all' || x.cat === cat);
  const catName = Object.fromEntries(INTERVIEW_CATS);
  return `${ai ? '' : `<div class="notice">${icon('spark')}<span>التدريب غير متاح حاليًا: يلزم تفعيل خدمة الذكاء الاصطناعي لبدء المقابلات والحصول على ملاحظات مخصصة (يُضاف المفتاح في ملف .env على الخادم).</span></div>`}
  <div class="page-center"><div class="eyebrow">أداة مساندة للجاهزية المهنية</div><h1>أي موقف تريد أن تتدرب عليه؟</h1>
  <p class="lead">مقابلات توظيف تدريبية لمهنة «${esc(p)}». كل موقف يمنحك فرصة لتطبيق مهارة محددة، ويمكنك تكراره ومقارنة محاولاتك.</p>
  ${s.ws.target ? '' : '<p class="muted">لم تختر مهنة مستهدفة بعد، فستكون الأسئلة عامة عن المجال الإعلامي. <button class="text-button" data-nav="matches">اختر مهنتك</button></p>'}
  <div class="filter-chips" role="tablist">${INTERVIEW_CATS.map(([k, t]) => `<button class="fchip ${cat === k ? 'active' : ''}" data-action="train-cat" data-cat="${k}">${t}</button>`).join('')}</div></div>
  <div class="scenario-grid">${list.map((x) => `<article class="card scenario"><div class="sc-top"><span class="sc-icon">${icon(x.icon === 'bag' ? 'folder' : x.icon === 'screen' ? 'chart' : x.icon === 'persuade' ? 'users' : x.icon === 'bubble' ? 'chat' : x.icon === 'bulb' ? 'spark' : x.icon === 'brief' ? 'id' : x.icon)}</span><span class="tag">${catName[x.cat]}</span></div>
    <h3>${esc(x.title)}</h3><p>${esc(x.desc.replaceAll('{p}', p))}</p>
    <div class="sc-foot"><small class="muted">${icon('gap')} ${x.time}</small><button class="button ${ai ? 'primary' : 'disabled-btn'} small" data-action="train-start" data-id="${x.id}" ${ai && !s.busy ? '' : 'disabled'}>${ai ? 'ابدأ التدريب' : 'بانتظار تفعيل الخدمة'}</button></div></article>`).join('')}</div>
  <p class="foot-note inline">${icon('check')} التقييم للتدريب والتحسين، وليس اختبارًا نفسيًا أو ضمانًا للقبول الوظيفي.</p>`;
}

export function chatView(s) {
  const iv = s.ws.interview, ses = iv.sessions.find((x) => x.id === s.ui.sessionId);
  const sc = SCENARIO_BY_ID[ses?.scenarioId || s.ui.scenarioId] || SCENARIO_BY_ID.intro;
  const ai = s.boot.provider.ready, msgs = ses?.messages || [], mine = msgs.filter((m) => m.role === 'user').length;
  const ended = ses?.evaluation, mode = s.ui.mode || 'chat', rec = s.ui.rec || 'idle';
  const quick = [['ابدأ أنت', 'ابدأ أنت بسؤالك الأول.'], ['خلنا نتعمق', 'خلنا نتعمق أكثر في هذه النقطة.'], ['عطني مدخل', 'عطني مدخلًا يساعدني على الإجابة.'], ['غيّر الموضوع', 'غيّر الموضوع إلى سؤال آخر مختلف.']];
  const opt = (name, val, map) => `<select name="${name}">${Object.entries(map).map(([k, t]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return `${ai ? '' : `<div class="notice">${icon('spark')}<span>التدريب غير متاح حاليًا: يلزم تفعيل خدمة الذكاء الاصطناعي.</span></div>`}
  <div class="page-heading"><div><div class="eyebrow">${mine ? 'محاولة جارية' : 'محاولة مبتدئ'}</div><h1>${esc(sc.title.split('·')[0].trim())}</h1><p>${esc(sc.desc.replaceAll('{p}', profName(s.ws)))}</p></div>
    <button class="button primary" data-action="train-new">${icon('plus')} محاولة جديدة</button></div>
  <div class="train-layout">
    <section class="card chat-card">
      <header class="chat-head">${botFace('lg')}<div><b>لمّاح AI</b> <i class="dot ${ai ? 'on' : ''}"></i><small>المحاور · مقابلة تدريبية بالذكاء الاصطناعي · أسلوب سعودي</small></div><span class="tag">${mine} مشاركة</span></header>
      <div class="mode-tabs">${[['chat', 'chat', 'شات', ''], ['voice', 'mic', 'تسجيل صوتي', ''], ['live', 'users', 'لقاء مباشر', '']].map(([m, ic, tt, note]) => `<button class="${mode === m ? 'active' : ''}" data-action="train-mode" data-mode="${m}" ${ai ? '' : 'disabled'}>${icon(ic)} ${tt}${note ? ` <em>${note}</em>` : ''}</button>`).join('')}</div>
      <div class="people ${mode !== 'chat' ? 'call' : ''}"><div class="person me ${rec === 'recording' ? 'rec' : ''}"><div class="talk" id="me-talk">${avatar(s.ws, s.user, 'sm')}</div><div><small>المتقدم · أنت</small><b>${esc(s.user.name)}</b><small>${rec === 'recording' ? 'يسمعك الآن…' : rec === 'transcribing' ? 'يفرّغ كلامك…' : 'مساحة تدريبك'}</small></div></div><div class="person ai ${s.ui.speaking ? 'speak' : s.busy || rec === 'transcribing' ? 'think' : ''}"><div class="talk">${botFace('sm')}</div><div><small>المحاور · الذكاء الاصطناعي</small><b>لمّاح AI</b><small>${s.ui.speaking ? 'يتكلم الآن…' : s.busy ? 'يفكر…' : ai ? 'جاهز للحوار' : 'بانتظار تفعيل الخدمة'}</small></div></div></div>
      <div class="quick-row">${quick.map(([t, q]) => `<button class="fchip" data-action="train-quick" data-q="${esc(q)}" ${ai && ses && !ended && !s.busy ? '' : 'disabled'}>${t}</button>`).join('')}</div>
      <div class="messages" id="messages">${msgs.length ? msgs.map((m) => `<div class="msg ${m.role === 'user' ? 'user' : 'assistant'}"><small class="who">${m.role === 'user' ? esc(s.user.name) : 'لمّاح AI · المحاور'}</small><div class="bubble">${esc(m.text).replace(/\n/g, '<br>')}</div></div>`).join('') : `<div class="empty-chat">${!ai ? 'بانتظار تفعيل خدمة الذكاء الاصطناعي.' : s.busy ? 'المحاور يجهّز سؤاله…' : s.ui.trainError ? `<p class="err">تعذر بدء المحادثة: ${esc(s.ui.trainError)}</p><button class="button primary" data-action="train-retry">أعد المحاولة</button>` : `<p>لم تبدأ جلسة بعد.</p><button class="button primary" data-action="train-retry">ابدأ هذا الموقف</button> <button class="button secondary" data-nav="train">اختر موقفًا آخر</button>`}</div>`}${s.busy && s.ui.pending ? `<div class="msg user"><small class="who">${esc(s.user.name)}</small><div class="bubble">${esc(s.ui.pending)}</div></div>` : ''}${s.busy && msgs.length ? '<div class="msg assistant"><div class="bubble typing">…</div></div>' : ''}</div>
      ${ended ? `<div class="eval card"><h3>ملاحظات التدريب</h3><p>${esc(ended.summary)}</p><div class="grid-2"><div><b>نقاط القوة</b><ul>${ended.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div><b>للتحسين</b><ul>${ended.improve.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></div>` : `${mode === 'chat' ? `<form id="train-form" class="composer"><textarea name="text" rows="3" maxlength="1500" placeholder="وش في بالك؟ اسأل أو شاركنا فكرة…" ${ai && ses ? '' : 'disabled'} required></textarea><div class="composer-foot"><button class="button primary" ${ai && ses && !s.busy ? '' : 'disabled'}>إرسال</button><small class="muted"><b>حوار طبيعي باللهجة السعودية</b><br>تقدر تغيّر طريقة التدريب من الخيارات فوق.</small></div></form>` : `<div class="voice-panel ${rec !== 'idle' || s.ui.speaking ? 'on' : ''}">${mode === 'live'
        ? `<button class="button ${s.ui.live ? 'danger' : 'primary'}" data-action="live-toggle" ${(ai && ses && !s.busy) || s.ui.live ? '' : 'disabled'}>${icon(s.ui.live ? 'stop' : 'users')} ${s.ui.live ? 'إنهاء اللقاء' : 'ابدأ اللقاء'}</button>`
        : `<button class="mic ${rec === 'recording' ? 'on' : ''}" data-action="rec-toggle" ${ai && ses && !s.busy && rec !== 'transcribing' ? '' : 'disabled'} aria-label="${rec === 'recording' ? 'أوقف التسجيل وأرسل' : 'ابدأ التسجيل'}">${icon(rec === 'recording' ? 'stop' : 'mic')}</button>`}<div class="voice-state" aria-live="polite"><b>${rec === 'recording' ? (mode === 'live' ? 'أسمعك… أتوقف تلقائيًا حين تسكت' : 'أسمعك… اضغط زر الإيقاف للإرسال') : rec === 'transcribing' ? 'أفرّغ كلامك…' : s.busy ? 'المحاور يفكر…' : s.ui.speaking ? 'المحاور يتكلم…' : mode === 'live' ? 'اضغط «ابدأ اللقاء» وسيبدأ المحاور بالكلام' : 'اضغط الميكروفون وابدأ الكلام'}</b><small id="rec-time" class="muted">00:00</small></div>
        <small class="muted">${mode === 'live' ? 'يبدأ اللقاء بصوت المحاور، ثم يسمعك تلقائيًا حتى تسكت، ويرد بصوته، وهكذا بلا ضغط أزرار. أنهِ اللقاء متى شئت. يظهر الحوار نصًا أيضًا.' : 'يُرسل التسجيل للتفريغ ثم يُحذف ولا يُحفظ؛ يبقى النص فقط في الحوار. قد يخطئ التفريغ في بعض الكلمات.'}</small></div>`}`}
    </section>
    <aside class="train-side">
      <form id="train-prefs" class="card"><div class="side-head"><h3>جو السالفة</h3><span class="tag gold">تخصيص اللقاء</span></div>
        <label>أسلوب الحوار${opt('style', iv.style, STYLE_LABELS)}</label><label>وقت الانتظار في اللقاء${opt('wait', iv.wait, WAIT_LABELS)}</label>
        <label class="check"><input type="checkbox" name="hint" ${iv.hint ? 'checked' : ''}> اقتراح مدخل عند صمت طويل</label>
        <button class="button primary full">حفظ جو الحوار</button><small class="muted">مداخلة واحدة، ثم ينتظر كلامك. الكتم يوقف المبادرة.</small>
        <button type="button" class="text-button" data-action="train-clear">مسح ذاكرة الحوار</button></form>
      <section class="card"><small class="muted">مهارة تمارسها بطريقتك</small><h3>${esc(sc.title.split('·')[0].trim())}</h3><p class="muted">${esc(sc.desc.replaceAll('{p}', profName(s.ws)))}</p>
        <b>تلميح يساعدك</b><p class="muted">ابدأ بجملة تعرّف بك، ثم مثال واحد من أعمالك، ثم اربطه بالمهنة.</p><b>متى أراجع تقدمي؟</b><p class="muted">بعد ثلاث مشاركات على الأقل. أنه اللقاء أولًا لحفظ الحوار.</p>
        <button class="button secondary full" data-action="train-end" ${mine >= 3 && ai && ses && !ended && !s.busy ? '' : 'disabled'}>${icon('chart')} قيّم محاولتي</button></section>
      <section class="card dashed">${icon('check')} <b>مساحة للممارسة</b><p class="muted">تدرب على راحتك. التقييم يأتي بطلبك، وليس وسط الحوار. تفريغ اللقاء قد يخطئ في الكلمات؛ التقييم مبني على النص المحفوظ.</p></section>
    </aside></div>`;
}

export function skillsView(s) {
  const sess = s.ws.interview.sessions, ended = sess.filter((x) => x.evaluation);
  const by = Object.fromEntries(SCENARIOS.map((x) => [x.id, sess.filter((y) => y.scenarioId === x.id)]));
  const last = ended.at(-1);
  return `${pageHead('التدريب', 'مهارات المقابلة', 'ما مارسته حتى الآن، وأحدث ملاحظات التدريب. التقييمات نصية وتدريبية، بلا درجات ولا ضمان للقبول.')}
  ${last ? `<section class="card"><h2>آخر ملاحظات التدريب</h2><small class="muted">${esc(SCENARIO_BY_ID[last.scenarioId]?.title || '')} · ${fmt(last.at)}</small><p>${esc(last.evaluation.summary)}</p><div class="grid-2"><div><b>نقاط القوة</b><ul>${last.evaluation.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div><b>للتحسين</b><ul>${last.evaluation.improve.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></section>` : `<div class="empty">${icon('chart')}<h3>لا ملاحظات بعد</h3><p>أنه محاولة تدريبية وارجع إلى «قيّم محاولتي» لتظهر ملاحظاتك هنا.</p><button class="button primary" data-nav="train">ابدأ التدريب</button></div>`}
  <div class="section-heading"><h2>المواقف التي مارستها</h2></div>
  <div class="skill-grid">${SCENARIOS.map((x) => `<div class="card"><b>${esc(x.title.split('·')[0].trim())}</b><small class="muted">${by[x.id].length ? by[x.id].length + ' محاولة' : 'لم تجرّب بعد'}</small><div class="bar"><span style="width:${Math.min(100, by[x.id].length * 34)}%"></span></div></div>`).join('')}</div>`;
}

export function sessionsView(s) {
  const sess = [...s.ws.interview.sessions].reverse();
  return `${pageHead('التدريب', 'سجل الجلسات', 'جلساتك التدريبية محفوظة لك وحدك، ويمكنك فتح أي جلسة أو حذفها.')}
  ${sess.length ? `<div class="session-list">${sess.map((x) => `<article class="card session"><div><b>${esc(SCENARIO_BY_ID[x.scenarioId]?.title || 'جلسة تدريب')}</b><small class="muted">${fmt(x.at)} · ${x.messages.filter((m) => m.role === 'user').length} مشاركة · ${x.evaluation ? 'مقيَّمة' : 'بلا تقييم'}</small></div><div class="actions"><button class="button secondary small" data-action="train-open" data-id="${x.id}">فتح</button><button class="button danger small" data-action="train-del" data-id="${x.id}" aria-label="حذف الجلسة">${icon('trash')}</button></div></article>`).join('')}</div>`
  : `<div class="empty">${icon('chart')}<h3>لا جلسات بعد</h3><p>ستظهر هنا جلساتك بعد بدء أول تدريب.</p><button class="button primary" data-nav="train">ابدأ التدريب</button></div>`}`;
}
