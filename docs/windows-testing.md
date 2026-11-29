# Windows verification

Checked in CI on a Windows runner: tests, installer build, packaged-app smoke test (the island loads and opens), and the media helper starts and prints its first status line.

Still needs a person on a real Windows 10 or 11 PC:

1. Install and launch. The pill appears top-center, above other windows, with no taskbar button.
2. Clicking the desktop around the pill still works (click-through).
3. Play music in Spotify or a browser: title and artist show on the pill and in Now Playing; play/pause, next and previous work.
4. System tab: CPU and memory move. GPU shows on NVIDIA PCs. CPU temperature may show a dash, since many PCs do not expose it to Windows.
5. Timer runs while the island is closed and shows on the pill.
6. Settings: themes switch, Start with Windows toggles, Quit works. The tray icon also quits.
7. Multiple monitors and display scaling: the pill centers on the primary display.
