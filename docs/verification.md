# Windows implementation and verification report

December 3, 2026. The portable x64 application was built and exercised on Windows 11 25H2, build 26200. The host reported a Ryzen 7 9800X3D, NVIDIA RTX 5070 Ti and AMD integrated graphics, with one display at scale factor 1. Electron's basic GPU report did not identify the active adapter. The repository initially contained only the specification and reference image.

## Industrial rendering upgrade, version 1.3.0

The 800-pixel mixed-preview captures use the same widget size and background. Each captures a different instant of the running preview. The older image is the archived 1.2.0 screenshot. [Before](screenshots/800-mixed-dark-before.png) / [After](screenshots/800-mixed-dark.png) / [Resting platform](screenshots/800-quiet-dark.png) / [Transparent bass preview](screenshots/400-bass-transparent.png)

| Modified files | Change |
|---|---|
| `src/visualizer/metal.ts` | Generates reusable albedo, packed occlusion/roughness/metalness and tangent-space normal textures. Scratches affect roughness and relief. Paint chips expose metallic steel. |
| `src/visualizer/workshop.ts` | Builds a filtered reflection probe from rectangular workshop lights. Box projection varies the reflection with a block's position, including its height. |
| `src/visualizer/machining.ts` | Models chamfered channel caps, countersunk bores, a three-course segmented annulus, and 80 washer-and-hex-head assemblies. Each repeated part shares geometry. |
| `src/visualizer/scene.ts` | Integrates the materials and geometry, clips rigid stems at the guide deck, updates contact shading from four neighboring heights, and frames the maximum travel of both mappings. |
| `scripts/smoke.mjs` | Checks sustained full-scale input at each detail setting. A native overlay failure sets the exit status while allowing subsequent independent checks to run. |
| Package manifests, README, user manual, architecture notes, screenshots and release folder | Identify 1.3.0, document the scene and provide the portable Windows build. |

All new geometry, surface maps and lighting are original procedural assets generated locally. The reference is used for visual comparison only. The portable retains the existing bundled dependency notices.

The final portable ran on a Ryzen 7 9800X3D machine with one display at 100% scaling. Electron listed an RTX 5070 Ti and integrated Radeon graphics without identifying the active adapter. At 400 x 300, Standard detail and 30 FPS, a mixed synthetic preview produced a 33.3 ms median draw interval and 35.0 ms p95 over 75 intervals. The 60 FPS run reached 60 FPS. Active Electron processes totaled 0.56% reported CPU and about 440 MiB of summed working sets including the settings window. The busiest sampled GPU engine reached 0.62%. Paused measurements were 0 FPS, 0.02% CPU, about 443 MiB summed working sets and 0% on the sampled GPU counter. Working sets may share pages. These short samples exclude the separate audio helper and do not characterize other graphics adapters.

The Node suite passed 10 checks. Native DSP passed 18 frequency/sample-rate combinations and the onset, release, silence, impulse, discontinuity, mixed-tone, invalid-sample and PCM24 checks. The packaged smoke exercised transparent margins, resizing, both native click-through states, always-on-top, tray hide/show, three output endpoints, helper restart, settings persistence and clean shutdown. Four live 1 kHz pulses reached a draw 53 to 72 ms after scheduled output. Sustained full-scale radial and horizontal input stayed inside transparent borders at Low, Standard and High detail. The ZIP passed a CRC check on all 78 members.

Earlier native overlay probes intermittently found the topmost flag absent on this desktop. The original 1.2.0 portable reproduced that result. Subsequent packaged checks passed in both lock states. Multiple physical displays, sleep/resume, login startup and specific music players were not exercised for this upgrade.

The reference has sharper localized glints, more individual surface wear and more elaborate sidewall hardware. Reusable surface variants are visible at larger sizes. At 400 x 300 the stamped numbers and individual scratches are too small to read reliably. The alpha captures retain the real desktop transparency.

## Earlier release deliverables

| Files | Responsibility |
|---|---|
| `package*.json`, `vite.config.mjs`, `tsconfig.json`, HTML entries | Pinned dependency graph, separate offline bundles and strict TypeScript checking |
| `native/AudioCapture/{CoreAudio,Program,Dsp,DspTests}.cs` | Windows COM declarations, render-only loopback, packet decoding, analysis and executable self-test |
| `electron/{main,audio,placement,stream}.ts`, `preload.cjs`, `shared/contracts.ts` | Windows, tray, persistence, recovery, validated pipes and bridge |
| `src/visualizer/{scene,metal,pose,motion}.ts`, `src/widget.ts` | Model, surface atlas, rigid translation, three mappings, preview and draw scheduling |
| `src/settings.tsx`, `src/settings.css`, `public/tray.png` | Settings, diagnostics and original notification icon |
| `scripts/`, `tests/`, `docs/`, `README.md` | Source build, packaging, native hit-test probe, unit/integration checks, screenshots and operating instructions |
| `release/` | Unsigned portable executable with companion resources and a ZIP of the complete folder |

The principal stack adjustment is direct WASAPI COM interop from Windows .NET Framework C#. It compiled with the installed compiler and required no additional SDK, runtime bundle or NAudio dependency. Distribution is portable. No Git repository existed and nothing was pushed or published.

## Executed checks

