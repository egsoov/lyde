// Тесты разбора ссылок. Все uuid, пароли и домены выдуманные (example.test).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../ui/sub.js');

const ID = '11111111-2222-3333-4444-555555555555';

test('vless + ws + tls за Cloudflare', () => {
  const r = S.parseUri(`vless://${ID}@de-cdn.example.test:443?type=ws&security=tls&host=de-cdn.example.test&sni=de-cdn.example.test&path=%2Fws%3Fed%3D2560&alpn=h2%2Chttp%2F1.1&fp=chrome&encryption=none#DE`);
  const o = r.out;
  assert.equal(o.type, 'vless');
  assert.equal(o.server, 'de-cdn.example.test');           // домен, не IP
  assert.equal(o.server_port, 443);
  assert.equal(o.uuid, ID);
  assert.equal(o.tls.server_name, 'de-cdn.example.test');
  assert.deepEqual(o.tls.alpn, ['http/1.1']);              // h2 для ws убирается
  assert.deepEqual(o.tls.utls, { enabled: true, fingerprint: 'chrome' });
  assert.equal(o.transport.type, 'ws');
  assert.equal(o.transport.path, '/ws');                    // %2F декодирован, ?ed убран из path
  assert.equal(o.transport.max_early_data, 2560);
  assert.equal(o.transport.early_data_header_name, 'Sec-WebSocket-Protocol');
  assert.deepEqual(o.transport.headers, { Host: 'de-cdn.example.test' });
});

test('ws: sni берётся из host, если sni нет; порты CDN', () => {
  for (const port of [443, 2053, 2083, 2087, 2096, 8443]) {
    const o = S.parseUri(`vless://${ID}@104.16.0.1:${port}?type=ws&security=tls&host=pl-cdn.example.test&path=%2F#PL`).out;
    assert.equal(o.server_port, port);
    assert.equal(o.tls.server_name, 'pl-cdn.example.test');
    assert.equal(o.transport.headers.Host, 'pl-cdn.example.test');
  }
});

test('ws: path с другими параметрами сохраняет их, allowInsecure', () => {
  const o = S.parseUri(`vless://${ID}@a.example.test:443?type=ws&security=tls&path=%2Fp%3Fx%3D1%26ed%3D1024&allowInsecure=1#X`).out;
  assert.equal(o.transport.path, '/p?x=1');
  assert.equal(o.transport.max_early_data, 1024);
  assert.equal(o.tls.insecure, true);
});

test('vless + grpc + tls', () => {
  const o = S.parseUri(`vless://${ID}@fi-cdn.example.test:443?type=grpc&security=tls&serviceName=svc-name&mode=multi&sni=fi-cdn.example.test&alpn=h2&fp=firefox#FI`).out;
  assert.equal(o.transport.type, 'grpc');
  assert.equal(o.transport.service_name, 'svc-name');
  assert.deepEqual(o.tls.alpn, ['h2']);                     // для grpc h2 остаётся
  assert.equal(o.tls.utls.fingerprint, 'firefox');
});

test('vless + xhttp + tls уходит в Xray, sing-box получает SOCKS', () => {
  const link = `vless://${ID}@de-cdn.example.test:443?type=xhttp&security=tls&host=de-cdn.example.test&sni=de-cdn.example.test&path=%2Fxh&mode=packet-up&alpn=h2&fp=chrome&extra=%7B%22xPaddingBytes%22%3A%22100-1000%22%7D#DE%20xhttp`;
  const sub = S.parseSubscription({ body: link });
  assert.equal(sub.servers.length, 1);
  assert.equal(sub.skipped.length, 0);
  const s = sub.servers[0];
  assert.equal(s.out.type, 'socks');
  assert.equal(s.out.server, '127.0.0.1');
  assert.equal(s.out.server_port, s.xray.port);
  const x = S.buildXrayConfig(sub.servers);
  const ob = x.outbounds[0];
  assert.equal(ob.protocol, 'vless');
  assert.equal(ob.settings.vnext[0].address, 'de-cdn.example.test');
  assert.equal(ob.settings.vnext[0].port, 443);
  assert.equal(ob.settings.vnext[0].users[0].id, ID);
  assert.equal(ob.streamSettings.network, 'xhttp');
  assert.equal(ob.streamSettings.security, 'tls');
  assert.equal(ob.streamSettings.tlsSettings.serverName, 'de-cdn.example.test');
  assert.deepEqual(ob.streamSettings.tlsSettings.alpn, ['h2']);
  assert.equal(ob.streamSettings.xhttpSettings.path, '/xh');
  assert.equal(ob.streamSettings.xhttpSettings.host, 'de-cdn.example.test');
  assert.equal(ob.streamSettings.xhttpSettings.mode, 'packet-up');
  assert.deepEqual(ob.streamSettings.xhttpSettings.extra, { xPaddingBytes: '100-1000' });
  assert.equal(x.inbounds[0].port, s.xray.port);
  // в конфиге sing-box трафик самого Xray идёт мимо туннеля
  const cfg = S.buildConfig(sub.servers, { mode: 'tun' });
  assert.deepEqual(cfg.route.rules[0].process_name, ['xray', 'xray.exe']);
  assert.equal(cfg.route.rules[0].outbound, 'direct');
});

