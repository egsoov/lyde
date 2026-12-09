// Флаги стран: определение страны по названию сервера из подписки и путь к SVG.
// SVG лежат в ui/flags/ (круглые, набор circle-flags, MIT, см. flags/LICENSE.md): работают и на Windows, где эмодзи-флагов нет.
// Работает в приложении (window.LydeFlags) и в node для тестов.
(function (root) {
  'use strict';
  const flagSrc = c => (c ? 'flags/' + c + '.svg' : 'flags/globe.svg');   // неизвестная страна: нейтральный глобус
  const isRussian = name => flagCode(name) === 'ru';
  const FLAG_CODES = new Set('ac ad ae af ag ai al am an ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cp cq cr cu cv cw cx cy cz de dg dj dk dm do dz ea ec ee eg eh er es et eu fi fj fk fm fo fr fx ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu ic id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st su sv sx sy sz ta tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug uk um un us uy uz va vc ve vg vi vn vu wf ws xk xx ye yt yu za zm zw'.split(' '));
  const REGION = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
  const WORDS = [['usa', 'us'], ['сша', 'us'], ['uk', 'gb'], ['uae', 'ae'], ['оаэ', 'ae'], ['рф', 'ru']];
  const STEMS = [
    ['united states', 'us'], ['america', 'us'], ['америк', 'us'], ['england', 'gb'], ['англи', 'gb'], ['britain', 'gb'], ['великобритан', 'gb'],
    ['голланд', 'nl'], ['holland', 'nl'], ['эмират', 'ae'], ['korea', 'kr'], ['корея', 'kr'], ['чех', 'cz'], ['türkiye', 'tr'], ['turkey', 'tr'], ['турц', 'tr'],
    ['гонконг', 'hk'], ['hong kong', 'hk'], ['беларус', 'by'], ['белорус', 'by'], ['russian federation', 'ru'],
    ['helsinki', 'fi'], ['хельсинки', 'fi'], ['frankfurt', 'de'], ['франкфурт', 'de'], ['berlin', 'de'], ['берлин', 'de'], ['munich', 'de'], ['warsaw', 'pl'],
    ['warszawa', 'pl'], ['варшав', 'pl'], ['amsterdam', 'nl'], ['амстердам', 'nl'], ['paris', 'fr'], ['париж', 'fr'], ['london', 'gb'], ['лондон', 'gb'],
    ['stockholm', 'se'], ['стокгольм', 'se'], ['moscow', 'ru'], ['москв', 'ru'], ['saint petersburg', 'ru'], ['санкт-петербург', 'ru'],
    ['new york', 'us'], ['los angeles', 'us'], ['miami', 'us'], ['chicago', 'us'], ['tokyo', 'jp'], ['токио', 'jp'], ['istanbul', 'tr'], ['стамбул', 'tr'],
    ['dubai', 'ae'], ['дубай', 'ae'], ['almaty', 'kz'], ['алматы', 'kz'], ['astana', 'kz'], ['астана', 'kz'], ['riga', 'lv'], ['рига', 'lv'],
    ['tallinn', 'ee'], ['таллин', 'ee'], ['vilnius', 'lt'], ['вильнюс', 'lt'], ['zurich', 'ch'], ['цюрих', 'ch'], ['madrid', 'es'], ['мадрид', 'es'],
    ['milan', 'it'], ['милан', 'it'], ['toronto', 'ca'], ['торонто', 'ca'], ['sydney', 'au'], ['сидней', 'au'], ['seoul', 'kr'], ['сеул', 'kr'],
  ];
  // названия всех стран на русском и английском берём у самой системы (Intl.DisplayNames)
  let dnRu = null;
  (function () {
    let dns = [];
    try { dnRu = new Intl.DisplayNames(['ru'], { type: 'region' }); dns = [dnRu, new Intl.DisplayNames(['en'], { type: 'region' })]; } catch (e) {}
    FLAG_CODES.forEach(code => {
      dns.forEach((d, i) => {
        let n; try { n = d.of(code.toUpperCase()); } catch (e) { return; }
        if (!n || n.toUpperCase() === code.toUpperCase()) return;
        n = n.replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();
        if (i === 0) { const s = n.replace(/(ия|ья|а|я|ы|и|ь|й)$/, ''); if (s.length >= 4) n = s; }   // русские окончания
        if (n.length >= 4) STEMS.push([n, code]);
      });
    });
    STEMS.sort((a, b) => b[0].length - a[0].length);   // «Папуа — Новая Гвинея» раньше «Гвинеи»
  })();
  function hasWord(h, s, whole) {
    let i = h.indexOf(s);
    while (i !== -1) {
      const before = i === 0 || !/\p{L}/u.test(h[i - 1]);
      const after = !whole || i + s.length >= h.length || !/\p{L}/u.test(h[i + s.length]);
      if (before && after) return true;
      i = h.indexOf(s, i + 1);
    }
    return false;
  }
  function flagCode(name) {
    name = String(name);
    const m = name.match(REGION);
    if (m) {
      const c = Array.prototype.map.call(m[0], ch => String.fromCharCode(ch.codePointAt(0) - 0x1F1E6 + 97)).join('');
      if (FLAG_CODES.has(c)) return c;
    }
    const h = name.toLowerCase();
    for (let i = 0; i < WORDS.length; i++) if (hasWord(h, WORDS[i][0], true)) return WORDS[i][1];
    for (let i = 0; i < STEMS.length; i++) if (hasWord(h, STEMS[i][0], false)) return STEMS[i][1];
    const re = /(^|[^A-Za-z])([A-Z]{2})(?![A-Za-z])/g;   // «DE-1», «SE Stockholm»
    let t;
    while ((t = re.exec(name))) { const c = t[2].toLowerCase(); if (FLAG_CODES.has(c)) return c; }
    return '';
  }
  const countryName = c => { try { return dnRu ? dnRu.of(c.toUpperCase()) : c.toUpperCase(); } catch (e) { return c.toUpperCase(); } };
  function cleanName(tag) {
    const n = String(tag).replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '').replace(/\s+/g, ' ').trim();
    const m = n.match(/^([A-Z]{2})(?:[-_ ]?(\d+))?$/);
    if (m && FLAG_CODES.has(m[1].toLowerCase())) return countryName(m[1].toLowerCase()) + (m[2] ? ' ' + m[2] : '');
    return n || tag;
  }

  const api = { countryCode: flagCode, countryName, cleanName, isRussian, flagSrc, FLAG_CODES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LydeFlags = api;
})(typeof window !== 'undefined' ? window : globalThis);
