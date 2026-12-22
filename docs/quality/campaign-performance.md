# Campaign performance sample

Two isolated Chromium runs against the locally built production preview, `http://127.0.0.1:5190/`, using `RUNIUM_URL=http://127.0.0.1:5190/ node scripts/measure-campaign.mjs`. Browser viewport: 1440×900. Each run used a fresh browser process. These are diagnostic samples, not hardware guarantees or competitor comparisons.

| Measure | Run 1 | Run 2 |
| --- | ---: | ---: |
| Cold UI ready | 477.3 ms | 427.7 ms |
| Warm reload UI ready | 367.8 ms | 354.6 ms |
| Cold resources / transfer | 15 / 1,359,840 bytes | 15 / 1,359,840 bytes |
| Cold decoded resources | 4,720,895 bytes | 4,720,895 bytes |
| Cold page long tasks | 132 ms | 78 ms |
| Warm resource transfer | 4,500 bytes | 4,500 bytes |
| Reported page JS heap | 27.6 MB | 27.6 MB |
| View switch p50 / p95, 15 samples | 46.7 / 128.4 ms | 47.2 / 184.8 ms |
| Terminal activation | 47.6 ms | 60.0 ms |
| Quick Open | 45.8 ms | 48.1 ms |
| 2,000-line paste to visible preview | 884.6 ms | 889.6 ms |

The paste timing includes preview rebuild and is different from clipboard handler or next-paint latency. UI-ready and click timings include Playwright overhead. Resource timing omits unavailable cross-origin transfer sizes. Heap is the page’s reported JS heap; it excludes workers and WASM. Long tasks cover the page main thread.

The complete browser suite also exercised 50 view switches, 30 resizes, 30 menu cycles, 20 maximize/restore cycles, 20 Dockview rearrangements and 20 nested splits. In the final two-worker acceptance run, observed view-switch timing was 76ms p50 / 147ms p95; docking was 228ms p50 / 316ms p95; nested splits were 103ms p50 / 123ms p95. These values include interaction assertions and should be read as session evidence, not standalone component timings.

The page heap stayed at the same reported value during these short runs, which does not establish long-session memory stability. Worker and WASM memory, physical touch, assistive technology and dependency/CORS recovery still need representative environments.
