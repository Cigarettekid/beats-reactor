# Beats Reactor implementation record

| Phase | Implementation and verification |
|---|---|
| Bootstrap | Read specification and inspected the reference. Windows x64, Node 24.19, npm 11.17, .NET 8 runtime without SDK, Windows Framework64 compiler present. Empty source tree, no Git metadata. |
| Visual | 437 standard plates, beveled instancing, original atlas, three motion modes and deterministic preview implemented. Layout/motion tests passed. First screenshot review led to added directional shadows, uneven steel finish and stronger serial markings. |
| Capture | Native x64 helper compiled. Fixed a collection IID using the installed Windows SDK header. Six frequencies at three sample rates passed, including onset and release checks. Real local 1 kHz playback produced 100 mid-dominant frames on the 48 kHz headset. |
| Desktop | Portable app opened with live capture, second launch opened settings, isolated renderer and restart persistence passed. Tray hide/show/quit callbacks, pause, all quality tiers, three endpoint transitions, forced helper failure/restart and helper exit passed. |
| Distribution | Unsigned x64 portable build produced. Clean npm install, type check, seven JS/TS tests, native DSP tests and packaged smoke passed. Ten actual widget screenshots and a portable ZIP delivered. Remaining hardware and human checks are listed below. |

## Decisions

Use Electron main for desktop state and process ownership, a sandboxed preload bridge, React settings, Vite local bundles and an instanced Three.js widget. Keep the file origin offline. A separate x64 C# console program uses the Windows-provided .NET Framework 4.x runtime and documented Core Audio COM interfaces. This avoids a second runtime download on this SDK-less machine. Local pipe closure ends the helper. Build a portable Windows folder with Electron Packager and the helper beside the app archive. Use deterministic procedural markings, studio reflections and rigid transforms. The reference stays outside distribution.

## Windows acceptance checklist

| Check | Status and procedure |
|---|---|
| Local player baseline | Passed with the packaged helper and generated WAV. Run the loopback test from the README with other audio stopped. |
| Widget placement and input | Passed at 100% scale on one monitor. The work-area bounds had 14 logical pixels of left and bottom margin. Native WindowFromPoint hit the widget when unlocked and the underlying window when locked. The topmost extended window style was present in both cases. |
| Tray recovery and persistence | Passed programmatically through the packaged menu commands. Hide/show and quit worked. Starting a second instance opened settings. Saved mapping and size survived restart. A human can additionally test opening the notification overflow and dragging the unlocked widget with a mouse. |
| Device choice and helper lifetime | Passed selection of all three endpoints, automatic restart after a forced helper exit, and child exit on tray quit. The WAV and latency checks used the default headset. |
| QQ Music, Spotify, NetEase playback | Not exercised. QQ Music and Spotify were absent from the running-app and Start-menu checks. On a machine with each player, select live audio, play ordinary shared-mode content and compare bass/treble response and pause recovery. |
| Hot-plug and Windows default changes | Manual hardware check pending. With Follow default output enabled, play a local file, change the Windows default, then unplug and reconnect a headset. Check the displayed name, rate, silence during transition and resumed activity. Repeat with a pinned endpoint. |
| Mute and sleep/resume | Silent PCM and capture pause were tested. A physical mute/unmute cycle and system suspend/resume remain pending. Verify return to neutral and renewed capture after waking. |
| Multiple displays, DPI, taskbar changes | Negative-coordinate placement and clamping passed unit tests. Move the widget between displays with different scale factors, change taskbar position and disconnect the selected display. Confirm the entire deck remains in the surviving work area. |
| Login startup | Implemented for packaged use. In a disposable Windows user profile, enable it, sign out and back in, verify quiet startup and one tray icon, then turn it off. This session left the user's login settings untouched. |
| Other systems and artistic review | Test a clean Windows 10 x64 machine and a low-power GPU. Compare the ten local screenshots with the art reference, review the three mappings with music, and check mouse dragging, focus and occlusion during ordinary desktop use. |

The output is a portable distribution. Windows 10, SmartScreen on a downloaded copy, long-duration resource use and physical display/audio presentation latency remain unverified. Exclusive playback, protected audio, secure desktops and exclusive full-screen overlays depend on Windows and the device driver.
