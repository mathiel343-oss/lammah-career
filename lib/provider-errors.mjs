export class AppError extends Error{constructor(status,message,details){super(message);this.status=status;if(details)this.details=details;}}
const safeToken=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/u.test(value)&&!/^sk-/u.test(value)?value:undefined;
const known={
 credits_balance_exhausted:['credits','رصيد API في المؤسسة المرتبطة بالمفتاح غير كافٍ. راجع الرصيد والفوترة في OpenAI Platform.'],
 credit_balance_exhausted:['credits','رصيد API في المؤسسة المرتبطة بالمفتاح غير كافٍ. راجع الرصيد والفوترة في OpenAI Platform.'],
 organization_spend_limit_exceeded:['organization_spend','وصلت المؤسسة المرتبطة بالمفتاح إلى سقف الإنفاق المضبوط في OpenAI. راجع حد الإنفاق في حساب API.'],
 project_spend_limit_exceeded:['project_spend','وصل المشروع المرتبط بالمفتاح إلى سقف الإنفاق المضبوط في OpenAI. راجع حد إنفاق المشروع.'],
 organization_usage_limit_exceeded:['organization_usage','رفض OpenAI الطلب لأن المؤسسة المرتبطة بالمفتاح بلغت حد الاستخدام المسموح لها. راجع Limits في حساب API.'],
 insufficient_quota:['billing_quota','OpenAI رفض الطلب بسبب رصيد API أو حدود الفوترة المرتبطة بالمفتاح. قد يحدث هذا من أول طلب؛ لا يعني أنك استهلكت حصتك في لماح. راجع Billing وLimits للمؤسسة والمشروع الصحيحين.'],
 billing_hard_limit_reached:['billing_quota','OpenAI رفض الطلب بسبب حد الفوترة المرتبط بالمفتاح. راجع Billing وLimits في حساب API.'],
 billing_not_active:['billing_quota','فوترة API غير مفعّلة للمؤسسة المرتبطة بالمفتاح. راجع Billing في OpenAI Platform.'],
 rate_limit_exceeded:['rate_limit','بلغ حساب API أو المشروع حد الطلبات أو الرموز المؤقت لدى OpenAI. هذا الحد قد يكون مشتركًا مع تطبيقات أخرى تستخدم الحساب نفسه.'],
 slow_down:['rate_limit','طلب OpenAI تقليل سرعة الطلبات مؤقتًا. انتظر ثم أعد المحاولة.'],
 model_not_found:['model_access','اسم النموذج غير صحيح أو غير متاح للمشروع المرتبط بالمفتاح. تحقق من الاسم وصلاحية الوصول من حساب API.'],
 invalid_api_key:['authentication','مفتاح خدمة الذكاء الاصطناعي غير صالح أو لم يعد مفعّلًا. تأكد من نسخه كاملًا في ملف .env ثم أعد تشغيل التطبيق.']
};
export function providerError(status,payload,headers=new Headers()){
 const error=payload?.error||payload||{},code=safeToken(error.code),type=safeToken(error.type);
 let selected=known[code];
 // A specific code takes precedence over a broad insufficient_quota type.
 if(!selected&&!code&&type==='insufficient_quota')selected=known.insufficient_quota;
 if(!selected){selected=status===401?known.invalid_api_key:status===403?['permissions','رفض OpenAI صلاحيات هذا المفتاح أو الوصول للخدمة. تحقق من صلاحيات المفتاح والمشروع.']:status===404?known.model_not_found:status===429?['unknown_429','رفض OpenAI الطلب برمز 429؛ لم يحدد سببًا يمكن تمييزه. تحقق من رصيد API وحدود المشروع، ثم أعد الاختبار.']:status>=500?['provider_unavailable','تعذر إكمال الطلب لدى OpenAI. حاول لاحقًا دون تغيير مفتاحك أو حذف المحادثة.']:['provider_request','رفض OpenAI إعدادات الطلب. تحقق من النموذج والخيارات المسموحة له.'];}
 const [kind,explanation]=selected,requestId=safeToken(headers.get('x-request-id'));
 let retryAfterSeconds;
 if(kind==='rate_limit'){const raw=headers.get('retry-after');if(raw){const n=/^\d+(?:\.\d+)?$/u.test(raw)?Number(raw):Math.ceil((Date.parse(raw)-Date.now())/1000);if(Number.isFinite(n)&&n>=0&&n<=86400)retryAfterSeconds=Math.ceil(n);}}
 const displayCode=code||(type==='insufficient_quota'?type:undefined);
 const message=explanation+(retryAfterSeconds!==undefined?' انتظر '+retryAfterSeconds+' ثانية قبل إعادة المحاولة.':kind==='rate_limit'?' انتظر قليلًا ثم جرّب مرة واحدة.':'')+(displayCode?' (رمز المزود: '+displayCode+')':'');
 return new AppError(status===429?429:502,message,{source:'openai',kind,httpStatus:status,...(code?{code}:{}),...(type?{type}:{}),...(requestId?{requestId}:{}),...(retryAfterSeconds!==undefined?{retryAfterSeconds}:{}),retryable:kind==='rate_limit'||kind==='provider_unavailable'});
}
export async function providerFailure(response){
 // Never echo the raw provider message: it may contain a key or user content.
 // Bound error-body reads, even if a provider/proxy returns HTML instead of JSON.
 let payload;const reader=response.body?.getReader();
 if(reader){let size=0;const parts=[];try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>65536)break;parts.push(value);}if(size<=65536){const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}try{payload=JSON.parse(new TextDecoder().decode(bytes));}catch{}}}catch{}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
 return providerError(response.status,payload,response.headers);
}
