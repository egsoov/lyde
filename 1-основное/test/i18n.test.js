'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// локали — браузерные файлы; загружаем их в общий объект
global.window = {};
for (const l of ['ru', 'en', 'fr']) eval(fs.readFileSync(path.join(__dirname, '..', 'ui', 'locales', l + '.js'), 'utf8'));
const L = window.LYDE_LOCALES;
global.window = undefined;
const keys = o => Object.keys(o).filter(k => !/\.(one|few|many|other)$/.test(k));
const vars = s => (String(s).match(/\{\w+\}/g) || []).sort().join();

test('во всех языках одинаковый набор ключей', () => {
  for (const l of ['en', 'fr']) {
    assert.deepEqual(keys(L[l]).sort(), keys(L.ru).sort(), l);
  }
});

test('плейсхолдеры совпадают с русским', () => {
  for (const l of ['en', 'fr']) {
    for (const k of Object.keys(L.ru)) {
      if (L[l][k] === undefined) continue;
      assert.equal(vars(L[l][k]), vars(L.ru[k]), `${l}:${k}`);
    }
  }
});

test('каждый ключ из разметки и кода есть в русской локали', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'ui', 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, '..', 'ui', 'app.js'), 'utf8');
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-html|-ph|-title)?="([^"]+)"/g)) used.add(m[1]);
  for (const m of js.matchAll(/\bt\('([\w.]*\w)'/g)) used.add(m[1]);
  for (const m of js.matchAll(/'((?:state|unit|hint)\.[\w.]+)'/g)) used.add(m[1]);
  for (const k of used) assert.ok(L.ru[k] !== undefined || L.ru[k + '.other'] !== undefined, 'нет ключа ' + k);
});

test('в разметке и коде интерфейса нет эмодзи', () => {
  const re = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
  for (const f of ['index.html', 'app.js', 'style.css']) {
    assert.ok(!re.test(fs.readFileSync(path.join(__dirname, '..', 'ui', f), 'utf8')), f);
  }
});
