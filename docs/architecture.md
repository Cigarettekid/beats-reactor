# Architecture and IPC

## Rendering

The widget and settings load separate static Vite bundles. Only the settings window mounts React. Three.js renders a fixed orthographic camera pitched 45 degrees and aligned squarely with the grid. The circular Cartesian mask produces 293, 437 or 777 plates. Standard detail has 34 painted tops (7.8%). Deterministic per-cell seeds control paint, wear variants and steel tone independently of audio.

Each channel has a translated steel stem and a chamfered cap with a countersunk bore. Two moving instance batches share the grid. Seeded albedo, packed occlusion/roughness/metalness, and normal atlases distinguish bare steel, intact paint and exposed wear. A local reflection probe samples workshop panels and a dark surround. The stationary perimeter uses staggered, beveled steel sectors and instanced fasteners. Neighbor heights modulate contact shading on all tiers. Standard and High also cast shadow maps. The camera looks down at 45 degrees with zero roll. Quality changes dispose the scene, shadow target, textures and probe.

Normalized radius or horizontal position selects a fractional logarithmic bin. The ripple mode adds an outward pulse driven by detected onsets. A time-based exponential response limits acceleration visually and makes bass heavier than treble. The widget uses local frame arrival times for freshness. Frames older than 240 ms drive a return to rest. Reduced motion scales travel to one quarter.

## Capture and DSP

The C# companion opens an active render endpoint through Windows Core Audio in shared loopback mode. It reads the mix format directly, handles interleaved float32 and 8/16/24/32-bit PCM, averages channels and resets the analysis ring on discontinuity. It polls queued packets and checks the default multimedia endpoint and active device list about every two seconds. Quiet endpoints can stop delivering packets. The helper advances its analysis window with zero samples during that interval. No raw samples leave the helper.

The overlapping Hann FFT uses 2,048 samples at 44.1 and 48 kHz. The window doubles at higher sample rates to retain at least two 20 ms hops. Window-scaled spectral power is averaged over each frequency interval before compression. Empty low-frequency buckets interpolate neighboring resolved bands. A linear RMS gate suppresses quiet noise. A slow adaptive reference, separate attack and release envelopes, and low-frequency flux with a 160 ms refractory interval drive motion. Band boundaries in Hz are 20, 60, 250, 500, 2000, 6000 and 20000, clipped at Nyquist.

The helper uses the installed Windows Framework64 compiler and COM ABI in place of a .NET SDK and NuGet wrapper. Its only managed dependencies are framework assemblies. The render-endpoint flow follows Microsoft's documented loopback interface. [Windows loopback recording](https://learn.microsoft.com/en-us/windows/win32/coreaudio/loopback-recording)

## Protocol

Electron spawns the explicit x64 executable with an endpoint ID and numeric gate as separate arguments. An empty ID follows the default. Standard input remains open for the parent's lifetime. EOF terminates the helper. UTF-8 stdout carries one JSON object per line. Errors use stderr.

| Message | Fields and interpretation |
|---|---|
| Analysis | `version: 1`, monotonically increasing integer `sequence`, nonnegative `timestampMs`, six `bands`, 32 log-spaced `bins`, `rms`, `onset`, and boolean `silent`. Amplitudes are finite and in [0, 1]. |
| Device list | `type: "devices"`, `devices: [{id,name}]`. Active render endpoints only. |
| Capture ready | `type: "capture"`, `endpoint` friendly name and integer `rate` in Hz. Starts a sequence epoch. |

The timestamp is analyzed sample time in milliseconds since the current capture stream opened. It includes synthesized **silence** during missing packets. Reopening a stream starts a new epoch. It is independent of the renderer and system wall clocks. The parser buffers partial records, drops malformed or oversized lines and checks shapes, ranges and sequence order.

The sandboxed preload exposes only typed application methods and subscriptions. The main process verifies the calling WebContents, top-level frame and local entry URL. Settings changes and preview selection require the settings window. Navigation, popups, permission requests and remote web requests are denied. Each window has a local-content CSP. The main process owns atomic settings-file replacement, tray controls, display changes and login registration. Missing fields inherit defaults, legacy unversioned settings are normalized, and unknown schema versions fall back to v1 defaults.

Capture failures retry with exponential backoff up to seven times, capped at 15 seconds per delay. Settings expose the error and a manual reconnect. Pause, hide, suspend and preview stop the companion. Resume and returning to live mode start it again when eligible.

## Distribution and dependencies

Exact direct versions are in `package.json`. Transitive versions and integrity hashes are in `package-lock.json`. Electron 45.6, Three.js 0.187, React 19.3.1 and Vite 8.4.1 are compatible with the installed Node 24 toolchain. Rolldown bundles main-process TypeScript into CommonJS. Electron Packager 20.3.1 stages only the bundled application and notices into an ASAR and copies the helper beside the archive. The original reference and its watermark are excluded. Runtime JavaScript packages use MIT licenses. Electron's distribution carries its Chromium third-party notices. TypeScript is Apache-2.0 and Electron Packager is BSD-2-Clause. Build tools stay outside the runtime archive.
