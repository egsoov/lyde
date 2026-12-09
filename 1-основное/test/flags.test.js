'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../ui/flags.js');

test('страны проекта определяются по названию, коду и эмодзи', () => {
  const cases = {
    de: ['Германия', 'Germany', 'DE', 'DE-1', 'Frankfurt', '🇩🇪 Германия'],
    pl: ['Польша', 'Poland', 'PL', 'Warsaw'],
    fi: ['Финляндия', 'Finland', 'FI', 'Helsinki'],
    nl: ['Нидерланды', 'Netherlands', 'NL', 'Amsterdam'],
    ru: ['Россия', 'Russia', 'RU', 'Moscow'],
  };
  for (const [code, names] of Object.entries(cases)) {
    for (const n of names) assert.equal(F.countryCode(n), code, n);
  }
});

test('неизвестная страна: пустой код и файл-глобус', () => {
  assert.equal(F.countryCode('Atlantis'), '');
  assert.equal(F.flagSrc(''), 'flags/globe.svg');
});

test('для каждого кода есть SVG-файл', () => {
  const dir = path.join(__dirname, '..', 'ui', 'flags');
  for (const c of F.FLAG_CODES) assert.ok(fs.existsSync(path.join(dir, c + '.svg')), c);
  assert.ok(fs.existsSync(path.join(dir, 'globe.svg')));
});

test('isRussian', () => {
  assert.equal(F.isRussian('🇷🇺 Россия'), true);
  assert.equal(F.isRussian('Германия'), false);
});
