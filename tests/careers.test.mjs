import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/shared/careers.js';

test('الدليل: 58 مهنة بأرقام 1..58 دون تكرار', () => {
  assert.equal(C.PROFESSIONS.length, 58);
  const nos = C.PROFESSIONS.map((p) => p.no).sort((a, b) => a - b);
  assert.deepEqual(nos, Array.from({ length: 58 }, (_, i) => i + 1));
  assert.equal(new Set(C.PROFESSIONS.map((p) => p.id)).size, 58);
});

test('كل مهنة لها مجموعة ووسوم وجدارات سلوكية صالحة', () => {
  const clusters = new Set(C.CLUSTERS.map((c) => c.id)), tags = new Set(C.TAGS.map((t) => t.id));
  for (const p of C.PROFESSIONS) {
    assert.ok(clusters.has(p.cluster), p.name);
    assert.ok(p.tags.length >= 1 && p.tags.every((t) => tags.has(t)), p.name);
    assert.equal(p.behavioral.length, 5, p.name);
    assert.ok(p.summary && p.tasks.length === 3, p.name);
    for (const b of p.behavioral) assert.ok(C.BEHAVIORAL_TIPS[b], b);
  }
});

test('15 تخصصًا وكل أرقام المهن فيها موجودة', () => {
  assert.equal(C.MAJORS.length, 15);
  for (const m of C.MAJORS) for (const no of [...m.primary, ...m.related]) assert.ok(C.PROFESSION_BY_NO[no], m.id + ' ' + no);
});

test('كل مهنة مرتبطة بتخصص واحد على الأقل (لا مهن يتيمة)', () => {
  const linked = new Set(C.MAJORS.flatMap((m) => [...m.primary, ...m.related]));
  const orphans = C.PROFESSIONS.filter((p) => !linked.has(p.no)).map((p) => p.name);
  assert.deepEqual(orphans, []);
});

test('مشاريع: جدارات موجودة في الدليل، ولكل مجموعة مشروع', () => {
  const all = new Set(C.PROFESSIONS.flatMap((p) => p.technical));
  for (const pr of C.PROJECTS) for (const s of pr.proves) assert.ok(all.has(s), pr.id + ' ' + s);
  for (const c of C.CLUSTERS) assert.ok(C.PROJECTS.some((p) => p.cluster === c.id), c.id);
});

test('المطابقة: تخصص الصحافة يضع مهن الصحافة أولًا', () => {
  const m = C.matchProfessions({ major: 'journalism', interests: ['write', 'research'], strengths: [] });
  assert.equal(C.PROFESSION_BY_ID[m[0].id].cluster, 'journalism');
  assert.ok(m[0].score >= 70 && m[0].reasons.length >= 2);
  assert.ok(m.every((x, i) => i === 0 || m[i - 1].score >= x.score));
});

test('المطابقة: الميول وحدها تعمل دون تخصص', () => {
  const m = C.matchProfessions({ major: '', interests: ['audio', 'tech'], strengths: ['audio'] });
  assert.equal(C.PROFESSION_BY_ID[m[0].id].cluster, 'tech');
  assert.ok(m[0].score <= 100);
});

test('الفجوة: التقييم الأعلى يرفع الجاهزية، والتوثيق بمشروع يرفع الجدارة لمتوسط', () => {
  const ws = C.emptyWorkspace(); ws.target = 'p01';
  const prof = C.PROFESSION_BY_ID.p01;
  ws.assessments.push({ at: new Date().toISOString(), professionId: 'p01', ratings: {} });
  assert.equal(C.gapAnalysis(ws).readiness, 0);
  ws.assessments.push({ at: new Date().toISOString(), professionId: 'p01', ratings: Object.fromEntries(C.competencyNames(prof).map((n) => [n, 3])) });
  assert.equal(C.gapAnalysis(ws).readiness, 100);
  ws.assessments.push({ at: new Date().toISOString(), professionId: 'p01', ratings: {} });
  ws.portfolio.push({ id: 'abc-123456', title: 'تقرير', status: 'done', projectId: 'pj1', competencies: [] });
  const g = C.gapAnalysis(ws);
  assert.ok(g.readiness > 0 && g.readiness < 100);
  assert.ok(g.items.find((i) => i.name === 'الصحافة').evidenced);
});

