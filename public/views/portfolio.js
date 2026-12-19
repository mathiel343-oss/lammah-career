import { esc, icon, pageHead, empty, chip } from '../ui.js';
import { PROFESSION_BY_ID, PROJECTS, projectsFor, STATUS_LABELS, competencyNames } from '../shared/careers.js';

const statusClass = { planned: '', doing: 'soft', done: 'green' };

const ST = { planned: 'لم أبدأ', doing: 'قيد التنفيذ', done: 'مكتمل' };
const stOpts = (cur) => Object.entries(ST).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${v}</option>`).join('');

// بطاقة مشروع مقترح بنموذج حفظ مباشر (الحالة، الرابط، ماذا أنجزت). الحفظ يضيفه إلى ملف الأعمال إن لم يكن مضافًا.
export function projectCard(pr, item) {
  const d = item?.description && !item.description.startsWith('المخرج المطلوب') ? item.description : '';
  return `<article class="card project-card"><div class="sc-top"><span class="tag">${esc(pr.proves[0] || '')}</span><span class="tag ${item?.status === 'done' ? 'gold' : ''}">${ST[item?.status || 'planned']}</span></div>
    <h3>${esc(pr.title)}</h3><p class="muted">${esc(pr.brief)}</p><small class="muted"><b>المخرج:</b> ${esc(pr.deliverable)} · نحو ${pr.hours} ساعة</small>
    <form class="pform" data-form="pform" data-pid="${pr.id}" data-id="${item?.id || ''}"><div class="form-row"><label>الحالة<select name="status">${stOpts(item?.status || 'planned')}</select></label><label>رابط العمل (اختياري)<input name="link" type="url" dir="ltr" maxlength="300" placeholder="https://" value="${esc(item?.link || '')}"></label></div>
      <label>ماذا أنجزت؟ ما دورك وما النتيجة؟<textarea name="description" rows="3" maxlength="500">${esc(d)}</textarea></label>
      <button class="button primary full">احفظ</button></form></article>`;
}

// الخطوة 4: بناء الكفاءة
export function portfolio(s) {
  const ws = s.ws, t = PROFESSION_BY_ID[ws.target];
  const byProject = new Map(ws.portfolio.filter((i) => i.projectId).map((i) => [i.projectId, i]));
  const suggested = t ? projectsFor(t) : PROJECTS.filter((_, k) => k % 4 === 0);
  const own = ws.portfolio.filter((i) => !i.projectId || !suggested.some((p) => p.id === i.projectId));
  const done = ws.portfolio.filter((i) => i.status === 'done').length;
  const top = suggested.slice(0, 6), more = suggested.slice(6);
  return `${pageHead('الخطوة 4 من 6', 'مشاريع تثبت كفاءتك', `اختر مشروعًا أو اثنين وابدأ. كل مشروع مكتمل يتحول إلى عمل في ملفك المهني. المكتمل حتى الآن: ${done}.`,
    `<button class="button secondary" data-action="new-item">${icon('plus')} أضف عملًا آخر</button>`)}
  <div class="card flow-card"><h3>من الفكرة إلى عمل في ملفك المهني</h3><p>توليد الأفكار ← تخطيط المحتوى ← الكتابة ← المراجعة والتحسين ← إضافة إلى ملف الأعمال</p><small class="muted">أدوات المحتوى تساعدك على إنجاز المشروع؛ الهدف هو تطوير مهارة وتوثيق دليل عملي عليها.</small></div>
  ${t ? '' : '<div class="notice">' + icon('compass') + '<span>اختر مهنتك المستهدفة ليرشّح لك لمّاح مشاريع مرتبطة بها. هذه أمثلة من كل المجموعات.</span></div>'}
  <div class="project-grid">${top.map((pr) => projectCard(pr, byProject.get(pr.id))).join('')}</div>
  ${more.length ? `<details class="more-projects"><summary>مشاريع إضافية لمهارات المهنة (${more.length})</summary><div class="project-grid">${more.map((pr) => projectCard(pr, byProject.get(pr.id))).join('')}</div></details>` : ''}
  ${own.length ? `<div class="section-heading"><h2>أعمال أخرى في ملفك (${own.length})</h2></div><div class="item-list">${own.map((i) => `
    <article class="card item ${i.status}"><div class="item-main"><div class="chips">${chip(STATUS_LABELS[i.status], statusClass[i.status])}</div><h3>${esc(i.title)}</h3>${i.description ? `<p>${esc(i.description)}</p>` : ''}
        ${i.link ? `<a class="ext" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">${icon('link')} ${esc(i.link)}</a>` : ''}
        ${i.status === 'done' ? `<div class="chips">${i.competencies.map((c) => chip(c, 'soft')).join('')}</div>` : ''}</div>
      <div class="item-actions"><select data-action="set-status" data-id="${i.id}" aria-label="حالة العمل">${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${i.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <button class="icon-button" data-action="edit-item" data-id="${i.id}" aria-label="تعديل">${icon('edit')}</button><button class="icon-button danger" data-action="delete-item" data-id="${i.id}" aria-label="حذف">${icon('trash')}</button></div></article>`).join('')}</div>` : ''}`;
}

export function itemDialog(item, target) {
  const names = target ? competencyNames(target) : [];
  const have = new Set(item?.competencies || []);
  const comps = names.length ? `<fieldset class="field"><legend>الجدارات التي يثبتها هذا العمل <small>(من مهنتك المستهدفة «${esc(target.name)}»؛ تُوثَّق عند اعتماده «منجزًا»)</small></legend><div class="tag-grid">${names.map((n) => `<label class="tag-pick"><input type="checkbox" name="comp" value="${esc(n)}" ${have.has(n) ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div></fieldset>` : '<p class="muted">اختر مهنة مستهدفة ليظهر لك ربط العمل بالجدارات.</p>';
  return `<form id="item-form" data-id="${item?.id || ''}"><div class="dialog-heading"><div><div class="eyebrow">ملف الأعمال</div><h2>${item ? 'تعديل العمل' : 'إضافة عمل'}</h2></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="إغلاق">${icon('close')}</button></div>
  <label>العنوان<input name="title" value="${esc(item?.title || '')}" required maxlength="90" placeholder="مثال: تقرير عن النشاط الطلابي"></label>
  <label>الوصف <small>(ما الذي فعلته؟ وما أثره؟)</small><textarea name="description" rows="4" maxlength="500">${esc(item?.description || '')}</textarea></label>
  <label>رابط العمل <small>(اختياري، يبدأ بـ https://)</small><input name="link" type="url" dir="ltr" maxlength="300" value="${esc(item?.link || '')}" placeholder="https://"></label>
  ${comps}
  <label>الحالة<select name="status">${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${(item?.status || 'planned') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <div class="actions"><button class="button primary">حفظ</button><button type="button" class="button secondary" data-action="close-dialog">إلغاء</button></div></form>`;
}
