# Reactor Beats — Windows Desktop Audio Visualizer

## 1. Product objective
Build a standalone Windows 10/11 desktop application from an empty repository. Render a realistic miniature industrial reactor-inspired circular platform whose individual square metal blocks move vertically in response to live music. The visualizer sits in the lower-left corner of the selected monitor, with a transparent background and optional always-on-top/click-through behavior. It must work with QQ Music, Spotify, NetEase Cloud Music and other applications through local system audio capture, without music-service credentials, paid APIs, cloud servers or a microphone. This is fictional visual art, not a nuclear engineering simulator; no real reactor operation or technical reactor parameters are needed.

The accompanying `reactor_reference.png` is a visual reference only. Do not redistribute it in the app, reproduce its watermark, or use it as a texture. Create original procedural geometry and materials.

## 2. Non-negotiable art direction
- Circular metallic platform containing a dense Cartesian grid of square metal blocks, clipped to a circular footprint. Preserve the recognizable appearance of the supplied reference.
- Predominantly silver/gray steel, realistic scratches, wear, subtle roughness variation, seams, engraved/stenciled serial numbers and small fastener-like details.
- Sparse red, yellow, green and blue block tops, distributed irregularly but deterministically. Start with approximately 8% colored blocks total; adjust for visual fidelity. Colors are decorative and independent of audio bands.
- Fixed approximately 45-degree downward viewing angle (measured from horizontal); orthographic camera with slight azimuth rotation, allowing block height to be clearly visible. No automatic camera orbit or zoom.
- Each block moves independently along the vertical axis. Its dimensions remain fixed; move the whole block, do not stretch it like a conventional spectrum bar. Keep lower ends visually concealed by the platform or dark guide openings. Avoid floating blocks, interpenetration and obvious gaps beneath the platform.
- Photorealistic industrial aesthetic, not cartoons, not cyberpunk, no exaggerated neon, no default emissive glow, smoke, explosions or alarm UI. No full room or building background. Render only the miniature platform against transparent surroundings.
- Use plausible steel PBR response, environment reflections, soft directional lighting, subtle contact shadows/ambient occlusion where feasible. Surface markings should be legible at larger sizes but not create aliasing at the default size. Use original generated texture atlases or procedural materials with deterministic seeds. Optional Blender assets must not be necessary to build or run the initial version.
- Default geometry: approximately 350–500 blocks, configurable quality tiers targeting roughly 300–800. Square blocks closely packed with small consistent gaps; rounded/beveled edges, narrow outer metallic rim, dark internal cavities and a substantial base. These are artistic defaults, not dimensions of actual equipment.
- Avoid large persistent text, song info, meters and decorative UI on the widget itself. Controls belong in a separate settings window or tray menu. No music metadata integration required in v1.

## 3. Audio and motion behavior
### 3.1 Capture
Use Windows WASAPI shared-mode render-endpoint loopback, preferably through a small native C# companion process using NAudio or a maintained equivalent. Validate current dependency APIs and licenses before selecting versions. Capture the default output device initially and allow selecting an output endpoint. No microphone fallback. Handle device changes, headphones, default endpoint changes, sleep/resume, capture failures, silence and reconnection. Protected/exclusive-mode audio may not be available; report this limitation rather than attempting to bypass protection. System-wide capture includes notifications and games; player-specific capture is optional future work, not required for v1.

Keep raw PCM local and ephemeral. Do not record, persist, transmit or log raw audio. Native helper sends compact normalized analysis frames to Electron main via local IPC (e.g. newline-delimited JSON on stdout; stderr reserved for diagnostic logs). Electron main validates and forwards only analysis frames to renderer via narrowly scoped preload IPC. Never expose arbitrary process execution or filesystem access to renderer. Design helper lifetime to follow application lifetime and avoid orphan processes.

### 3.2 Signal processing
- Use actual endpoint sample rate/channel format, convert to normalized float PCM and mix channels to mono for analysis. Handle silent/discontinuous buffers safely.
- Default FFT size 2048 or 4096, Hann window, overlapping frames; target analysis updates around 40–60 Hz, decoupled from drawing. Choose overlap based on actual sample rate and measure latency.
- Aggregate FFT power into logarithmically spaced frequency bins, with appropriate normalization for bin width and window scaling; avoid letting high frequencies dominate solely because they span more bins. Suggested bands: sub-bass 20–60 Hz, bass 60–250 Hz, low-mid 250–500 Hz, mid 500–2000 Hz, upper-mid 2000–6000 Hz, treble 6000–20000 Hz (clip to Nyquist).
- Provide a configurable gain/sensitivity, noise gate, adaptive level normalization with slow gain changes, fast attack and slower release. Prevent quiet noise from being amplified into full motion. Clamp values, sanitize NaN/Infinity and handle silence explicitly.
- Derive beat/onset strength from low-frequency energy and/or spectral flux with adaptive threshold and refractory interval. Do not require BPM tracking or a trained ML model. Avoid random animation that merely looks musical; real band energy must determine motion intensity.
- Proposed frame contract: `{version:1, sequence:123, timestampMs:12345, bands:[0.1,0.2,0.3,0.4,0.5,0.6], bins:[...], rms:0.2, onset:0.5, silent:false}`. Define timestamp clock semantics, bin count (e.g. 32 or 64), ranges and validation in shared types. Renderer interpolates frames and gracefully fades to rest if frames become stale.

