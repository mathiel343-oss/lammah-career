import { esc, icon, pageHead, empty, chip, avatar } from '../ui.js';
import { JOURNEY, DATA_VERSION, DATA_REVIEW, MAJORS, STAGES, STUDY_LEVELS, PROFESSION_BY_ID } from '../shared/careers.js';

export const logo = (light = false) => `<div class="brand"><img src="./images/${light ? 'logo-light' : 'logo'}.png" alt="لمّاح" height="44"><small class="tagline">مرشدك المهني في عالم الإعلام</small></div>`;

export function authView(s) {
  const reg = s.auth === 'register', server = !s.boot.browserLogin;
  return `<div class="auth-layout"><section class="auth-panel">${logo()}
    <div class="auth-content"><div class="eyebrow">من الدراسة الإعلامية إلى المهنة</div>
      <h1>${reg ? 'ابدأ رحلتك مع لمّاح' : 'أهلًا بك في لمّاح'}</h1>
      <p class="muted">${reg ? 'أنشئ حسابك المهني، واستكمل بياناتك وصورتك المهنية لاحقًا.' : 'سجّل الدخول إلى مساحتك المهنية.'}</p>
      ${s.error ? `<div class="error" role="alert">${esc(s.error)}</div>` : ''}
      <form id="auth-form">
        ${reg ? '<label>الاسم الكامل<input name="name" autocomplete="name" required minlength="2" maxlength="70" placeholder="اسمك"></label>' : ''}
        <label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="email" required maxlength="254" placeholder="you@university.edu"></label>
        <label>كلمة المرور<input name="password" type="password" dir="ltr" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="${server ? 12 : 6}" maxlength="128" placeholder="${server ? '12 حرفًا على الأقل' : '6 أحرف على الأقل'}"></label>
        ${reg ? '<label>تأكيد كلمة المرور<input name="confirm" type="password" dir="ltr" autocomplete="new-password" required maxlength="128"></label>' : ''}
        ${reg ? '<label class="check"><input type="checkbox" name="consent" required> أوافق على معالجة بياناتي المهنية (التخصص، الاهتمامات، التقييم، الأعمال) لتخصيص الإرشاد.</label>' : ''}
        <button class="button primary full" ${s.busy ? 'disabled' : ''}>${s.busy ? 'لحظة…' : reg ? 'إنشاء حساب' : 'تسجيل الدخول'}</button>
      </form>
      <p class="auth-switch">${reg ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'} <button class="text-button" data-action="auth-switch">${reg ? 'تسجيل الدخول' : 'إنشاء حساب'}</button></p>
      ${server
        ? (reg ? '' : '<small class="note">نسيت كلمة المرور؟ تواصل مع مسؤول المنصة لإعادة تعيينها.</small>')
        : '<small class="note">حسابك وبياناتك محفوظة في هذا المتصفح على هذا الجهاز. إن نسيت كلمة المرور فلا يمكن استعادتها، لكن يمكنك استيراد ملف «تنزيل بياناتي» في حساب جديد.</small>'}
    </div></section>
    <section class="auth-story"><div class="story-top">مرشدك المهني الإعلامي</div>
      <h2>من تخصصك<br>إلى مهنتك<br><span>بخطوات واضحة.</span></h2>
      <div class="story-chips"><span>اكتشف</span><span>طابق</span><span>طوّر</span><span>أثبت</span></div>
      <ol class="sr-only">${JOURNEY.map((j) => `<li>${esc(j.title)}</li>`).join('')}</ol></section></div>`;
}

const TABS = [['profile', 'الملف الشخصي'], ['prefs', 'التفضيلات'], ['privacy', 'الخصوصية والبيانات'], ['help', 'الاشتراك والمساعدة']];

