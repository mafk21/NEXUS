# Windows verification

Checked in CI on a Windows runner: tests, installer build, packaged-app smoke test (the island loads and opens), and that the media, audio and notification helpers compile and start.

Still needs a person on a real Windows 10 or 11 PC:

1. Install and launch. The pill appears top-center, above other windows, with no taskbar button. Clicking the desktop around the pill still works.
2. Play music: art, title and artist show; play/pause, next and previous work.
3. Volume chip matches the system volume. Scrolling on the pill changes it, clicking the chip mutes.
4. Notifications: trigger a Windows toast (for example a message app). It should slide across the pill and appear in the list. Windows may refuse notification access to apps without a package identity; in that case the Notifications tab and Settings say so.
5. System tab: CPU and memory move. GPU shows on NVIDIA PCs. CPU temperature may show a dash on PCs that do not expose it.
6. Game overlay: turn it on in Settings or press Ctrl+Alt+O. With PresentMon in `%APPDATA%\NEXUS\tools`, FPS should follow a running game. Check it over a borderless game.
7. Quick launch opens an app, a folder and a link. Network shows a ping.
8. Timer, notes, calculator, themes, Start with Windows, and Quit (also from the tray icon).
9. Multiple monitors and display scaling: the pill and overlay use the primary display.
