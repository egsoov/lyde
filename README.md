<p align="center"><img src="docs/logo.svg" width="88" alt="lyde"></p>

<h1 align="center">lyde</h1>

<p align="center">
  Приложение VPN-сервиса <a href="https://lyde.cc">lyde</a> для macOS и Windows.<br>
  Одна кнопка, серверы в Финляндии, Германии, Польше и России.
</p>

<p align="center">
  <a href="../../releases/latest"><b>Скачать</b></a> ·
  <a href="https://lyde.cc">Сайт</a> ·
  <a href="https://t.me/lyde_vpn_bot">Купить подписку</a> ·
  <a href="https://t.me/lyde_vpn">Канал</a> ·
  <a href="https://t.me/lydevpn_buy">Поддержка</a> ·
  <a href="README.en.md">English</a>
</p>

<p align="center"><img src="docs/screen-home-dark.jpg" alt="Экран подключения" width="820"></p>

## Скачать

| Система | Файл в [последнем релизе](../../releases/latest) |
|---|---|
| Windows 10/11 | `lyde_…_x64-setup.exe` |
| Mac на Apple Silicon (M1 и новее) | `lyde_…_aarch64.dmg` |
| Mac на Intel | `lyde_…_x64.dmg` |

Приложение пока не подписано платным сертификатом, поэтому система один раз предупредит:

- **Windows:** в окне «Система Windows защитила ваш компьютер» нажмите «Подробнее», затем «Выполнить в любом случае».
- **macOS:** откройте «Программы», нажмите на lyde правой кнопкой, выберите «Открыть» и ещё раз «Открыть».

На телефоне та же ссылка подписки работает в приложении Happ (iPhone и Android).

## Как начать

1. Купите подписку в боте [@lyde_vpn_bot](https://t.me/lyde_vpn_bot): он пришлёт ссылку подписки. Оплата картой или криптой через [поддержку](https://t.me/lydevpn_buy).
2. Установите lyde и вставьте ссылку на первом экране.
3. Нажмите на большой круг. Когда вода в нём поднимется, VPN работает.

## Что умеет

- **Подключение одной кнопкой.** Таймер, трафик, сервер, протокол и пинг всегда на виду.
- **«Авто»** сам выбирает самый быстрый зарубежный сервер.
- **Два режима.** «Прокси» работает без пароля и подходит для браузера и Telegram. «Весь трафик» пропускает через VPN всё, включая игры.
- **Российские сайты напрямую.** Банки, Госуслуги и маркетплейсы идут мимо VPN.
- **Протоколы.** Hysteria2, VLESS (в том числе Reality, WebSocket, gRPC и xhttp за Cloudflare CDN), VMess, Trojan, Shadowsocks, TUIC.
- **Флаги стран** определяются по названию сервера из подписки, новые серверы после обновления подписки получают флаги сами.
- **Русский, английский, французский.** Язык по системе, переключается в настройках.
- **Светлая и тёмная тема** по системе.
- **Диагностика.** Конфиг ядра с замаскированными ключами и журнал, чтобы быстро понять, почему не подключается.
- Значок в трее, автоподключение, автообновление подписки.

<p align="center"><img src="docs/screen-servers-light.jpg" alt="Список серверов, светлая тема" width="820"></p>

## Как это устроено

Интерфейс на HTML/CSS/JS (`ui/`), системная часть на Rust и [Tauri 2](https://tauri.app) (`src-tauri/`).
Подключением занимается ядро [sing-box](https://github.com/SagerNet/sing-box); серверы с транспортом xhttp
обслуживает [Xray-core](https://github.com/XTLS/Xray-core): он поднимает локальный SOCKS, к которому подключается sing-box.

```
ui/            интерфейс, разбор подписки (sub.js), флаги, локализация (locales/)
ui/config.js   все внешние ссылки: сайт, бот, канал, поддержка
src-tauri/     Tauri, запуск ядер, трей
scripts/       загрузка ядер, генерация иконок
test/          тесты разбора ссылок и локализации
```

## Для разработчиков

```bash
npm install
npm test                  # разбор ссылок, флаги, локализация
bash build-mac.sh         # собрать и поставить на Mac одной командой
```

- **Собрать через GitHub:** вкладка Actions → build → Run workflow.
- **Выпустить версию:** Releases → Draft a new release, тег вида `v1.1.0`, Publish. Установщики для Windows и Mac соберутся и прикрепятся к релизу сами. Секреты для сборки не нужны.
- **Сменить бота или канал:** одна строка в `ui/config.js`.
- **Перегенерировать иконки:** `pip install pillow && python3 scripts/make-icons.py`.

## Лицензии сторонних компонентов

- sing-box: GPL-3.0
- Xray-core: MPL-2.0
- Флаги: [circle-flags](https://github.com/HatScripts/circle-flags), MIT (`ui/flags/LICENSE.md`)
- Шрифты Unbounded, Geologica, IBM Plex Mono: SIL OFL 1.1 (`ui/fonts/LICENSE.md`)
