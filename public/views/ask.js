import { esc, icon, pageHead, empty } from '../ui.js';

const SUGGESTIONS = ['ما الفرق بين مهنتي الصحفي والمراسل الصحفي؟', 'كيف أبدأ ملف أعمالي وأنا في أول سنة؟', 'ما المهارات التي تنقصني للمهنة المستهدفة؟', 'كيف أستعد لمقابلة تدريب تعاوني في جهة إعلامية؟'];

export function messageHtml(m) {
  return `<div class="msg ${m.role}"><div class="bubble">${esc(m.text).replace(/\n/g, '<br>')}</div></div>`;
}

export function ask(s) {
  const ai = s.boot.provider.ready, chat = s.ws.chat;
  return `${pageHead('المرشد الذكي', 'اسأل لمّاح', 'اسأل عن المهن والتخصصات والمهارات وخطواتك التالية. يجيب المرشد بالاستناد إلى دليل المهن وبياناتك.')}
  ${ai ? '' : `<div class="notice">${icon('settings')}<span>المساعد الذكي غير مفعّل بعد. بقية خصائص لمّاح تعمل بدونه.${s.user.role === 'admin' || s.boot.localProviderSetup ? ' <button class="text-button" data-nav="settings">إعداد الاتصال</button>' : ''}</span></div>`}
  <div class="card chat">
    <div class="messages" id="messages">${chat.length ? chat.map(messageHtml).join('') : empty('chat', 'ابدأ بسؤال', 'اختر اقتراحًا أو اكتب سؤالك.')}</div>
    ${chat.length ? '' : `<div class="chips suggestions">${SUGGESTIONS.map((q) => `<button class="chip button-chip" data-action="suggest" data-q="${esc(q)}" ${ai ? '' : 'disabled'}>${esc(q)}</button>`).join('')}</div>`}
    <form id="ask-form" class="composer"><textarea name="text" rows="2" maxlength="1500" placeholder="اكتب سؤالك هنا…" required ${ai ? '' : 'disabled'}></textarea><button class="button primary" ${s.busy || !ai ? 'disabled' : ''}>${icon('send')} إرسال</button></form>
    <small class="muted">إرشاد استرشادي وليس بديلًا عن المرجع الرسمي. تحقق من متطلبات التسجيل المهني من منصة «إعلام» التابعة للهيئة العامة لتنظيم الإعلام.</small>
  </div>`;
}
