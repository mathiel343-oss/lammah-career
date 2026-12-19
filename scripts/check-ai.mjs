// اختبار اتصال حقيقي بمزود الذكاء الاصطناعي بعد وضع OPENAI_API_KEY في .env: npm run check:ai
import { apiKey, loadEnv } from '../lib/storage.mjs';
import { baseUrl, textModel, responseText } from '../lib/ai.mjs';
loadEnv();
if (!apiKey()) { console.log('لا يوجد مفتاح. ضع OPENAI_API_KEY في ملف .env ثم أعد التشغيل. (لم يُجرَ أي اختبار حقيقي)'); process.exit(2); }
console.log('النموذج:', textModel(), '| العنوان:', baseUrl());
try {
  const t = await responseText('أجب بكلمة واحدة بالعربية.', 'قل جاهز.');
  console.log('✔ نجح الاتصال عبر Responses API. الرد:', t.slice(0, 60));
} catch (e) { console.error('✘ فشل الاتصال:', e.message, e.details ? JSON.stringify(e.details) : ''); process.exit(1); }
process.exit(0);
