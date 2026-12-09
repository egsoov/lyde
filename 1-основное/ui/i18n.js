// Локализация: строки лежат в ui/locales/*.js, в коде и разметке строк нет.
// Язык: «авто» (по системе) или выбранный в настройках. Нет перевода — берётся английский.
(function (root) {
  'use strict';
  const L = (root.LYDE_LOCALES = root.LYDE_LOCALES || {});
  const LANGS = ['ru', 'en', 'fr'];
  let lang = 'en';

  function detect(pref) {
    if (pref && pref !== 'auto' && L[pref]) return pref;
    const sys = String((typeof navigator !== 'undefined' && (navigator.languages && navigator.languages[0] || navigator.language)) || 'en').slice(0, 2).toLowerCase();
    return L[sys] ? sys : 'en';
  }
  function setLang(pref) { lang = detect(pref); return lang; }
  const getLang = () => lang;

  function t(key, vars) {
    let s = L[lang] && L[lang][key];
    if (s === undefined) s = L.en && L.en[key];
    if (s === undefined) s = key;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
  }
  // t_plural('days', 3, {n: 3}) берёт days.one / days.few / days.many / days.other по правилам языка
  function tp(key, n, vars) {
    const cat = new Intl.PluralRules(lang).select(n);
    const k = [key + '.' + cat, key + '.other'].find(x => (L[lang] && L[lang][x] !== undefined) || (L.en && L.en[x] !== undefined));
    return t(k || key, Object.assign({ n }, vars));
  }
  const locale = () => ({ ru: 'ru-RU', en: 'en-GB', fr: 'fr-FR' }[lang] || 'en-GB');

  // Подставляет переводы в разметку: data-i18n (текст), data-i18n-html (текст с <b>), data-i18n-ph, data-i18n-title
  function apply(rootEl) {
    const r = rootEl || document;
    document.documentElement.lang = lang;
    r.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    r.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    r.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    r.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); });
  }

  const api = { t, tp, setLang, getLang, detect, apply, locale, LANGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LydeI18n = api;
})(typeof window !== 'undefined' ? window : globalThis);
