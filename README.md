# Beats Reactor

A Windows desktop audio visualizer built as a miniature steel platform. Its 437 independently moving plates follow the sound playing through a selected Windows output. The widget starts at the lower left, with a transparent background, click-through enabled and no visible controls.

![The steel platform responding to a mixed synthetic preview](docs/screenshots/400-mixed-dark.png)

## Run the portable application

The [user manual](docs/User%20Manual.txt) covers prerequisites, first launch, tray controls and troubleshooting. A copy ships beside the executable.

Extract `release/Beats-Reactor-1.3.0-win-x64.zip`, or copy the entire `release/1.3.0/Beats Reactor-win32-x64` directory to a writable location and double-click **Beats Reactor.exe**. Keep its resources and DLLs alongside it. The portable distribution uses the Windows .NET Framework 4.x runtime for its x64 helper. The tested machine has Framework 4.8.1. The binary is unsigned and Windows SmartScreen may prompt on first launch.

Play audio through your usual output. Right-click the circular grid icon in the notification area, including its overflow menu, to open **Settings**. Double-clicking the icon or launching the executable again also opens settings. Select **Follow default output** to follow the multimedia render endpoint or choose a specific device. The diagnostics show the endpoint name, sample rate, band activity and frame rates.

Use the tray to pause, hide, resize, change monitors, unlock dragging, reset defaults or quit. Hiding the widget stops capture. The settings window can be closed independently. The optional synthetic sources are labeled in the settings source selector and last only for the current session. Select **Live system audio** to return to playback.

## Build from source

Use Windows x64, Node 24.12 or later in the 24.x line, npm and the Windows Framework64 v4 C# compiler. A clean installation was tested with Node 24.19.0 and npm 11.17.0. Run in PowerShell from the repository root.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

The first dependency installation and Electron binary download require Internet access. The built application runs locally. There is no development web server. After changing source, rebuild and relaunch. Configuration is stored in Electron's per-user application data directory, normally `%APPDATA%\Beats Reactor\settings.json`.

```powershell
npm.cmd test
npm.cmd run package
node scripts/loopback-test.mjs "release/1.3.0/Beats Reactor-win32-x64/resources/AudioCapture.exe"
node scripts/smoke.mjs
```

The loopback test plays a short 1 kHz WAV through the default device. The packaged smoke test opens a temporary profile, captures screenshots, plays four short tones, switches the application's capture endpoint and terminates its own helper once to exercise recovery. Run these in an interactive Windows session with the default output audible and other playback stopped. To recreate the ZIP, run `tar.exe -a -c -f release/Beats-Reactor-1.3.0-win-x64.zip -C release/1.3.0 'Beats Reactor-win32-x64'` after packaging. Packaging regenerates `release/1.3.0/Beats Reactor-win32-x64`. Keep personal files outside that generated directory.

## Troubleshooting

- **Widget is hard to find.** Use the tray's **Show widget**, **Reposition on monitor** or **Reset defaults**. Unlock click-through before dragging. The selected display uses Windows work-area coordinates in logical pixels.
- **No movement.** Choose live audio, clear pause, check the selected playback device and look at the six bands. Try **Reconnect** after reconnecting a headset or after a capture failure. Lower the noise gate or increase sensitivity for quiet playback. System mute, per-player routing, exclusive playback and protected streams can affect capture. Notifications and games on the selected output contribute to the same mix.
- **Rendering costs too much.** Use low detail, the 30 FPS cap or a smaller widget. The idle setting skips unchanged draws. Secure desktops and exclusive full-screen applications control their own composition.
- **Launch on login.** Enable this setting from the packaged application after moving its directory into its intended location. Disable it there before removing the portable folder.
- **Renderer or helper will not start.** Check that WebGL2 works with the current display driver and that `resources/AudioCapture.exe` accompanies the executable. Run `build\AudioCapture.exe --list` after a source build to test endpoint enumeration independently.

[Architecture and IPC](docs/architecture.md) · [Phase record and Windows acceptance](docs/implementation.md) · [Performance and verification report](docs/verification.md)