### 3.3 Spatial mapping and motion
Default radial mapping: center responds to sub-bass and bass; middle rings respond to mid frequencies; outer rings respond to upper-mid and treble. Map radius continuously to logarithmic bins, interpolating between adjacent bins to avoid hard ring boundaries. Optional angular/sector variation can preserve frequency detail without introducing chaotic motion.

Support three selectable animation modes:
1. Radial spectrum: coherent rings rise and fall with corresponding frequency energy.
2. Horizontal wave: frequency bands mapped across the grid from left to right; adjacent blocks form coherent waves.
3. Center ripple: detected musical onsets launch outward traveling visual pulses, combined with current band amplitudes.

Movement should look like a coordinated mechanical dance, not independent random bouncing. Use smooth envelopes and damped interpolation (frame-rate independent). Lower frequencies have larger, heavier movements; higher frequencies have smaller, faster movements. Neighboring blocks should move coherently with small phase offsets. Phase delays should be modest, never mask the relationship to the audible beat. No perpetual decorative oscillation when audio is silent. Use a configurable maximum displacement, clamp all motion, and prevent geometry overlap. Start with maximum height about 2–3 block widths for bass, lower for treble; tune visually. On silence, return smoothly to neutral height (target within 0.5–1.5 seconds). Include reduced-motion and sensitivity settings. No claim of physically accurate reactor behavior.

## 4. Desktop experience
- Default widget bounds 400 × 300 logical pixels, lower-left of selected monitor's work area with ~12–16 px margin, above taskbar. Keep whole model inside bounds at maximum displacement. Handle DPI scaling, multi-monitor layouts, negative coordinates, resolution and taskbar changes. Save selected display and position; fallback to primary display if removed.
- Transparent frameless Electron BrowserWindow; transparent WebGL canvas and no opaque body background. Optional always-on-top (default on) and click-through (default on). Do not force focus or show in taskbar/Alt-Tab if avoidable. Tray menu must always provide a way to disable click-through, reposition, resize, open settings, pause, hide/show, reset and quit. Drag only when unlocked. Respect normal Windows security/desktop restrictions; no promise of overlay above exclusive fullscreen games or secure desktop.
- Settings: output device, sensitivity, animation mode, maximum displacement, smoothing, quality, FPS cap (30/60), widget size, display/anchor/offset, opacity, click-through, always-on-top, optional launch on login (off by default), reduced motion, pause/idle behavior. Persist versioned settings locally with safe defaults and schema validation. Tray controls accessible even when widget ignores mouse events.
- Diagnostics in settings: capture state, selected endpoint, actual sample rate, analysis frame rate, render FPS, band levels, helper status, and concise error/retry action. No persistent overlay clutter.
- Start silently when configured, use one app instance, cleanly stop capture and renderer on quit. No telemetry or automatic network communication. Do not require administrative privileges in normal use.

