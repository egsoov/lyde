<p align="center"><img src="docs/logo.svg" width="88" alt="lyde"></p>

<h1 align="center">lyde</h1>

<p align="center">
  Desktop app for the <a href="https://lyde.cc">lyde</a> VPN service on macOS and Windows.<br>
  One button, servers in Finland, Germany, Poland and Russia.
</p>

<p align="center">
  <a href="../../releases/latest"><b>Download</b></a> ·
  <a href="https://lyde.cc">Website</a> ·
  <a href="https://t.me/lyde_vpn_bot">Buy a subscription</a> ·
  <a href="https://t.me/lyde_vpn">Channel</a> ·
  <a href="https://t.me/lydevpn_buy">Support</a> ·
  <a href="README.md">Русский</a>
</p>

<p align="center"><img src="docs/screen-home-dark.jpg" alt="Connection screen" width="820"></p>

## Download

| System | File in the [latest release](../../releases/latest) |
|---|---|
| Windows 10/11 | `lyde_…_x64-setup.exe` |
| Mac with Apple Silicon (M1 and newer) | `lyde_…_aarch64.dmg` |
| Mac with Intel | `lyde_…_x64.dmg` |

The app is not signed with a paid certificate yet, so the system warns once:

- **Windows:** in “Windows protected your PC” click “More info”, then “Run anyway”.
- **macOS:** open Applications, right-click lyde, choose “Open”, then “Open” again.

On iPhone and Android the same subscription link works in the Happ app.

## Getting started

1. Buy a subscription in the bot [@lyde_vpn_bot](https://t.me/lyde_vpn_bot): it sends you a subscription link. Card or crypto payments go through [support](https://t.me/lydevpn_buy).
2. Install lyde and paste the link on the first screen.
3. Press the big circle. When the water in it rises, the VPN is on.

## Features

- **One-button connection** with timer, traffic, server, protocol and ping always visible.
- **Auto** picks the fastest server abroad.
- **Two modes.** Proxy needs no password and suits browsers and Telegram. All traffic sends everything through the VPN, games included.
- **Russian websites direct.** Banks and government services bypass the VPN.
- **Protocols.** Hysteria2, VLESS (including Reality, WebSocket, gRPC and xhttp behind Cloudflare CDN), VMess, Trojan, Shadowsocks, TUIC.
- **Country flags** are detected from server names; new servers get flags automatically after a subscription refresh.
- **Russian, English, French.** Follows the system language, switchable in settings.
- **Light and dark theme** following the system.
- **Diagnostics.** Core config with masked keys and a log, to see quickly why a connection fails.

<p align="center"><img src="docs/screen-servers-light.jpg" alt="Server list, light theme" width="820"></p>

## How it works

The UI is HTML/CSS/JS (`ui/`), the system part is Rust and [Tauri 2](https://tauri.app) (`src-tauri/`).
Connections are handled by the [sing-box](https://github.com/SagerNet/sing-box) core; servers with the xhttp transport
are served by [Xray-core](https://github.com/XTLS/Xray-core), which exposes a local SOCKS that sing-box connects to.

## Development

```bash
npm install
npm test
bash build-mac.sh
```

- **Build on GitHub:** Actions → build → Run workflow.
- **Release:** Releases → Draft a new release, tag like `v1.1.0`, Publish. Windows and Mac installers are built and attached automatically. No secrets are needed.
- **Change the bot or channel:** one line in `ui/config.js`.

## Third-party licenses

sing-box: GPL-3.0 · Xray-core: MPL-2.0 · circle-flags: MIT · Unbounded, Geologica, IBM Plex Mono: SIL OFL 1.1