test('без xhttp Xray не нужен', () => {
  const sub = S.parseSubscription({ body: `vless://${ID}@a.example.test:443?type=ws&security=tls#A` });
  assert.equal(S.buildXrayConfig(sub.servers), null);
  assert.ok(!S.buildConfig(sub.servers, { mode: 'proxy' }).route.rules.some(r => r.process_name));
});

test('vless + reality (tcp, vision)', () => {
  const o = S.parseUri(`vless://${ID}@nl.example.test:443?type=tcp&security=reality&sni=www.example.test&fp=chrome&pbk=PUBKEYexample&sid=ab12&flow=xtls-rprx-vision#NL`).out;
  assert.equal(o.flow, 'xtls-rprx-vision');
  assert.equal(o.transport, undefined);
  assert.deepEqual(o.tls.reality, { enabled: true, public_key: 'PUBKEYexample', short_id: 'ab12' });
  assert.equal(o.tls.server_name, 'www.example.test');
});

test('hysteria2 со всеми параметрами', () => {
  const o = S.parseUri('hysteria2://pass-example@pl.example.test:8443?sni=pl.example.test&insecure=1&obfs=salamander&obfs-password=obfs-example&mport=20000-30000&alpn=h3#PL').out;
  assert.equal(o.type, 'hysteria2');
  assert.equal(o.password, 'pass-example');
  assert.equal(o.server_port, 8443);
  assert.equal(o.tls.server_name, 'pl.example.test');
  assert.equal(o.tls.insecure, true);
  assert.deepEqual(o.tls.alpn, ['h3']);
  assert.deepEqual(o.obfs, { type: 'salamander', password: 'obfs-example' });
  assert.deepEqual(o.server_ports, ['20000:30000']);
});

test('итоговый конфиг ядра валиден: теги, selector, DNS не уходит в петлю', () => {
  const body = [
    `vless://${ID}@de-cdn.example.test:443?type=ws&security=tls&host=de-cdn.example.test&path=%2Fws#DE`,
    'hysteria2://pass-example@fi.example.test:443?sni=fi.example.test#FI',
  ].join('\n');
  const sub = S.parseSubscription({ body });
  const cfg = S.buildConfig(sub.servers, { mode: 'tun', selected: 'DE', ruDirect: true });
  const tags = cfg.outbounds.map(o => o.tag);
  assert.equal(new Set(tags).size, tags.length);
  assert.equal(cfg.outbounds.find(o => o.tag === 'proxy').default, 'DE');
  // адреса серверов резолвятся локально, не через туннель
  assert.deepEqual(cfg.dns.rules[0], { outbound: 'any', server: 'local' });
  JSON.parse(JSON.stringify(cfg));
});

test('секреты маскируются', () => {
  const sub = S.parseSubscription({ body: `vless://${ID}@a.example.test:443?type=ws&security=tls#A\nhysteria2://pass-example@b.example.test:443#B` });
  const text = JSON.stringify(S.maskSecrets(S.buildConfig(sub.servers, { mode: 'proxy' })));
  assert.ok(!text.includes(ID));
  assert.ok(!text.includes('pass-example'));
  assert.ok(text.includes('1111…'));
});