test('الخطة التلقائية: أربعة أسابيع بإجراءات', () => {
  const ws = C.emptyWorkspace(); ws.target = 'p12';
  const plan = C.buildPlan(ws, 6);
  assert.equal(plan.weeks.length, 4);
  assert.ok(plan.weeks.every((w) => w.actions.length === 3));
});

test('التنقية: ترفض القيم الخبيثة وتقصّ الطويل', () => {
  const ws = C.normalizeWorkspace({
    profile: { major: 'x', interests: ['write', 'hack'], links: [{ label: 'a', url: 'javascript:alert(1)' }, { label: 'ok', url: 'https://example.com/a' }], summary: 'a'.repeat(5000) },
    target: 'zzz', portfolio: [{ title: '  ', status: 'done' }, { title: 'ok', status: 'weird', link: 'ftp://x' }],
    assessments: [{ professionId: 'p01', ratings: { 'الصحافة': 3, 'مهارة مخترعة': 3, 'كتابة المقالات': 9 } }],
  });
  assert.equal(ws.profile.major, ''); assert.deepEqual(ws.profile.interests, ['write']);
  assert.equal(ws.profile.links.length, 1); assert.equal(ws.profile.summary.length, 600);
  assert.equal(ws.target, ''); assert.equal(ws.portfolio.length, 1);
  assert.equal(ws.portfolio[0].status, 'planned'); assert.equal(ws.portfolio[0].link, '');
  assert.deepEqual(ws.assessments[0].ratings, { 'الصحافة': 3 });
  assert.ok(JSON.stringify(ws).length < C.LIMITS.json);
});

test('رحلة المستخدم ومؤشرات النجاح', () => {
  const a = C.emptyWorkspace(); a.profile.major = 'pr'; a.profile.interests = ['people']; a.profile.clarityBefore = 2; a.target = 'p32';
  a.assessments.push({ at: new Date().toISOString(), professionId: 'p32', ratings: {} });
  a.portfolio.push({ id: 'item-000001', title: 't', status: 'done', competencies: [] });
  a.checkins.push({ at: new Date().toISOString(), clarity: 4, note: '' });
  const j = C.journey(a);
  assert.equal(j.steps.find((s) => s.id === 'analyze').status, 'done');
  assert.equal(j.next.id, 'identity');
  const k = C.computeKpis([a, C.emptyWorkspace()]);
  assert.equal(k.users, 2); assert.equal(k.pathClarity, 50); assert.equal(k.completion, 50);
  assert.equal(k.projectsDone, 1); assert.equal(k.avgClarityDelta, 2);
});

test('سجل مراجعة البيانات: كل جزء له مصدر وحالة، ولا شيء معتمد دون مراجع', () => {
  assert.ok(C.DATA_REVIEW.length >= 6);
  for (const d of C.DATA_REVIEW) {
    assert.ok(['official', 'draft'].includes(d.source), d.id);
    assert.ok(['official', 'draft', 'approved'].includes(d.status), d.id);
    if (d.status === 'approved') assert.ok(d.reviewedBy && d.reviewedAt, d.id + ' معتمد دون مراجع');
  }
  assert.equal(C.DATA_REVIEW.find((d) => d.id === 'major-links').status, 'draft');
});

test('اكتمال الملف وخطوات الخطة تدخل في المؤشرات', () => {
  const ws = C.emptyWorkspace();
  assert.equal(C.profileCompleteness(ws.profile), 0);
  ws.target = 'p01'; ws.assessments.push({ at: new Date().toISOString(), professionId: 'p01', ratings: {} });
  const plan = C.buildPlan(ws, 5); plan.done = ['0-0', '1-1'];
  const n = C.normalizeWorkspace({ ...ws, plan });
  assert.equal(C.myStats(n).planDone, 2); assert.equal(C.myStats(n).planTotal, 12);
});
