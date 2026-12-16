/*
  إعداد الدخول بالديسكورد. اتركه فارغًا حتى تجهّزه (التعليمات في README).
  - clientId: معرّف التطبيق من discord.com/developers/applications
  - adminIds: معرّفات حسابات ديسكورد التي تدخل بصلاحية لوحة التحكم (مثل حسابك)
  - playerIds: معرّفات حسابات تدخل الموقع فقط. اتركها فارغة مع allowAnyAccount: true ليدخل أي حساب ديسكورد.
  تنبيه: هذا تحقق من جهة المتصفح فقط، وليس بديلًا عن خادم.
*/
export const LOGIN = {
  discord: { clientId: '', adminIds: [], playerIds: [], allowAnyAccount: false }
};