| Command or workflow | Actual result |
|---|---|
| Repository inventory, full spec read, visual reference inspection, Node/npm/.NET and Windows SDK inventory | Two input files, compatible Node x64, Framework64 compiler and Windows SDK headers. No .NET SDK installed. |
| Registry version/license checks, `npm.cmd install`, `node node_modules/electron/install.js`, clean `npm.cmd ci --offline=false --no-audit --no-fund` | Resolved pinned packages, downloaded Electron and reinstalled 84 packages from the lockfile. |
| `npm.cmd test` | Seven JS/TS tests passed. Geometry checks include all three layouts, deterministic paint, unchanged scale and cap registration through maximum travel. Motion checks cover fractional mapping, ripple propagation, silence/stale decay and frame-rate independence. Other cases cover negative display origins, settings migration, schema checks and fragmented/invalid/oversized IPC. |
| `build\AudioCapture.exe --test` via npm | All 18 tone/rate combinations passed for 40, 100, 400, 1000, 4000 and 10000 Hz at 44.1, 48 and 96 kHz. The suite checked the dominant band, normalized bins, cadence, onset, release, mixed tones, impulse settling, PCM24 sign handling, reset and invalid samples. |
| `build\AudioCapture.exe --list` and packaged endpoint selection | Opened Yeti Classic at 44.1 kHz, Realtek Digital Output at 48 kHz and Logitech G733 at 48 kHz. Endpoint switching changed only this application's capture selection. |
| `node scripts/loopback-test.mjs "release/1.3.0/Beats Reactor-win32-x64/resources/AudioCapture.exe"` | A locally generated two-second 1 kHz WAV played through the real default headset. 185 validated frames, including 100 mid-dominant active frames and 85 silent frames. Peak normalized mid value 0.0719. The local WAV contains generated test data. |
| `npm.cmd run package` | Native build, `tsc --noEmit`, Vite, Rolldown and Electron Packager passed. Vite emitted a size advisory for the 550 kB uncompressed widget bundle (138 kB gzip). The local package bundles Three.js for offline use. |
| `node scripts/smoke.mjs` | The packaged application opened its default endpoint, a second launch opened settings, and the widget had no Node `require`. Tested preferences persisted across process restart. Exercised three detail tiers, pause, tray hide/show/quit, three real outputs and recovery after terminating only the smoke instance's native helper. Verified that its replacement helper exited on quit. |
| Screenshot captures | Ten actual Electron captures. Resting and mixed at 400 × 300 and 800 × 600 on light and dark backgrounds, plus bass and treble on transparent backgrounds. At maximum travel and sensitivity, alpha footprints in a 400 × 300 capture stayed within x = 30–369, y = 35–280 for bass and y = 26–280 for treble in the sampled run. |
| `tar.exe -a -c`, `tar.exe -tf`, `Get-FileHash` | ZIP contains the executable, helper, ASAR, Chromium notices and user manual. The archived manual was verified against the source copy. Packaged and built helper SHA-256 values matched. ZIP is 158,369,071 bytes with SHA-256 `F7A465FD5D4D377F633C2597C62CFFCA7F36385C91F1B8A023603510469C5223`. |

The screen captures were visually inspected. The resting view shows a continuous circular deck with narrow seams. The active view exposes steel sidewalls under elevated plates, with fasteners, paint variation and a distinct surrounding rim. At widget size the stamped numbers read as surface detail. Human art review should judge wear, reflection strength and resemblance to the supplied reference. [Resting at 400 px](screenshots/400-quiet-dark.png) · [Active at 800 px](screenshots/800-mixed-light.png) · [Transparent bass preview](screenshots/400-bass-transparent.png)

A follow-up native overlay check confirmed click-through in both lock states, the topmost style and the 14-pixel work-area margins. That run measured 44–73 ms from scheduled output to draw. An ASAR inventory confirmed the two entry pages, renderer bundles, main/preload, tray image and library notices. All local documentation links resolved.

## Measurements

The table records one local packaged smoke run with the React settings window open, default detail and a 400 × 300 widget. The active workload used the labeled mixed preview for repeatability. Paused readings followed envelope settling. Both workloads stopped the native helper and therefore describe the rendering/desktop footprint. CPU is the sum of Electron process samples. Summed working sets can count shared pages more than once.

| Metric | Active | Paused |
|---|---:|---:|
| Render FPS at default cap | 30 | 0 |
| Optional 60 FPS cap | 60 | — |
| Draw-submission intervals at 30 FPS | 33.3 ms median, 34.5 ms p95 over 74 intervals | — |
| Electron CPU | 0.51% | 0.020% |
| Summed working sets | 437 MiB | 439 MiB |
| Busiest Windows GPU engine for Electron's GPU process, two counter samples | 2.00% | 0% |

In a separate **live loopback** test, four scheduled 1 kHz pulses traversed the default Windows output, native analysis, validated IPC and the widget. Using Web Audio's output timestamp as the start estimate, analysis arrived after 49, 53, 51 and 60 ms. The next instanced draw submission occurred after 67, 53, 68 and 93 ms respectively. These are software timestamps. Physical speaker and display presentation latency require external instrumentation.

## Fixes during verification

The initial sandboxed Node test worker failed to spawn. The suite passed when run with its worker permission. The first real endpoint enumeration exposed an incorrect collection interface identifier, which was corrected against the Windows SDK header. The type checker exposed an Electron screen-event overload issue, which was fixed before packaging. The first GUI smoke launch inherited the host's `ELECTRON_RUN_AS_NODE` flag. The launcher now clears it only in the child environment. Initial time-based scheduling measured 27 FPS. Refresh-aligned scheduling reached 30 and 60 in the final tests.

See the [remaining Windows acceptance checks](implementation.md) for coverage beyond this machine.
