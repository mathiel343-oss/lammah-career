import { esc, icon, pageHead, empty, bar, chip } from '../ui.js';
import {
  TAGS, LEVELS, STAGES, MAJORS, CLUSTERS, PROFESSIONS, PROFESSION_BY_ID, QUAL_LEVELS, hasProfileSignal, matchProfessions,
} from '../shared/careers.js';

const clusterTitle = (id) => CLUSTERS.find((c) => c.id === id)?.title || '';
const tagBox = (name, list, sel) => `<div class="tag-grid">${list.map((t) => `<label class="tag-pick"><input type="checkbox" name="${name}" value="${t.id}" ${sel.includes(t.id) ? 'checked' : ''}><span>${esc(t.title)}</span></label>`).join('')}</div>`;

// الخطوة 1: اكتشاف المستخدم
export function discover(s) {
  const p = s.ws.profile;
  const sl = p.skillLevels || {}, major = MAJORS.find((m) => m.id === p.major);
  return `${pageHead('الخطوة 1 من 6', 'اكتشف ملفك المهني', 'تخصصك واهتماماتك ومهاراتك تصنع نقطة البداية. لا توجد إجابات خاطئة: يمكنك تحديث ملفك مع تطورك.')}
  <form id="profile-form" class="card form-card discover-card">
    <div class="form-row">
      <label>مرحلتك الحالية<select name="stage">${STAGES.map((x) => `<option value="${x.id}" ${p.stage === x.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>
      <label>تخصصك الأكاديمي<select name="major"><option value="">اختر تخصصك…</option>${MAJORS.map((m) => `<option value="${m.id}" ${p.major === m.id ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}<option value="other" ${p.major === 'other' ? 'selected' : ''}>تخصص آخر</option></select></label></div>
    <div class="tiles3"><div><small>نقطة انطلاقك</small><b>${major ? esc(major.title) : p.major === 'other' ? 'تخصص آخر' : '—'}</b></div><div><small>اهتماماتك المختارة</small><b>${p.interests.length ? p.interests.length + ' اهتمامات' : '—'}</b></div><div><small>مهاراتك المقيّمة</small><b>${Object.values(sl).filter((v) => v > 0).length} من ${TAGS.length}</b></div></div>
    <fieldset class="field"><legend>ما الذي تحب فعله؟ <small>اختر ما يناسبك</small></legend>${tagBox('interests', TAGS, p.interests)}</fieldset>
    <fieldset class="field clarity-field"><legend>ما مدى وضوح مسارك المهني الآن؟ <small>1 غير واضح · 5 واضح تمامًا</small></legend>
      <div class="scale round">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="clarityBefore" value="${n}" ${p.clarityBefore === n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <small class="muted">سنقارن هذا الرقم بتقييمك لاحقًا لنعرف أثر لمّاح على وضوح قراراتك.</small></fieldset>
    <fieldset class="field"><legend>مهاراتك الحالية <small>قيّم نفسك بصدق؛ يمكنك ترك ما لا تعرفه</small></legend>
      <div class="skill-cards">${TAGS.map((tg) => `<div class="card skill-card"><b>${esc(tg.title)}</b><select name="skill-${tg.id}" aria-label="${esc(tg.title)}">${LEVELS.map((l) => `<option value="${l.v}" ${(sl[tg.id] ?? (p.strengths.includes(tg.id) ? 1 : 0)) === l.v ? 'selected' : ''}>${esc(l.title)}</option>`).join('')}</select></div>`).join('')}</div></fieldset>
    <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>احفظ أرني المهن المناسبة</button></div>
  </form>`;
}

// الخطوة 2: مطابقة المسارات
export function matches(s) {
  const ws = s.ws;
  if (!hasProfileSignal(ws.profile)) {
    return pageHead('الخطوة 2 من 6', 'المهن الأنسب لملفك', 'نقترح لك المهن الإعلامية الأنسب لملفك.') +
      `<div class="card">${empty('user', 'ابدأ بتعريفنا بك', 'أكمل ملفك (التخصص والاهتمامات) لنرشّح لك المهن.', '<button class="button primary" data-nav="discover">أكمل ملفي</button>')}</div>`;
  }
  const top = matchProfessions(ws.profile).slice(0, 6);
  const ex = s.ui.explain || {};
  const ai = s.boot.provider.ready;
  return `${pageHead('الخطوة 2 من 6', 'المهن الأنسب لملفك', 'أفضل خمس مهن من «دليل المهن الإعلامية» لملفك. الدرجة مؤشر استرشادي مبني على تخصصك واهتماماتك، وليست حكمًا نهائيًا.',
    `<button class="button secondary" data-action="how-match">كيف حُسب التوافق؟</button> <button class="button secondary" data-action="explain" ${s.busy || !ai ? 'disabled' : ''} title="${ai ? '' : 'يتطلب تفعيل المساعد الذكي'}">${icon('spark')} اشرح لي التوصيات</button>`)}
  <div class="notice">${icon('spark')}<span>ربط التخصصات بالمهن في هذه النسخة <b>مسودة أولية</b> قيد المراجعة مع خريطة التخصصات المعتمدة؛ استخدمها للاستكشاف لا للحسم.</span></div>
  <div class="card why-box"><h3>لماذا هذه المهن؟</h3><p class="muted">التوافق مؤشر استرشادي يجمع التخصص والاهتمامات والخبرات، ولا يعني احتمال التوظيف.</p><p class="gold">ابدأ بالأدوار المرتبطة بتخصصك. المهن الأبعد أدنى مسارات مستقبلية تتطلب خبرة مهنية.</p></div>
  <div class="match-list">${top.map((m, i) => {
    const p = PROFESSION_BY_ID[m.id], e = ex[m.id], isT = ws.target === p.id;
    return `<article class="card match-card ${isT ? 'selected' : ''}">
      <div class="mc-head"><div><h3>${esc(p.name)}</h3><small class="muted">رمز المهنة ${esc(p.code)} · ${esc(QUAL_LEVELS[p.level])} · ${esc(clusterTitle(p.cluster))}</small></div><div class="mc-score"><b>${m.score}%</b><small>توافق</small></div></div>
      <p class="clip">${esc(p.summary)}</p>
      ${m.reasons.length ? `<ul class="reasons">${m.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${e ? `<div class="ai-note">${icon('spark')}<div><p>${esc(e.why)}</p><small><b>خطوة أولى:</b> ${esc(e.first_step)}</small></div></div>` : ''}
      <div class="chips">${(p.technical || []).slice(0, 4).map((x) => chip(x, 'ghost')).join('')}</div>
      <div class="actions"><button class="button secondary small" data-action="open-prof" data-id="${p.id}">التفاصيل</button>${isT ? `<button class="button primary small" data-nav="gap">حلل مهاراتك</button><span class="chip green">مسارك المستهدف</span>` : `<button class="button primary small grow" data-action="set-target" data-id="${p.id}">اعتمد هذا المسار</button>`}</div></article>`;
  }).join('')}</div>
  <div class="section-heading"><h2>تصفح كل المهن (58)</h2></div>
  <div class="card browse">
    <div class="form-row">
      <label>المجموعة<select id="prof-cluster"><option value="all">كل المجموعات</option>${CLUSTERS.map((c) => `<option value="${c.id}" ${s.ui.cluster === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select></label>
      <label>بحث<input id="prof-q" type="search" value="${esc(s.ui.q || '')}" placeholder="اكتب اسم مهنة أو جدارة…"></label>
    </div>
    <div id="prof-list">${professionRows(s)}</div>
  </div>`;
}

export function howMatchDialog() {
  return `<div class="dialog-heading"><div><div class="eyebrow">المطابقة</div><h2>كيف حُسب التوافق؟</h2></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="إغلاق">${icon('close')}</button></div>
  <p>الدرجة من 100 مؤشر استرشادي يجمع ثلاثة عناصر:</p>
  <ul class="plain-list"><li><b>التخصص (حتى 50):</b> 50 إن كانت المهنة مرتبطة مباشرة بتخصصك، و30 إن كانت مرتبطة جزئيًا.</li><li><b>الاهتمامات (حتى 30):</b> 10 نقاط لكل وسم يجمع اهتمامك والمهنة.</li><li><b>الخبرات السابقة (حتى 20):</b> 7 نقاط لكل خبرة سابقة تتصل بالمهنة.</li></ul>
  <p class="muted">لا يعبّر عن احتمال التوظيف. وربط التخصصات بالمهن في هذه النسخة <b>مسودة أولية</b> قيد المراجعة؛ استخدمه للاستكشاف لا للحسم.</p>
  <div class="actions"><button class="button primary" data-action="close-dialog">فهمت</button></div>`;
}

export function professionRows(s) {
  const q = (s.ui.q || '').trim(), c = s.ui.cluster || 'all';
  const list = PROFESSIONS.filter((p) => (c === 'all' || p.cluster === c) && (!q || p.name.includes(q) || p.technical.some((t) => t.includes(q)) || p.summary.includes(q)));
  if (!list.length) return '<p class="muted center">لا توجد نتائج مطابقة.</p>';
  return `<div class="prof-grid">${list.map((p) => `<button class="prof-row" data-action="open-prof" data-id="${p.id}"><b>${esc(p.name)}</b><small>${esc(clusterTitle(p.cluster))} · ${QUAL_LEVELS[p.level]}</small></button>`).join('')}</div><small class="muted">${list.length} مهنة</small>`;
}

export function professionDialog(p, s) {
  const isT = s.ws.target === p.id, fav = s.ws.shortlist.includes(p.id);
  return `<div class="dialog-heading"><div><div class="eyebrow">${esc(clusterTitle(p.cluster))}</div><h2>${esc(p.name)}</h2></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="إغلاق">${icon('close')}</button></div>
  <p>${esc(p.summary)}</p>
  <div class="chips">${chip('المؤهل: ' + QUAL_LEVELS[p.level])}${chip(p.field)}${chip('رمز ' + p.code, 'ghost')}</div>
  <h3>أهم المهام</h3><ul class="plain-list">${p.tasks.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  <h3>الجدارات الفنية</h3>${p.technical.length ? `<div class="chips">${p.technical.map((t) => chip(t)).join('')}</div>` : '<p class="muted">لم يحدد الدليل جدارات فنية لهذه المهنة.</p>'}
  <h3>الجدارات السلوكية</h3><div class="chips">${p.behavioral.map((t) => chip(t, 'soft')).join('')}</div>
  <small class="muted">المصدر: دليل المهن الإعلامية — الهيئة العامة لتنظيم الإعلام (رقم المهنة ${p.no}). الملخص والمهام مختصران من الدليل.</small>
  <div class="actions"><button class="button primary" data-action="set-target" data-id="${p.id}" ${isT ? 'disabled' : ''}>${isT ? 'هي هدفك الحالي' : 'اجعلها هدفي'}</button><button class="button secondary" data-action="toggle-fav" data-id="${p.id}">${icon('star')} ${fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}</button></div>`;
}
