// يطبع حالة مراجعة البيانات ويصدّر ملفات CSV للمراجعين: node scripts/data-review.mjs [مجلد الإخراج]
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DATA_REVIEW, DATA_VERSION, MAJORS, PROFESSIONS, PROJECTS, CLUSTERS } from '../public/shared/careers.js';

const out = resolve(process.argv[2] || './data-review-export');
mkdirSync(out, { recursive: true });
const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
const label = { official: 'من الدليل الرسمي', draft: 'مسودة فريق التطوير', approved: 'معتمد' };

console.log(`إصدار البيانات: ${DATA_VERSION}\n`);
for (const d of DATA_REVIEW) console.log(`- [${label[d.status] || d.status}] ${d.title}${d.reviewedBy ? ` — راجعها ${d.reviewedBy} (${d.reviewedAt})` : ''}`);

const byNo = Object.fromEntries(PROFESSIONS.map((p) => [p.no, p]));
const links = [['التخصص', 'نوع الربط', 'رقم المهنة', 'اسم المهنة', 'قرار المراجع (يوافق/يعدّل/يحذف)', 'ملاحظات']];
for (const m of MAJORS) {
  for (const no of m.primary) links.push([m.title, 'مباشر (50)', no, byNo[no].name, '', '']);
  for (const no of m.related) links.push([m.title, 'جزئي (30)', no, byNo[no].name, '', '']);
}
writeFileSync(resolve(out, 'major-links.csv'), csv(links));
writeFileSync(resolve(out, 'professions-draft-fields.csv'), csv([['الرقم', 'المهنة', 'المجموعة (مسودة)', 'الملخص (مسودة)', 'المهام (مسودة)', 'قرار المراجع', 'ملاحظات'],
  ...PROFESSIONS.map((p) => [p.no, p.name, CLUSTERS.find((c) => c.id === p.cluster)?.title, p.summary, p.tasks.join(' | '), '', ''])]));
writeFileSync(resolve(out, 'projects.csv'), csv([['المشروع', 'المجموعة', 'المخرج', 'الجدارات التي يثبتها', 'قرار المراجع', 'ملاحظات'],
  ...PROJECTS.map((p) => [p.title, CLUSTERS.find((c) => c.id === p.cluster)?.title, p.deliverable, p.proves.join(' | '), '', ''])]));
console.log(`\nصُدّرت ملفات المراجعة إلى: ${out}`);
