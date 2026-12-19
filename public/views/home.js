import { esc, icon, bar, avatar } from '../ui.js';
import { journey, myStats, gapAnalysis, profileCompleteness, PROFESSION_BY_ID, CLUSTERS } from '../shared/careers.js';

export function home(s) {
  const ws = s.ws, j = journey(ws), st = myStats(ws), g = gapAnalysis(ws);
  const first = (s.user.name || '').split(' ')[0], p = ws.profile, pc = profileCompleteness(p);
  const target = PROFESSION_BY_ID[ws.target], next = j.next, ai = s.boot.provider.ready;
  const planPct = st.planTotal ? Math.round((st.planDone / st.planTotal) * 100) : 0;
  const cov = g?.assessed ? g.readiness : null;
  const who = [s.user.name, p.stage === 'graduate' ? 'خريج' : 'طالب', target?.name].filter(Boolean).join(' · ');
  return `
  <header class="page-heading"><div><div class="eyebrow">من الدراسة الإعلامية إلى سوق العمل</div><h1>مرحبًا، ${esc(first)}</h1><p>من تخصصك إلى مسار واضح، ومهارات تُثبتها بأعمال حقيقية.</p></div></header>

  <section class="card profile-card"><div class="pc-text"><h2>${pc >= 100 ? 'ملفك مكتمل' : 'أكمل ملفك الشخصي'}</h2><p class="muted">${esc(who)}<br>أضف بيانات الجامعة والتواصل لتحسين توصياتك.</p></div>
    ${avatar(ws, s.user, 'lg')}
    <div class="pc-pct"><b>${pc}%</b><small>اكتمال الملف</small><button class="button primary" data-action="open-settings-profile">إكمال الملف الشخصي</button></div></section>

  <section class="hero">
    <div><div class="eyebrow light">${next ? 'خطوتك التالية · ' + esc(next.title) : 'رحلتك مكتملة'}</div>
      <h2 class="hero-title">${next ? 'حوّل مهاراتك إلى أعمال تُبرز قيمتك' : 'استمر في تطوير مشاريعك وحدّث تقييمك دوريًا'}</h2>
      <p>${target ? `مسارك المستهدف: ${esc(target.name)}. ` : ''}${next ? esc(next.desc) + '.' : ''}</p>
      ${next ? `<button class="button white" data-nav="${next.view}">واصل ${esc(next.title)} ←</button>` : ''}</div>
    <div class="hero-progress"><small>خطة تطويرية</small><b>${st.planTotal ? `${st.planDone} من ${st.planTotal}` : '—'}</b><small>مهام الخطة مكتملة</small>${bar(planPct, 'تقدم الخطة')}</div>
  </section>

  <div class="quick-row4">
    ${[['matches', 'اكتشف مسارك', 'توصيات بحسب تخصصك'], ['gap', 'حلل مهاراتك', 'الفجوة وخطوتك التالية'], ['portfolio', 'ملف أعمالي', 'مشاريع وإنجازات'], ['gap', 'خطة تطويري', 'مهام وخطوات عملية']].map(([v, t, d]) => `<button class="card quick" data-nav="${v}"><b>${t}</b><small class="muted">${d}</small></button>`).join('')}</div>

  ${(() => { const steps = j.steps; return `<nav class="stepper" aria-label="خطوات الرحلة">${steps.map((x, i) => `<button class="step-tab ${next?.id === x.id ? 'active' : ''} ${x.status}" data-nav="${x.view}"><span>${esc(x.title)}</span><b>${i + 1}</b></button>`).join('')}</nav>`; })()}

  <div class="home-cols">
    <section class="card pad"><div class="card-title">${icon('chart')}<h3>مؤشراتك</h3></div>
      <dl class="kv"><div><dt>مهارات مقيّمة</dt><dd>${g?.assessed ? `${g.items.filter((i) => i.self > 0).length} من ${g.items.length}` : '—'}</dd></div><div><dt>خطوات الخطة المنجزة</dt><dd>${st.planTotal ? `${st.planDone} من ${st.planTotal}` : '—'}</dd></div><div><dt>مشاريع مكتملة</dt><dd>${st.projectsDone}</dd></div><div><dt>مقابلات تدريبية مقيّمة</dt><dd>${ws.interview.sessions.filter((x) => x.evaluation).length}</dd></div></dl></section>
    <section class="card pad"><div class="card-title">${icon('compass')}<h3>مسارك المستهدف</h3></div>
      ${target ? `<h2>${esc(target.name)}</h2><p class="muted">${esc(target.summary || CLUSTERS.find((c) => c.id === target.cluster)?.title || '')}</p>
        <div class="kv-line"><small class="muted">مؤشر تغطية المهارات الحالية</small><b>${cov ?? 0}%</b></div>${bar(cov ?? 0, 'تغطية المهارات')}
        <div class="actions"><button class="button primary" data-nav="gap">تحليل المهارات</button><button class="button secondary" data-nav="matches">غيّر المسار</button></div>`
      : `<p class="muted">لم تختر مهنة مستهدفة بعد.</p><button class="button primary" data-nav="matches">اكتشف مساراتك</button>`}</section>
  </div>

  <section class="card pad cta-row"><div><small class="muted">جاهز للمقابلة؟</small><h3>المقابلة التعريفية</h3><p class="muted">أنت في أول مقابلة لوظيفة أو تدريب${target ? ` في مهنة «${esc(target.name)}»` : ''}. عرّف بنفسك واربط خلفيتك الدراسية بالمهنة.</p></div><button class="button primary" data-nav="train">${icon('star')} ابدأ مقابلة تدريبية</button></section>

  <section class="card pad ask-strip"><div class="card-title">${icon('spark')}<small class="muted">مرشد لمّاح</small></div><h3>اسأل عن مسارك المهني</h3>
    <p class="muted">مثال: «وش الفرق بين المحرر الصحفي والكاتب الصحفي؟» أو «وش أبدأ فيه إذا تخصصك علاقات عامة؟»</p>
    <form id="home-ask" class="ask-inline"><input name="text" maxlength="300" placeholder="${ai ? 'اكتب سؤالك المهني…' : 'فعّل الخدمة لطرح أسئلتك المهنية'}" ${ai ? '' : 'disabled'}><button class="button primary" ${ai ? '' : 'disabled'}>${ai ? 'إرسال' : 'غير متاح'} ${icon('send')}</button></form></section>`;
}
