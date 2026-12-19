import { esc, icon, pageHead, empty, ring, bar, chip } from '../ui.js';
import { gapAnalysis, LEVELS, TARGET_LEVEL, projectsProving, tipFor } from '../shared/careers.js';

const typeLabel = { technical: 'فنية', behavioral: 'سلوكية' };

// قائمة خطوات الخطة مع إمكانية تحديد ما أُنجز (تؤثر على مؤشر «خطوات الخطة المنجزة»)
export function planChecklist(plan) {
  const done = new Set(plan.done || []);
  return `<div class="plan-grid">${plan.weeks.map((w, wi) => `<div class="plan-week"><h3>${esc(w.title)}</h3><ul class="checklist">${w.actions.map((a, ai) => {
    const k = wi + '-' + ai;
    return `<li><label class="plan-step ${done.has(k) ? 'done' : ''}"><input type="checkbox" data-action="toggle-plan-step" data-k="${k}" ${done.has(k) ? 'checked' : ''}><span>${esc(a)}</span></label></li>`;
  }).join('')}</ul></div>`).join('')}</div>`;
}

function planBlock(s) {
  const plan = s.ws.plan, ai = s.boot.provider.ready, tab = s.ui.planTab || 'auto', done = new Set(plan?.done || []);
  const rows = plan ? plan.weeks.flatMap((w, wi) => w.actions.map((a, ai2) => ({ k: wi + '-' + ai2, wk: wi + 1, a, t: w.title }))) : [];
  return `<section class="card plan-card"><div class="plan-head"><div><small class="muted">خطة التطوير</small><h2>خطتك العملية</h2></div>
    <div class="seg-tabs"><button type="button" class="${tab === 'auto' ? 'active' : ''}" data-action="plan-tab" data-tab="auto">الخطة الأساسية</button><button type="button" class="${tab === 'ai' ? 'active' : ''}" data-action="plan-tab" data-tab="ai">${icon('spark')} خطة مخصصة بالذكاء الاصطناعي</button></div></div>
    <div class="plan-controls"><label>ساعات التطوير أسبوعيًا <input id="plan-hours" type="number" min="1" max="40" value="${plan?.hoursPerWeek ?? 5}" dir="ltr"></label>
      ${tab === 'auto' ? `<button class="button primary" data-action="auto-plan">${plan ? 'أعد بناء الخطة' : 'أنشئ خطتي'}</button>` : `<button class="button primary" data-action="ai-plan" ${s.busy || !ai ? 'disabled' : ''}>${icon('spark')} ${ai ? 'ابنِ خطة مخصصة' : 'بانتظار تفعيل الخدمة'}</button>`}
      ${plan ? `<span class="chip green">${done.size} من ${rows.length} خطوة منجزة</span><span class="chip soft">${plan.source === 'ai' ? 'بالمساعد الذكي' : 'خطة تلقائية'}</span>` : ''}</div>
    ${plan ? `<ul class="plan-rows">${rows.map((r) => `<li><span class="wk-badge">أسبوع ${r.wk}</span><label class="plan-step ${done.has(r.k) ? 'done' : ''}"><input type="checkbox" data-action="toggle-plan-step" data-k="${r.k}" ${done.has(r.k) ? 'checked' : ''}><span><b>${esc(r.a)}</b><small class="muted">${esc(r.t)}</small></span></label></li>`).join('')}</ul>` : '<p class="muted">اضغط «أنشئ خطتي» لتحصل على خطة من أربعة أسابيع مبنية على فجواتك.</p>'}
    <div class="actions end"><button class="button primary" data-nav="portfolio">انتقل إلى المشاريع التطبيقية ${icon('folder')}</button></div></section>`;
}

