import { esc, icon, pageHead, bar, chip, lineChart, dateAr } from '../ui.js';
import { planChecklist } from './gap.js';
import { SCENARIO_BY_ID } from '../shared/interview-data.js';
import { gapAnalysis, myStats, journey, PROFESSION_BY_ID } from '../shared/careers.js';

// الخطوة 6: متابعة التقدم
export function progress(s) {
  const ws = s.ws, st = myStats(ws), g = gapAnalysis(ws), j = journey(ws);
  const history = ws.assessments.filter((a) => a.professionId === ws.target).map((a) => {
    const p = PROFESSION_BY_ID[a.professionId];
    const total = (p.technical.length + p.behavioral.length) * 2;
    const got = [...p.technical, ...p.behavioral].reduce((x, n) => x + Math.min(a.ratings[n] ?? 0, 2), 0);
    return { v: total ? Math.round((got / total) * 100) : 0, at: a.at };
  });
  const kpi = (n, title, value, note) => `<div class="card kpi kpi-n"><span class="num">${n}</span><small>${esc(title)}</small><b class="big">${value}</b><small class="muted">${esc(note)}</small></div>`;
  const done = ws.portfolio.filter((x) => x.status === 'done').at(-1), doing = ws.portfolio.find((x) => x.status === 'doing'), planned = ws.portfolio.find((x) => x.status === 'planned');
  const lbl = (x) => `${x.title}`;
  const evs = ws.interview.sessions.filter((x) => x.evaluation), lastEv = evs.at(-1);
  const same = lastEv ? evs.filter((x) => x.scenarioId === lastEv.scenarioId) : [];
  return `${pageHead('الخطوة 6 من 6', 'متابعة تقدمك', 'تابع وضوح مسارك، وإنجاز مشاريعك وخطة تطويرك. حدّث تقييم المهارات بعد مراجعة المخرجات.')}
  <div class="kpi-row4">
    ${kpi('01', 'وضوح المسار المهني', st.pathChosen ? 'حددت مسارًا' : 'لم يُحدد', st.pathChosen ? PROFESSION_BY_ID[ws.target].name : 'اختر من «مطابقة المسارات»')}
    ${kpi('02', 'استكمال التقييم والتخطيط', st.assessed && st.planStarted ? 'مكتمل' : st.assessed ? 'تقييم فقط' : 'لم يبدأ', st.planTotal ? `خطوات الخطة المنجزة: ${st.planDone} من ${st.planTotal}` : 'تقييم المهارات + خطة أو أعمال مضافة')}
    ${kpi('03', 'الإنجاز التطبيقي', st.projectsDone === 1 ? 'مشروع واحد مكتمل' : st.projectsDone + ' مشاريع مكتملة', 'مشاريع منجزة في ملف أعمالك')}
    ${kpi('04', 'فاعلية الإرشاد', st.clarityDelta === null ? '—' : (st.clarityDelta >= 0 ? '+' : '') + st.clarityDelta + ' درجة وضوح', st.clarityBefore ? `قبل: ${st.clarityBefore} · الآن: ${st.clarityNow ?? '؟'}` : 'أكمل ملفك أولًا')}
  </div>
  <form id="checkin-form" class="card clarity-row"><div><b>ما مدى وضوح مسارك المهني الآن؟</b><small class="muted">1 غير واضح · 5 واضح تمامًا</small></div>
    <div class="scale round">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="clarity" value="${n}" ${n === (st.clarityNow ?? 0) ? 'checked' : ''} required><span>${n}</span></label>`).join('')}</div>
    <input name="note" maxlength="200" placeholder="ملاحظة (اختياري)"><button class="button primary" ${s.busy ? 'disabled' : ''}>سجّل تقييمي الحالي</button></form>
  <section class="card journey-card"><h2>رحلتك من التعلّم إلى الأثر</h2><div class="tri">
    <div class="tri-c t-done"><small>${done ? 'مكتمل' : 'لم يكتمل بعد'}</small><h3>${done ? esc(lbl(done)) : 'أنجز أول مشروع'}</h3><p class="muted">${done ? esc(done.description || 'مشروع موثّق في ملف أعمالك.') : 'ابدأ من «بناء الكفاءة».'}</p></div>
    <div class="tri-c t-doing"><small>${doing ? 'قيد التنفيذ' : 'قيد التنفيذ · لا شيء الآن'}</small><h3>${doing ? esc(lbl(doing)) : 'ابدأ مشروعًا'}</h3><p class="muted">${doing ? esc(doing.description || '') : 'غيّر حالة مشروع إلى «قيد التنفيذ».'}</p></div>
    <div class="tri-c t-next"><small>التالي</small><h3>${planned ? esc(lbl(planned)) : 'نظّم ملف أعمالك'}</h3><p class="muted">${planned ? esc(planned.description || '') : 'وثّق دورك ومخرجات مشاريعك، وحدّث سيرتك المهنية.'}</p></div></div></section>
  <section class="card cta-row"><div><small class="muted">مقابلات التوظيف التدريبية</small><h3>جرّب مقابلة تدريبية لمهنتك</h3><p class="muted">تدرّب على مقابلة توظيف في مهنة «${esc(PROFESSION_BY_ID[ws.target]?.name || 'الإعلام')}» بالشات، ثم راجع تقييمك.</p></div><button class="button primary" data-nav="train">${icon('star')} تدريب المقابلات</button></section>
  <div class="section-heading"><h2>تطورك في المقابلات</h2></div>
  <div class="two-col"><section class="card pad"><h3>ملف المهارات</h3><small class="muted">آخر ملاحظات كل موقف، وقد تكون من جلسات مختلفة.</small>${lastEv ? `<ul class="plain-list">${lastEv.evaluation.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<div class="empty-mini">${icon('chart')}<b>لا توجد درجات بعد</b><small class="muted">أكمل محادثة من ثلاث مشاركات على الأقل، ثم اطلب التقييم.</small></div>`}</section>
    <section class="card pad"><h3>المحاولات المتقاربة</h3><small class="muted">الخط يقارن محاولاتك نفسها في الموقف والمستوى نفسيهما.</small>${same.length >= 2 ? `<ul class="plain-list">${same.map((x) => `<li>${new Date(x.at).toLocaleDateString('ar-SA')} — ${esc(x.evaluation.summary)}</li>`).join('')}</ul>` : `<div class="empty-mini">${icon('gap')}<b>سترى أثر محاولاتك هنا</b><small class="muted">أعد الموقف بنفس المستوى، ثم قارن الملاحظات.</small></div>`}</section></div>
  <div class="two-col">
    <div class="card pad"><div class="section-heading"><h2>تطور جاهزيتك</h2></div>
      ${history.length >= 2 ? lineChart(history) : `<p class="muted">${g?.assessed ? 'أعد تقييم مهاراتك بعد إنجاز مشروع لترى منحنى تطورك.' : 'قيّم مهاراتك مرتين على الأقل ليظهر المنحنى.'}</p>`}
      ${g?.assessed ? `<p>الجاهزية الحالية: <b>${g.readiness}%</b></p>` : ''}<button class="button secondary small" data-nav="gap">${icon('gap')} ${g?.assessed ? 'حدّث التقييم' : 'ابدأ التقييم'}</button></div>
    <div class="card pad"><div class="section-heading"><h2>خطتك الحالية</h2></div>${ws.plan ? planChecklist(ws.plan) : '<p class="muted">لم تنشئ خطة بعد.</p>'}
      ${ws.checkins.length ? `<ul class="timeline">${[...ws.checkins].reverse().slice(0, 4).map((c) => `<li><b>${c.clarity}/5</b> <small>${dateAr(c.at)}</small>${c.note ? `<span>${esc(c.note)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div></div>
  <p class="foot-note inline">درجات لمّاح مؤشرات تدريبية، وليست قياسًا نفسيًا ولا ضمانًا للقبول الوظيفي. عدم ظهور سلوك في موقف قصير لا يعني ضعف المهارة.</p>`;
}