function profileTab(s) {
  const u = s.user, p = s.ws.profile, t = PROFESSION_BY_ID[s.ws.target];
  const f = (label, inner) => `<label>${label}${inner}</label>`;
  return `<form id="settings-profile-form" class="settings-stack">
    <section class="card"><h2>الملف الشخصي</h2>
      <div class="photo-row">${avatar(s.ws, u, 'lg')}<div><h3>${esc(u.name)}</h3><small class="muted">${esc(p.stage === 'graduate' ? 'خريج' : 'طالب')}${t ? ' · ' + esc(t.name) : ''}</small>
        <div class="actions"><label class="button secondary small file-btn">تغيير الصورة<input type="file" id="photo-file" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="button secondary small" data-action="photo-remove">إزالة</button></div></div></div>
      <div class="form-row">${f('الاسم الكامل', `<input name="name" value="${esc(u.name)}" required minlength="2" maxlength="70">`)}${f('الحالة', `<select name="stage">${STAGES.map((x) => `<option value="${x.id}" ${p.stage === x.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>`)}</div>
      <div class="form-row">${f('البريد الإلكتروني', `<input value="${esc(u.email)}" disabled dir="ltr">`)}${f('رقم الجوال', `<input name="phone" value="${esc(p.phone)}" dir="ltr" inputmode="tel" maxlength="20" placeholder="أضف رقم الجوال">`)}</div>
      ${f('نبذة مهنية', `<textarea name="summary" rows="2" maxlength="600">${esc(p.summary)}</textarea>`)}</section>
    <section class="card"><h2>البيانات الأكاديمية</h2>
      <div class="form-row">${f('الجامعة', `<input name="university" value="${esc(p.university)}" maxlength="80" placeholder="اختر الجامعة">`)}${f('الكلية', `<input name="college" value="${esc(p.college)}" maxlength="80" placeholder="اختر الكلية">`)}</div>
      ${f('التخصص', `<select name="major"><option value="">اختر تخصصك…</option>${MAJORS.map((m) => `<option value="${m.id}" ${p.major === m.id ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}<option value="other" ${p.major === 'other' ? 'selected' : ''}>تخصص آخر</option></select>`)}
      <div class="form-row">${f('المستوى الدراسي', `<select name="level"><option value="">حدد المستوى</option>${STUDY_LEVELS.map((x) => `<option ${p.level === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}${f('سنة التخرج', `<input name="gradYear" type="number" min="2000" max="2045" value="${p.gradYear ?? ''}" dir="ltr" placeholder="حدد سنة التخرج المتوقعة">`)}</div>
      <small class="muted">هذه بيانات يدخلها المستخدم ولا تمثل توثيقًا من الجامعة.</small></section>
    <section class="card"><h2>الاهتمامات والمهارات</h2>
      <p class="muted">${p.interests.length || p.strengths.length ? `${p.interests.length} اهتمامات · ${p.strengths.length} مهارات حالية` : 'لم تحدد اهتماماتك ومهاراتك بعد.'}</p>
      <div class="actions"><button type="button" class="button secondary" data-nav="discover">تعديل الاهتمامات والمهارات</button></div></section>
    <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>حفظ التغييرات</button><button type="button" class="button secondary" data-nav="home">إلغاء</button></div>
    <small class="muted">تراجع البيانات قبل الحفظ. تبقى التغييرات غير المحفوظة في هذه الصفحة فقط.</small></form>`;
}

function prefsTab(s) {
  const pf = s.ws.prefs, seg = (name, val, opts) => `<div class="seg">${opts.map(([v, t, dis]) => `<label><input type="radio" name="${name}" value="${v}" ${val === v ? 'checked' : ''} ${dis ? 'disabled' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const sw = (name, on, title, desc = '') => `<label class="switch-row"><span><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</span><input type="checkbox" class="switch" name="${name}" ${on ? 'checked' : ''}></label>`;
  return `<form id="prefs-form" class="settings-stack">
    <section class="card"><h2>الإشعارات</h2>
      ${sw('notifyApp', pf.notifyApp, 'داخل المنصة', 'تنبيهات المهام والمشاريع والاشتراك.')}${sw('notifyEmail', pf.notifyEmail, 'البريد الإلكتروني', 'ملخصات التقدم والتحديثات المهمة.')}${sw('notifyWeekly', pf.notifyWeekly, 'تذكير أسبوعي بخطة التطوير', 'تذكير واحد كل أسبوع لمتابعة خطتك.')}
      <small class="muted">تُحفظ هذه الاختيارات في حسابك، وإرسال البريد والتنبيهات الفعلية غير مفعّل في هذه النسخة.</small></section>
    <section class="card"><h2>اللغة والمظهر</h2>
      <div><b>لغة واجهة المنصة</b>${seg('lang', 'ar', [['en', 'English', true], ['ar', 'العربية']])}<small class="muted">الإنجليزية قريبًا.</small></div>
      <div><b>مظهر المنصة</b>${seg('theme', pf.theme, [['auto', 'حسب الجهاز'], ['dark', 'داكن'], ['light', 'فاتح']])}</div></section>
    <section class="card"><h2>إمكانية الوصول</h2>
      <div><b>حجم الخط</b>${seg('fontSize', pf.fontSize, [['lg', 'كبير'], ['md', 'متوسط'], ['sm', 'صغير']])}</div>
      ${sw('reduceMotion', pf.reduceMotion, 'تقليل الحركة والمؤثرات')}${sw('contrast', pf.contrast, 'التباين العالي')}</section>
    <section class="card"><h2>المساعد الذكي</h2>
      <div><b>أسلوب الرد</b>${seg('aiStyle', pf.aiStyle, [['detailed', 'تفصيلي'], ['concise', 'مختصر']])}</div>
      ${sw('suggestions', pf.suggestions, 'الاقتراحات المهنية')}
      <div class="actions"><button type="button" class="button secondary" data-action="clear-chat">إدارة سجل المحادثات</button></div>
      <small class="muted">اقتراحات إرشادية تحتاج إلى مراجعتك، ولا تضمن التوظيف.</small></section>
    <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>حفظ التغييرات</button><button type="button" class="button secondary" data-nav="home">إلغاء</button></div></form>`;
}

function privacyTab(s) {
  const u = s.user, bl = u.browserLogin;
  return `<div class="settings-stack">
    <section class="card"><h2>الخصوصية والأمان</h2>
      <p>ملف أعمالك وسيرتك <b>خاصان بك</b>؛ لا يُنشران ولا يراهما أحد، ولا يصل إلى المساعد الذكي اسمك ولا بريدك. وفي التدريب الصوتي يُرسل التسجيل إلى OpenAI لتفريغه نصًا ثم يُهمل ولا يُحفظ؛ يُحفظ النص فقط.</p>
      <form id="password-form"><div class="form-row"><label>كلمة المرور الحالية<input type="password" name="current" autocomplete="current-password" required maxlength="128"></label><label>الجديدة (${bl ? '6' : '12'} أحرف فأكثر)<input type="password" name="password" autocomplete="new-password" required minlength="${bl ? 6 : 12}" maxlength="128"></label></div><div class="actions"><button class="button secondary" ${s.busy ? 'disabled' : ''}>تغيير كلمة المرور</button>${bl ? '' : '<button type="button" class="button secondary" data-action="logout-others">تسجيل الخروج من الأجهزة الأخرى</button>'}</div></form></section>
    <section class="card"><h2>مشاركة ملف الأعمال</h2><div><b>ظهور ملف الأعمال</b><div class="seg"><label><input type="radio" checked disabled><span>خاص</span></label><label><input type="radio" disabled><span>عبر الرابط</span></label><label><input type="radio" disabled><span>عام</span></label></div></div>
      <small class="muted">ملفك خاص حاليًا. لا تُنشر أعمالك أو بيانات التواصل تلقائيًا، والمشاركة بالرابط أو للعامة غير متاحة في هذه النسخة.</small></section>
    <section class="card"><h2>إدارة البيانات</h2>
      <p>نزّل نسخة من بياناتك المهنية، أو استوردها في هذا الحساب (مثلًا لنقلها إلى جهاز آخر).</p>
      <div class="actions"><button class="button secondary" data-action="export">${icon('download')} تنزيل بياناتي</button><label class="button secondary file-btn">استيراد بيانات<input type="file" id="import-file" accept="application/json,.json" hidden></label><button class="button danger" data-action="reset-workspace">${icon('trash')} مسح مساحتي</button></div>
      <small class="muted">المسح يحذف الملف والتقييمات والأعمال والمحادثات ويُبقي حسابك.</small></section>
    <section class="card danger-zone"><h2>حذف الحساب</h2>
      <p>حذف الحساب نهائي ويمسح حسابك ومساحتك المهنية بالكامل. نزّل نسخة من بياناتك قبل المتابعة.</p>
      <form id="delete-form">${bl ? '' : ''}<div class="form-row"><label>كلمة المرور<input type="password" name="password" autocomplete="current-password" required maxlength="128"></label><label>اكتب كلمة «حذف» للتأكيد<input name="confirm" autocomplete="off" required maxlength="10" placeholder="حذف"></label></div><div class="actions"><button class="button danger" ${s.busy ? 'disabled' : ''}>${icon('trash')} حذف حسابي نهائيًا</button></div></form></section></div>`;
}

function helpTab(s) {
  const p = s.boot.provider, b = s.boot, u = s.user;
  const label = { official: 'من الدليل الرسمي', draft: 'مسودة فريق التطوير', approved: 'معتمد' };
  return `<div class="settings-stack">
    <section class="card"><h2>الاشتراك والباقات</h2><p><b>الباقة الحالية:</b> مجانية</p><small class="muted">حساب على الباقة المجانية، ولا توجد دفعات قادمة.</small></section>
    <section class="card"><h2>المساعدة والدعم</h2><p><b>الأسئلة الشائعة</b></p><small class="muted">إجابات عن المسارات والمهارات والمشاريع وإعدادات الحساب.</small><p class="muted">للإبلاغ عن مشكلة أو طلب دعم، تواصل مع مسؤول المنصة في جهتك.</p></section>
    <section class="card"><h2>عن لمّاح</h2><p><b>من اكتشاف المسار إلى صناعة الأثر</b></p><p class="muted">مرشدك المهني في عالم الإعلام. يربط التخصص بالمسار والمهارات والمشاريع التطبيقية والهوية المهنية وخطة التطوير.</p></section>
    <section class="card"><div class="section-heading"><h2>المساعد الذكي</h2>${chip(p.ready ? 'مفعّل' : 'غير مفعّل', p.ready ? 'green' : '')}</div>
      <p>المساعد اختياري: يشرح التوصيات ويقترح خطة وملخصًا ويجيب الأسئلة بالاستناد إلى بيانات لمّاح. المطابقة وتحليل الفجوة والخطة التلقائية والسيرة تعمل بدونه.</p>
      <p class="muted">لتفعيله، يضيف مسؤول التشغيل المفتاح في ملف <code dir="ltr">.env</code> على الخادم (السطر <code dir="ltr">OPENAI_API_KEY=</code>) ثم يعيد تشغيل التطبيق. لا يُدخل المفتاح من الواجهة.</p></section>
    ${u.role === 'admin' ? `<section class="card"><div class="section-heading"><h2>إعدادات المساعد الذكي (مسؤول)</h2></div>
      <form id="provider-form">      <div class="form-row"><label>النموذج<input name="model" value="${esc(p.model)}" dir="ltr" required maxlength="100"></label><label>حد الطلبات اليومي لكل مستخدم <small>(0 = بلا حد)</small><input name="dailyLimit" type="number" min="0" max="100000" value="${p.dailyLimit}"></label></div>
      <div class="actions"><button class="button primary" ${s.busy ? 'disabled' : ''}>حفظ</button><button type="button" class="button secondary" data-action="test-api" ${s.busy || !p.ready ? 'disabled' : ''}>اختبار الاتصال</button></div></form></section>` : ''}
    <section class="card"><h2>عن المصادر وحالة البيانات</h2>
      <p>المهن والجدارات من «دليل المهن الإعلامية» — الهيئة العامة لتنظيم الإعلام (1446هـ). ما عدا ذلك مسودة أولية من فريق لمّاح (إصدار البيانات ${esc(DATA_VERSION)}):</p>
      <ul class="plain-list">${DATA_REVIEW.map((d) => `<li>${esc(d.title)} — ${chip(label[d.status] || d.status, d.status === 'draft' ? '' : 'green')}</li>`).join('')}</ul>
      <small class="muted">إرشاد مهني استرشادي، وليس ضمانًا للتوظيف. تخضع خريطة التخصصات والمهن للمراجعة والتحديث.</small></section></div>`;
}

export function settingsView(s) {
  const tab = s.ui.settingsTab || 'profile';
  const body = { profile: profileTab, prefs: prefsTab, privacy: privacyTab, help: helpTab }[tab](s);
  return `${pageHead('الإعدادات', 'الإعدادات', 'إدارة بياناتك وتفضيلاتك وخصوصيتك من مكان واحد.')}
  <div class="settings-layout"><nav class="settings-tabs" aria-label="أقسام الإعدادات">${TABS.map(([k, t]) => `<button class="${tab === k ? 'active' : ''}" data-action="settings-tab" data-tab="${k}">${t}</button>`).join('')}</nav><div>${body}</div></div>`;
}

export function adminView(s) {
  const k = s.ui.kpis, users = s.ui.users, server = !s.boot.browserLogin;
  const kpi = (t, v, n) => `<div class="card kpi"><small>${esc(t)}</small><b class="big">${v}</b><small>${esc(n)}</small></div>`;
  return `${pageHead('إدارة لمّاح', 'مؤشرات النجاح', 'مؤشرات مجمّعة على مستوى المنصة، محسوبة من بيانات المستخدمين الفعلية ودون عرض بياناتهم الشخصية.', `<button class="button secondary" data-nav="settings">${icon('settings')} إعداد المساعد</button>`)}
  ${k ? `<div class="kpi-row">
    ${kpi('وضوح المسار المهني', k.pathClarity + '%', 'نسبة المستخدمين الذين حددوا مسارًا مهنيًا')}
    ${kpi('استكمال التقييم والتخطيط', k.completion + '%', 'أكملوا تقييم المهارات وبدؤوا الخطة')}
    ${kpi('الإنجاز التطبيقي', k.projectsDone, 'مشاريع منجزة (المتوسط ' + k.avgProjects + ' للمستخدم)')}
    ${kpi('فاعلية الإرشاد', k.avgClarityDelta === null ? '—' : (k.avgClarityDelta >= 0 ? '+' : '') + k.avgClarityDelta, 'تحسن وضوح المسار قبل/بعد (' + k.clarityUsers + ' مستخدم)')}</div>
    <small class="muted">عدد الطلاب المسجلين: ${k.users} (يُحسب كل حساب طالب، حتى من لم يبدأ بعد). ${k.scope === 'browser' ? 'في وضع الحساب المحلي تُحسب المؤشرات للحسابات المتصلة منذ آخر تشغيل فقط.' : ''}</small>` : empty('chart', 'نحمّل المؤشرات…', 'تظهر البيانات بعد اكتمال الطلب.')}
  <div class="section-heading"><h2>الحسابات</h2></div>
  <div class="card">${users ? `<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الانضمام</th>${server ? '<th></th>' : ''}</tr></thead><tbody>${users.map((x) => `<tr><td>${esc(x.name)}</td><td dir="ltr">${esc(x.email)}</td><td>${x.role === 'admin' ? 'مسؤول' : 'طالب'}</td><td>${esc(String(x.created_at).slice(0, 10))}</td>${server ? `<td>${x.role === 'admin' ? '' : `<button class="text-button" data-action="reset-pw" data-id="${esc(x.id)}">إعادة تعيين كلمة المرور</button>`}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : empty('users', 'نحمّل الحسابات…', '')}</div>`;
}
