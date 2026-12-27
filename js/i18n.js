export const language = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'ru';
export const tr = (ru, en) => language === 'en' ? en : ru;