// الخطوة 3: تحليل المهارات
export function gap(s) {
  const g = gapAnalysis(s.ws);
  if (!g) return pageHead('الخطوة 3 من 6', 'تحليل المهارات', 'قارن مهاراتك بمتطلبات مهنتك المستهدفة.') +
    `<div class="card">${empty('compass', 'اختر مهنتك المستهدفة أولًا', 'نحتاج مهنة محددة لنحدد الجدارات المطلوبة.', '<button class="button primary" data-nav="matches">استعرض المسارات</button>')}</div>`;
  const { profession: p } = g;
  const items = [...g.items].sort((a, b) => (a.type === b.type ? 0 : a.type === 'technical' ? -1 : 1));
  const pr0 = g.gaps[0], cov = g.readiness;
  const left = g.assessed ? `<section class="card cover-card"><div class="cover-top"><h2>تغطية المهارات</h2><b class="pct">${cov}%</b></div>${bar(cov, 'تغطية المهارات')}<small class="muted">${g.items.filter((i) => i.self > 0).length} من ${g.items.length} مهارات مقيّمة</small>
    <div class="meaning"><h3>ماذا تعني النتيجة؟</h3><p class="muted">مؤشر استرشادي من تقييمك الذاتي، وليس اختبارًا ولا ضمانًا للتوظيف. آخر تقييم: ${new Date(g.assessedAt).toLocaleDateString('ar')}. المهارة الموثقة بمشروع منجز تُحتسب «متوسط» على الأقل.</p>
      ${pr0 ? `<b class="gold">الأولوية التالية</b><h3>${esc(pr0.name)}</h3><p class="muted">${pr0.type === 'behavioral' ? esc(tipFor(pr0.name)) : 'ابدأ بمشروع صغير يوثّق هذه الجدارة، ثم حدّث تقييمك.'}</p>` : '<p>بلغت المستوى المطلوب في كل الجدارات. ثبّتها بمشاريع موثقة.</p>'}
      ${pr0 && pr0.type === 'technical' && projectsProving(p, pr0.name).length ? `<b class="gold">دليل الكفاءة في ملف أعمالك</b><p class="muted">${projectsProving(p, pr0.name).map((q) => esc(q.title)).join('، ')}</p>` : ''}</div></section>`
    : '<section class="card cover-card"><div class="notice plain">' + icon('spark') + '<span>قيّم مستواك في كل جدارة بصدق، فهذا أساس خطتك. لا توجد إجابة «صحيحة».</span></div></section>';
  const levelIcon = (it) => `<span class="lvl-badge">${LEVELS[it.eff].title}</span>`;
  return `${pageHead('الخطوة 3 من 6', 'فجوة المهارات: ' + p.name, 'قارن تقييمك الذاتي بالمستوى المستهدف، ثم حوّل الفجوات إلى خطوات تطوير ومشاريع.')}
  <div class="gap-cols">
  <form id="assess-form" class="card form-card"><div class="section-heading"><h2>${g.assessed ? 'قيّم مهاراتك' : 'قيّم مهاراتك'}</h2></div>
    ${p.technical.length === 0 ? '<p class="muted">لم يحدد الدليل جدارات فنية لهذه المهنة؛ يقتصر التقييم على الجدارات السلوكية.</p>' : ''}
    ${items.map((it) => `<fieldset class="rate" data-comp="${esc(it.name)}"><legend><span>${esc(it.name)}</span><small class="muted">${typeLabel[it.type]}${it.evidenced ? ' · موثقة بمشروع' : ''}</small></legend>
      ${g.assessed ? `<div class="gap-meter"><div class="bar"><span style="width:${Math.min(100, (it.eff / TARGET_LEVEL) * 100)}%"></span></div><small>${it.gap ? `الفجوة ${it.gap} · المطلوب: ${LEVELS[TARGET_LEVEL].title}` : 'تغطي المطلوب'}</small></div>` : ''}
      <div class="scale four">${LEVELS.map((l) => `<label><input type="radio" name="r-${esc(it.name)}" value="${l.v}" ${it.self === l.v && (g.assessed || l.v === 0) ? 'checked' : ''}><span>${esc(l.title)}</span></label>`).join('')}</div></fieldset>`).join('')}
    <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>${g.assessed ? 'احفظ تقييمًا جديدًا' : 'احسب جاهزيتي'}</button><button type="button" class="button secondary" data-nav="matches">تغيير المهنة</button></div>
  </form>${left}</div>
  ${g.assessed ? planBlock(s) : ''}`;
}
