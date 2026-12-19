import { esc, icon, pageHead, chip } from '../ui.js';
import { MAJORS, PROFESSION_BY_ID, PROJECTS, gapAnalysis, latestAssessment } from '../shared/careers.js';

// ورقة السيرة الذاتية. تقبل مسودة ملف شخصي لتحديث المعاينة أثناء الكتابة.
export function cvSheet(s, draft) {
  const ws = draft ? { ...s.ws, profile: { ...s.ws.profile, ...draft } } : s.ws, p = ws.profile;
  const major = MAJORS.find((m) => m.id === p.major)?.title || (p.major === 'other' ? 'تخصص آخر' : '');
  const t = PROFESSION_BY_ID[ws.target], g = gapAnalysis(ws);
  const verified = g ? g.items.filter((i) => i.evidenced).map((i) => i.name) : [];
  const selfSkills = g ? g.items.filter((i) => !i.evidenced && i.self >= 2).map((i) => i.name) : [];
  const works = ws.portfolio.filter((i) => i.status === 'done');
  const edu = [major, p.university, p.gradYear].filter(Boolean).join(' · ');
  return `<div class="cv-sheet">
    <header><h2>${esc(s.user.name)}</h2>${p.headline ? `<div class="cv-headline">${esc(p.headline)}</div>` : ''}<div class="cv-contact">${esc(s.user.email)}${p.links.map((l) => ` · <span dir="ltr">${esc(l.label || l.url)}: ${esc(l.url)}</span>`).join('')}</div></header>
    ${p.summary ? `<section><h3>الملخص المهني</h3><p>${esc(p.summary)}</p></section>` : ''}
    ${edu ? `<section><h3>التعليم</h3><p>${esc(edu)}</p></section>` : ''}
    ${t ? `<section><h3>المسار المهني المستهدف</h3><p>${esc(t.name)}</p></section>` : ''}
    ${verified.length || selfSkills.length ? `<section><h3>المهارات</h3>${verified.length ? `<p><b>موثقة بمشاريع منجزة:</b> ${verified.map(esc).join('، ')}</p>` : ''}${selfSkills.length ? `<p><b>بمستوى متوسط فأعلى (تقييم ذاتي):</b> ${selfSkills.map(esc).join('، ')}</p>` : ''}</section>` : ''}
    ${works.length ? `<section><h3>المشاريع والأعمال</h3>${works.map((w) => `<div class="cv-work"><b>${esc(w.title)}</b>${w.description ? `<p>${esc(w.description)}</p>` : ''}${w.link ? `<span dir="ltr">${esc(w.link)}</span>` : ''}</div>`).join('')}</section>` : ''}
    ${p.languages ? `<section><h3>اللغات</h3><p>${esc(p.languages)}</p></section>` : ''}
    ${!p.summary && !works.length && !verified.length ? '<p class="muted center">ستظهر هنا سيرتك تلقائيًا مع إكمال بياناتك وإنجاز مشاريعك.</p>' : ''}
  </div>`;
}

// الخطوة 5: إبراز الهوية المهنية
export function identity(s) {
  const p = s.ws.profile, ai = s.boot.provider.ready;
  const links = [0, 1, 2].map((i) => p.links[i] || { label: '', url: '' });
  return `${pageHead('الخطوة 5 من 6', 'الهوية المهنية', 'اصنع ملخصك المهني وسيرتك الذاتية من إنجازاتك الفعلية. تُبنى السيرة تلقائيًا من ملف أعمالك وتقييمك.',
    `<button class="button primary" data-action="print-cv">${icon('print')} طباعة / حفظ PDF</button>`)}
  <div class="identity-layout">
    <form id="cv-form" class="card form-card" data-live="cv">
      <label>المسمى المهني <small>(مثال: صانع محتوى مرئي مبتدئ)</small><input name="headline" value="${esc(p.headline)}" maxlength="100"></label>
      <label>الملخص المهني <small>(3–4 جمل، حتى 600 حرف)</small><textarea name="summary" rows="5" maxlength="600">${esc(p.summary)}</textarea></label>
      <button type="button" class="button secondary small" data-action="ai-summary" ${s.busy || !ai ? 'disabled' : ''} title="${ai ? '' : 'يتطلب تفعيل المساعد الذكي'}">${icon('spark')} اقترح ملخصًا من إنجازاتي</button>
      <label>اللغات<input name="languages" value="${esc(p.languages)}" maxlength="100" placeholder="العربية (لغة أم)، الإنجليزية (جيد)"></label>
      <fieldset class="field"><legend>روابط أعمالك <small>(حتى 3، تبدأ بـ https://)</small></legend>
        ${links.map((l, i) => `<div class="form-row"><input name="label${i}" value="${esc(l.label)}" maxlength="40" placeholder="الاسم (مثال: قناتي)"><input name="url${i}" type="url" dir="ltr" value="${esc(l.url)}" maxlength="300" placeholder="https://"></div>`).join('')}</fieldset>
      <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>احفظ</button><button type="button" class="button secondary" data-action="copy-cv">انسخ</button><button type="button" class="button secondary" data-action="download-cv">نزّل</button></div>
    </form>
    <div><div class="section-heading"><h2>معاينة السيرة</h2></div><div id="cv-preview">${cvSheet(s)}</div></div>
  </div>`;
}