## 5. Implementation architecture
Preferred stack: Electron + React + TypeScript + Vite, Three.js, native Windows audio helper (.NET/C# + WASAPI/NAudio). Use stable compatible dependencies and lockfiles; choose exact versions after inspecting available toolchain. Native helper may be replaced only with a documented equivalent that meets capture and packaging requirements. Use a supported Node and .NET release. Blender is optional for later polish, not a mandatory dependency.

Suggested repository layout (adapt to chosen build tooling and document changes):
```
/
  README.md
  REACTOR_VISUALIZER_SPEC.md
  reactor_reference.png     # optional local design reference; exclude from packaged app
  package.json
  package-lock.json
  electron/                 # main, preload, tray, window, settings, helper IPC
  src/                     # React settings, Three.js widget, state, visualization
    audio/                 # typed analysis client and synthetic test source
    visualizer/            # geometry, material, motion, scene, quality
    settings/
  shared/                  # typed IPC contracts and configuration schema
  native/AudioCapture/     # C# helper, capture, FFT, onset, endpoint handling
  assets/                  # original textures/icons, license notices
  tests/                   # unit, integration, smoke and visual tests
  docs/                    # architecture, decisions, testing, packaging
```

Use separate windows/entry points for widget and settings where appropriate. Enable contextIsolation and sandboxing where compatible, disable nodeIntegration, restrict IPC/navigation, validate incoming messages, avoid remote content. Use process spawning without shell interpolation and explicit executable paths. Handle helper crashes with bounded retries/backoff and user-visible state. Ensure packaged helper is outside asar or otherwise accessible and uses correct architecture. Do not weaken security settings to simplify development.

Render with Three.js InstancedMesh for blocks, update per-instance transforms without allocating objects every frame; reuse buffers and avoid rebuilding scene geometry. Use shared materials, texture atlas or instance color for decorative caps; use performant bevel geometry and shadows suitable for small widgets. Render transparent canvas with proper alpha compositing and test light/dark backgrounds. Dispose geometry/materials/textures and cancel animation loops on shutdown. Cap DPR and FPS, lower quality on weak GPUs if needed. Pause/reduce work when hidden or idle. Aim for minimal overhead relative to a browser/game; measure rather than promise specific hardware-independent resource use.

## 6. Development phases and definition of done
### Phase 0 — Bootstrap and architecture
Inspect repository and OS/toolchain; if empty initialize project. Record decisions, dependency versions, build scripts, prerequisites, run/test commands. Create implementation checklist and keep it updated. Do not stop after planning.
### Phase 1 — Visual first
Build high-quality platform with procedural steel materials and original markings, fixed camera and transparency. Build deterministic synthetic band/onset source and visual test controls; implement radial, horizontal and ripple motion. Demonstrate quiet, bass-only, treble-only and mixed states. Visual fidelity to reference is a priority, not a generic bar chart.
### Phase 2 — Real audio
Build native helper, device enumeration, capture, FFT/bins, onset and envelope pipeline; connect to app through typed IPC. Verify real audio drives appropriate bands. Preserve synthetic source as a clearly labeled developer test mode; do not silently substitute it for real audio.
### Phase 3 — Desktop behavior
Implement transparent window, tray, settings, persistent configuration, monitor awareness, DPI, click-through, focus behavior, startup/quit lifecycle and recovery.
### Phase 4 — Quality and distribution
Polish visuals, test performance, resolve defects, document restrictions. Produce Windows x64 installer or portable distribution using a maintained packager (e.g. electron-builder). Bundle helper and runtime as appropriate; include licenses. Code signing is optional unless certificates are supplied; document unsigned installer/SmartScreen implications. Do not claim installer verification without Windows execution. Do not commit generated binaries or secrets unless explicitly requested.

## 7. Tests and acceptance criteria
- Unit tests: grid mask/count, deterministic layout/colors, mapping at radial boundaries, all three modes, fixed block dimensions, displacement clamping, delta-time smoothing, silence/stale frame decay, schema validation, settings migration and IPC parsing.
- Native DSP tests using generated sine waves at 40, 100, 400, 1000, 4000, 10000 Hz, silence, impulses, mixed tones and varying sample rates. Assert dominant expected band, finite normalized values and onset/release behavior. Test endpoint transitions and malformed/partial IPC frames as practical.
- Visual tests: capture reference screenshots at 400×300 and larger sizes, resting and active states, light/dark backgrounds. Verify circular outline, steel realism, sparse colored caps, vertical motion with no stretching or floating, no clipping at max height, no neon/cartoon look. Document what needs human art review.
- Windows integration/manual checks: play QQ Music and Spotify separately if installed/accessible; confirm response without signing in through widget. Use a local generated audio file or local media player as reproducible baseline. Verify switching endpoints, mute/silence, sleep/resume, helper crash/restart, pause, hide/show, multiple monitors, DPI, taskbar placement, click-through, tray recovery and clean shutdown. Do not claim untested players or hardware passed.
- Performance targets (provisional, measured on available Windows machine): smooth 30 FPS default or 60 FPS optional at default size; aim for audio-to-motion latency under ~100 ms during active playback, subject to buffering and hardware; report measured FPS/frame times, latency method, idle/active CPU, GPU and memory with test conditions. Reduce idle work and avoid runaway resource consumption. If targets fail, profile and document bottlenecks.
- Packaging smoke test on Windows: launch installed/portable app, verify helper starts, audio works, settings persist, tray quits cleanly. Build/test results must distinguish passed, failed and not run. If developing outside Windows, run portable unit/build checks and document exact Windows-only verification steps; never fabricate successful tests.

## 8. Deliverables
Complete runnable source, lockfiles, original visual assets, native helper source/build integration, automated tests, README (setup/run/build/test/use/troubleshooting), architecture notes and IPC protocol, manual Windows acceptance checklist, screenshots if renderer can actually run, and packaged Windows artifact if environment supports it. Include an implementation report with completed features, deviations and reasons, files/interfaces affected, commands actually executed, test results, known limitations, and remaining work. MVP is not complete if it only uses simulated audio or lacks transparent desktop behavior; distinguish partial completion from a working release.

## 9. Scope exclusions and defaults
No real reactor simulation, music playback engine, lyrics, account login, Spotify/QQ Music APIs, machine learning, cloud backend, paid assets, network services, game injection or anti-cheat bypass. Default radial motion, 30 FPS, 400×300, fixed camera, silver industrial look, click-through and always-on-top enabled. These numerical/implementation choices are proposed defaults and can be tuned for visual fidelity and measured performance; preserve all non-negotiable art requirements.
