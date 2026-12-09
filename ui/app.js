// lyde — интерфейс десктоп-клиента. Все тексты берутся из locales/*.js через i18n.js.
'use strict';

const CFG = window.LYDE_CONFIG;       // ссылки: config.js
const I = window.LydeI18n;
const S = window.LydeSub;
const F = window.LydeFlags;
const T = window.__TAURI__;
const $ = id => document.getElementById(id);
const t = (k, v) => I.t(k, v);

// ===== Связь с системной частью (в браузере без Tauri — заглушки для предпросмотра) =====
const invoke = (cmd, args) => T ? T.core.invoke(cmd, args) : Promise.reject('preview');
const openUrl = url => T ? T.opener.openUrl(url) : window.open(url, '_blank');

// ===== Хранилище =====
const store = {
  get(k, d) { try { const v = localStorage.getItem('lyde.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lyde.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('lyde.' + k); } catch (e) {} },
};

const st = {
  url: store.get('url', ''),
  sub: store.get('sub', null),             // результат parseSubscription
  updated: store.get('updated', 0),
  selected: store.get('selected', 'auto'),
  mode: store.get('mode', 'proxy'),
  ruDirect: store.get('ruDirect', false),
  autoConnect: store.get('autoConnect', false),
  lang: store.get('lang', 'auto'),
  conn: 'off',                              // off | busy | on
  since: 0,
  pings: {},
  autoNow: '',
  lastError: '',
};

// ===== Мелочи =====
let toastT;
function toast(msg, err) {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.className = ''; }, err ? 6000 : 2400);
}
function bytes(n) {
  n = Number(n) || 0;
  const u = ['unit.b', 'unit.kb', 'unit.mb', 'unit.gb', 'unit.tb'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + t(u[i]);
}
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const countServers = n => I.tp('servers', n);
const flagImg = name => `<img class="fl" alt="" src="${F.flagSrc(F.countryCode(name))}">`;
const BOLT = '<span class="fl auto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/></svg></span>';

// ===== Навигация =====
let view = 'home';
function go(v) {
  view = v;
  ['welcome', 'home', 'servers', 'plans', 'help', 'settings'].forEach(x => { $('v-' + x).hidden = x !== v; });
  const w = v === 'welcome';
  document.body.classList.toggle('welcome', w);
  $('nav').hidden = w;
  $('brand').hidden = !w;
  document.querySelectorAll('#nav .navb').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('main').scrollTop = 0;
  if (v === 'servers' || v === 'home') renderServers();
  if (v === 'settings') renderSettings();
}
document.querySelectorAll('#nav .navb').forEach(b => { b.onclick = () => go(b.dataset.v); });

// ===== Подписка =====
async function loadSub(url, quiet) {
  let resp;
  try {
    resp = await invoke('fetch_sub', { url });
  } catch (e) {
    if (!quiet) toast(t('t.fail', { err: e }), true);
    return false;
  }
  if (resp.status >= 400) {
    if (!quiet) toast(t('t.http', { code: resp.status }), true);
    return false;
  }
  const sub = S.parseSubscription(resp);
  if (!sub.servers.length) {
    if (!quiet) toast(t('t.empty'), true);
    return false;
  }
  st.sub = sub;
  st.updated = Date.now();
  store.set('sub', sub);
  store.set('updated', st.updated);
  if (st.selected !== 'auto' && !sub.servers.some(s => s.tag === st.selected)) {
    st.selected = 'auto';
    store.set('selected', 'auto');
  }
  renderHome();
  return true;
}

function setUrl(url) {
  st.url = url.trim();
  store.set('url', st.url);
}

$('w-go').onclick = async () => {
  const url = $('w-url').value.trim();
  if (!/^https?:\/\//i.test(url)) return toast(t('t.badurl'), true);
  $('w-go').disabled = true;
  $('w-go').textContent = t('w.loading');
  const ok = await loadSub(url);
  $('w-go').disabled = false;
  $('w-go').textContent = t('w.go');
  if (ok) { setUrl(url); go('home'); toast(t('t.ready', { servers: countServers(st.sub.servers.length) })); }
};
$('w-url').onkeydown = e => { if (e.key === 'Enter') $('w-go').click(); };
$('w-buy').onclick = () => openUrl(CFG.bot);

// ===== Подключение =====
function config() {
  return S.buildConfig(st.sub.servers, { mode: st.mode, selected: st.selected, ruDirect: st.ruDirect });
}

async function connect() {
  if (!st.sub || !st.sub.servers.length) return toast(t('t.nosub'), true);
  setConn('busy');
  try {
    const xr = S.buildXrayConfig(st.sub.servers);
    st.lastError = '';
    await invoke('connect', { config: JSON.stringify(config()), tun: st.mode === 'tun', xrayConfig: xr ? JSON.stringify(xr) : null, prompt: t('mac.prompt') });
    st.since = Date.now();
    setConn('on');
    setTimeout(refreshAutoNow, 2500);
    setTimeout(() => $('ping-all').click(), 3000);   // сразу измерить пинг
  } catch (e) {
    setConn('off');
    if (String(e) !== 'cancelled') {
      let err = String(e);
      if (st.mode === 'tun' && !isMac() && /access is denied|permission/i.test(err)) err += '\n\n' + t('err.admin');
      st.lastError = err;
      toast(t('t.connfail', { err }), true);
    }
  }
}
async function disconnect() {
  setConn('busy');
  try { await invoke('disconnect'); } catch (e) {}
  setConn('off');
}
function toggle() {
  if (st.conn === 'busy') return;
  st.conn === 'on' ? disconnect() : connect();
}
async function reconnect() {
  if (st.conn !== 'on') return;
  await connect();
}
$('power').onclick = toggle;

function setConn(c) {
  st.conn = c;
  $('power').className = 'orb ' + c;
  $('live').className = 'live' + (c === 'on' ? ' on' : '');
  if (c !== 'on') { $('timer').textContent = '00:00:00'; st.autoNow = ''; }
  renderConn();
  renderCurrent();
}
function renderConn() {
  const c = st.conn;
  $('state').textContent = t('state.' + c);
  $('state').className = 'state' + (c === 'on' ? ' on' : '');
  const title = t(c === 'on' ? 'power.off' : 'power.on');
  $('power').title = title;
  $('power').setAttribute('aria-label', title);
  if (c !== 'on') $('traffic').textContent = '↓ 0 ' + t('unit.b') + ' · ↑ 0 ' + t('unit.b');
}

// таймер, трафик, проверка что ядро живо
setInterval(() => {
  if (st.conn === 'on') {
    const s = Math.floor((Date.now() - st.since) / 1000);
    $('timer').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }
}, 1000);

setInterval(async () => {
  if (!T || st.conn === 'busy') return;
  let s;
  try { s = await invoke('status'); } catch (e) { return; }
  if (st.conn === 'on' && !s.running) {
    setConn('off');
    toast(t('t.dropped'), true);
  } else if (st.conn === 'off' && s.running) {
    st.since = Date.now();
    setConn('on');
  }
  if (st.conn === 'on') {
    try {
      const c = JSON.parse(await invoke('clash', { method: 'GET', path: '/connections' }));
      $('traffic').textContent = `↓ ${bytes(c.downloadTotal)} · ↑ ${bytes(c.uploadTotal)}`;
    } catch (e) {}
  }
}, 2000);

async function refreshAutoNow() {
  if (st.conn !== 'on' || st.selected !== 'auto') return;
  try {
    const a = JSON.parse(await invoke('clash', { method: 'GET', path: '/proxies/auto' }));
    st.autoNow = a.now || '';
    renderCurrent();
  } catch (e) {}
}
setInterval(refreshAutoNow, 30000);

// ===== Главная =====
function renderCurrent() {
  renderServers();
}

function renderMode() {
  document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === st.mode));
  $('mode-hint').textContent = st.mode === 'tun' ? t(isMac() ? 'hint.tun.mac' : 'hint.tun.win') : t('hint.proxy');
}
document.querySelectorAll('#mode button').forEach(b => {
  b.onclick = () => {
    if (st.mode === b.dataset.m) return;
    st.mode = b.dataset.m;
    store.set('mode', st.mode);
    renderMode();
    reconnect();
  };
});

function renderHome() {
  renderCurrent();
  renderMode();
  const sub = st.sub;
  if (!sub) return;
  let daysTxt = t('sub.unlimited'), until = '', ratio = 1, color = '';
  if (sub.expire) {
    const ms = sub.expire * 1000 - Date.now();
    const days = Math.max(0, Math.ceil(ms / 86400000));
    daysTxt = ms <= 0 ? t('sub.expired') : I.tp('days', days);
    color = ms <= 0 ? 'var(--bad)' : days <= 3 ? 'var(--warn)' : '';
    until = t('sub.until', { date: new Date(sub.expire * 1000).toLocaleDateString(I.locale()) });
    ratio = Math.min(1, days / 30);
  }
  // бессрочный ключ: продлевать нечего, кнопки «Продлить» прячем
  $('renew').hidden = $('mini-renew').hidden = !sub.expire;
  ['sub', 'mini'].forEach(p => {
    $(p + '-days').textContent = daysTxt;
    $(p + '-days').style.color = color;
    $(p + '-until').textContent = until;
    $(p + '-bar').style.width = '100%';
    $(p + '-bar').style.transform = `scaleX(${ratio})`;
  });
  const used = (sub.upload || 0) + (sub.download || 0);
  $('sub-traffic').textContent = sub.total ? t('sub.traffic', { used: bytes(used), total: bytes(sub.total) }) : t('sub.traffic.free');
  syncSwitches();
}
$('renew').onclick = () => openUrl(CFG.bot);
$('mini-renew').onclick = () => openUrl(CFG.bot);

// ===== Серверы =====
function pingClass(p) { return !p || p < 0 ? '' : p < 150 ? 'g' : p < 400 ? 'y' : 'r'; }
const pingTxt = p => p === -1 ? t('ping.none') : p ? t('ping.ms', { n: p }) : '—';
function renderServers() {
  const servers = (st.sub && st.sub.servers) || [];
  const autoSub = st.autoNow ? t('auto.now', { name: S.cleanName(st.autoNow) }) : t('auto.sub');
  // компактный список на экране «Подключение»
  const row = (tag, flag, name, sub, ping) => `
    <button class="item ${st.selected === tag ? 'on' : ''}" data-tag="${esc(tag)}">
      <span class="flag">${flag}</span>
      <span class="nm"><b>${esc(name)}</b><span>${esc(sub)}</span></span>
      <span class="ping ${pingClass(ping)}">${tag === 'auto' ? '' : pingTxt(ping)}</span>
      <span class="dot"></span>
    </button>`;
  $('home-list').innerHTML = `<div class="lh"><span class="cap">${t('srv.cap')}</span><button class="btn s" data-act="ping"${st.conn === 'on' ? '' : ' disabled'}>${t('btn.ping')}</button></div>`
    + row('auto', st.autoNow ? flagImg(st.autoNow) : BOLT, t('auto'), autoSub, 0)
    + servers.map(s => row(s.tag, flagImg(s.tag), S.cleanName(s.tag), S.isRussian(s.tag) ? t('srv.ru') : t('srv.abroad'), st.pings[s.tag])).join('');
  // таблица на экране «Серверы»
  const trow = s => `
    <button class="item ${st.selected === s.tag ? 'on' : ''}" data-tag="${esc(s.tag)}">
      <span class="flag">${flagImg(s.tag)}</span>
      <span class="nm"><b>${esc(S.cleanName(s.tag))}</b></span>
      <span class="proto">${esc(PROTO[s.type] || s.type)}</span>
      <span class="host">${esc(s.host)}</span>
      <span class="ping ${pingClass(st.pings[s.tag])}">${pingTxt(st.pings[s.tag])}</span>
      <span class="dot"></span>
    </button>`;
  const foreign = servers.filter(s => !S.isRussian(s.tag));
  const ru = servers.filter(s => S.isRussian(s.tag));
  $('srv-list').innerHTML = `<div class="th"><span></span><span>${t('th.server')}</span><span>${t('th.proto')}</span><span class="hh">${t('th.addr')}</span><span style="text-align:right">${t('th.ping')}</span><span></span></div>`
    + `<button class="item ${st.selected === 'auto' ? 'on' : ''}" data-tag="auto"><span class="flag">${BOLT}</span><span class="nm"><b>${t('auto')}</b></span><span class="proto">${t('auto.best')}</span><span class="host">${esc(autoSub)}</span><span class="ping"></span><span class="dot"></span></button>`
    + (foreign.length ? `<div class="grp">${t('grp.abroad')}</div>` + foreign.map(trow).join('') : '')
    + (ru.length ? `<div class="grp">${t('grp.ru')}</div>` + ru.map(trow).join('') : '');
  $('ping-note').hidden = st.conn === 'on';
  renderFacts();
  $('ping-all').disabled = st.conn !== 'on';
  const sk = (st.sub && st.sub.skipped) || [];
  $('skipped').hidden = !sk.length;
  $('skipped').textContent = sk.length ? t('skipped', { list: sk.join(', ') }) : '';
}
async function pickServer(e) {
  if (e.target.closest('[data-act="ping"]')) return $('ping-all').click();
  const it = e.target.closest('.item');
  if (!it) return;
  st.selected = it.dataset.tag;
  store.set('selected', st.selected);
  renderServers();
  if (st.conn === 'on') {
    try {
      await invoke('clash', { method: 'PUT', path: '/proxies/proxy', body: JSON.stringify({ name: st.selected }) });
      toast(t('t.switched'));
      setTimeout(refreshAutoNow, 1500);
    } catch (err) { toast(t('t.switchfail', { err }), true); }
  }
}
$('srv-list').onclick = pickServer;
const PROTO = { hysteria2: 'Hysteria2', vless: 'VLESS', vmess: 'VMess', trojan: 'Trojan', shadowsocks: 'Shadowsocks', tuic: 'TUIC' };
function renderFacts() {
  const tag = st.selected === 'auto' ? st.autoNow : st.selected;
  const srv = tag && st.sub ? st.sub.servers.find(s => s.tag === tag) : null;
  $('f-srv').innerHTML = srv ? flagImg(tag) + esc(S.cleanName(tag)) : st.selected === 'auto' ? BOLT + t('auto') : '—';
  $('f-proto').textContent = srv ? (PROTO[srv.type] || srv.type) : '—';
  const p = srv && st.conn === 'on' ? st.pings[tag] : 0;
  $('f-ping').textContent = pingTxt(p);
  $('f-ping').className = 'num ' + pingClass(p > 0 ? p : 0);
}
$('home-list').onclick = pickServer;
$('ping-all').onclick = async () => {
  if (st.conn !== 'on' || !st.sub) return;
  $('ping-all').disabled = true;
  await Promise.all(st.sub.servers.map(async s => {
    try {
      const r = JSON.parse(await invoke('clash', { method: 'GET',
        path: `/proxies/${encodeURIComponent(s.tag)}/delay?timeout=4000&url=${encodeURIComponent('https://www.gstatic.com/generate_204')}` }));
      st.pings[s.tag] = r.delay || -1;
    } catch (e) { st.pings[s.tag] = -1; }
    renderServers();
  }));
  $('ping-all').disabled = false;
  renderCurrent();
};

// ===== Тарифы и помощь =====
const handle = '@' + CFG.support.split('/').pop();
document.querySelectorAll('.plan').forEach(b => { b.onclick = () => openUrl(CFG.bot); });
$('pay-other').onclick = () => openUrl(CFG.support);
$('support').onclick = () => openUrl(CFG.support);
$('channel').onclick = () => openUrl((st.sub && st.sub.support) || CFG.channel);
$('handle').textContent = handle;
function renderStatic() {
  document.querySelectorAll('[data-per]').forEach(el => { el.textContent = t('plan.per', { price: el.dataset.per }); });
  $('pay-other').textContent = t('pay.btn', { handle });
}

// ===== Настройки =====
function syncSwitches() {
  document.querySelectorAll('.sw').forEach(s => { const on = !!st[s.dataset.k]; s.classList.toggle('on', on); s.setAttribute('aria-pressed', on); });
}
function renderSettings() {
  $('s-url').value = st.url;
  syncSwitches();
  $('s-updated').textContent = st.updated ? t('set.updated', { date: new Date(st.updated).toLocaleString(I.locale()) }) : '';
  const sel = $('s-lang');
  sel.innerHTML = `<option value="auto">${t('set.lang.auto')}</option>` + I.LANGS.map(l => `<option value="${l}">${window.LYDE_LOCALES[l]['lang.name']}</option>`).join('');
  sel.value = st.lang;
  $('s-log').textContent = t($('log').hidden ? 'set.show' : 'set.hide');
  $('s-diag').textContent = t($('diag').hidden ? 'set.show' : 'set.hide');
}
document.querySelectorAll('.sw').forEach(s => {
  s.onclick = () => {
    const k = s.dataset.k;
    st[k] = !st[k];
    store.set(k, st[k]);
    syncSwitches();
    if (k === 'ruDirect') { toast(t(st.ruDirect ? 't.ru.on' : 't.ru.off')); reconnect(); }
  };
});
$('s-save').onclick = async () => {
  const url = $('s-url').value.trim();
  if (!/^https?:\/\//i.test(url)) return toast(t('t.badurl'), true);
  if (await loadSub(url)) { setUrl(url); renderSettings(); toast(t('t.saved')); reconnect(); }
};
$('q-refresh').onclick = () => $('s-refresh').click();
$('q-support').onclick = () => openUrl(CFG.support);
$('s-refresh').onclick = async () => {
  if (await loadSub(st.url)) { renderSettings(); toast(t('t.updated', { servers: countServers(st.sub.servers.length) })); }
};
$('s-log').onclick = async () => {
  const l = $('log');
  if (!l.hidden) { l.hidden = true; renderSettings(); return; }
  try { l.textContent = (await invoke('core_log')).trim() || t('log.empty'); } catch (e) { l.textContent = String(e); }
  l.hidden = false;
  renderSettings();
};
// Диагностика: конфиг ядра (секреты замаскированы) + последняя ошибка + журнал ядра
$('s-diag').onclick = async () => {
  const d = $('diag');
  if (!d.hidden) { d.hidden = true; renderSettings(); return; }
  const parts = [];
  if (st.lastError) parts.push('# ' + t('diag.err') + '\n' + st.lastError);
  if (st.sub && st.sub.servers.length) {
    parts.push('# ' + t('diag.sb') + '\n' + JSON.stringify(S.maskSecrets(config()), null, 2));
    const xr = S.buildXrayConfig(st.sub.servers);
    if (xr) parts.push('# ' + t('diag.xray') + '\n' + JSON.stringify(S.maskSecrets(xr), null, 2));
  }
  try { parts.push('# ' + t('diag.log') + '\n' + ((await invoke('core_log')).trim() || t('diag.empty'))); } catch (e) { parts.push('# ' + t('diag.log') + '\n' + e); }
  d.textContent = parts.join('\n\n');
  d.hidden = false;
  renderSettings();
};
$('s-reset').onclick = async () => {
  await disconnect();
  ['url', 'sub', 'updated', 'selected'].forEach(store.del);
  st.url = ''; st.sub = null; st.selected = 'auto';
  $('w-url').value = '';
  go('welcome');
};
$('s-lang').onchange = e => {
  st.lang = e.target.value;
  store.set('lang', st.lang);
  applyLang();
};

// ===== Язык =====
async function applyLang() {
  I.setLang(st.lang);
  I.apply();
  renderStatic();
  renderConn();
  renderMode();
  if (st.sub) renderHome(); else renderServers();
  renderSettings();
  const v = await appVersion();
  $('about').textContent = t('set.about', { version: v });
  invoke('set_labels', { show: t('tray.show'), toggle: t('tray.toggle'), quit: t('tray.quit'), tooltip: 'lyde' }).catch(() => {});
}
async function appVersion() {
  try { return T && T.app ? await T.app.getVersion() : ''; } catch (e) { return ''; }
}

// ===== Миграция со старого приложения tide: берём ссылку подписки из его хранилища =====
async function migrateLegacy() {
  if (!T || store.get('migrated', false)) return;
  store.set('migrated', true);
  try {
    const old = await invoke('legacy_store');
    const url = old.url ? JSON.parse(old.url) : '';
    if (/^https?:\/\//i.test(url) && await loadSub(url, true)) {
      setUrl(url);
      if (old.autoConnect === 'true') { st.autoConnect = true; store.set('autoConnect', true); }
    }
  } catch (e) {}
}

// ===== Запуск =====
let platform = '';
const isMac = () => platform === 'macos';

(async function init() {
  try { platform = await invoke('platform'); } catch (e) {}
  if (isMac()) document.body.classList.add('mac');
  await applyLang();
  if (T) T.event.listen('tray-toggle', toggle);
  setConn('off');
  if (!st.url || !st.sub) await migrateLegacy();
  if (!st.url || !st.sub) { go('welcome'); return; }
  go('home');
  renderHome();
  try {
    const s = await invoke('status');
    if (s.running) { st.since = Date.now(); setConn('on'); }
  } catch (e) {}
  const stale = Date.now() - st.updated > (st.sub.updateHours || 12) * 3600000;
  if (stale) await loadSub(st.url, true);
  setInterval(() => loadSub(st.url, true), (st.sub.updateHours || 12) * 3600000);
  if (st.autoConnect && st.conn === 'off') connect();
})();
