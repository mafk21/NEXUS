<div align="center">
  <img src="assets/icon.png" width="96" alt="NEXUS icon">
  <h1>NEXUS</h1>
  <p><strong>A dynamic island for your Windows desktop.</strong></p>
</div>

> **Status: work in progress.** The island has been built and its interface and logic are tested, but it has not yet been run on a real Windows PC. The Windows-only parts (media session, volume, notifications, GPU and temperature readings, FPS, start with Windows) need hands-on testing.

NEXUS sits at the top of your screen as a small pill. It shows what is playing, the time and your battery. Click it and it springs open into a hub.

## What it does

- **Island pill:** album art, track title with a live equalizer, clock, volume, battery, and a running timer. Scroll on the pill to change the volume, click the volume chip to mute. Click-through everywhere except the pill itself.
- **Notifications:** new Windows notifications slide across the pill, and the last 20 are listed in the hub.
- **Now Playing:** real album art, title, artist, progress, previous, play/pause, next. Reads the Windows media session, so it works with Spotify, browsers and other players.
- **System:** CPU, memory, GPU load, temperatures, battery, uptime. A sensor Windows does not report shows a dash, never an invented number.
- **Timer, Notes, Calendar, Calculator, Quick launch** (your apps, folders and https links), **Network** (ping, average, packet loss).
- **Game overlay:** FPS, 1% low, frame graph, GPU and CPU in a screen corner. Three layouts, toggle with Ctrl+Alt+O. FPS needs [PresentMon](https://github.com/GameTechDev/PresentMon) (free, not bundled): put its .exe in `%APPDATA%\NEXUS\tools`. Without it the overlay still shows GPU and CPU. It shows over windowed and borderless games, not exclusive fullscreen.
- **Three themes** (Amber, Frost, Orchid), start with Windows, tray icon to quit.

## Not built

Taskbar replacement, more widgets beyond these nine.

## Develop

Node.js 22.12 or newer.

```bash
npm ci
npm test
npm run dev          # browser preview with simulated music and system data
npm run dev:desktop  # the real Electron island
npm run dist:win     # Windows installer (run on Windows)
```

The browser preview simulates a player and system readings so the interface can be built anywhere. See [Windows verification](docs/windows-testing.md) for what still has to be checked on a real PC.

## License

Source-available, personal use only. See [LICENSE](LICENSE).
