# Campaign performance sample

The reproducible [measurement script](../../scripts/measure-campaign.mjs) uses Chromium and a local built preview. Run it with `RUNIUM_URL=http://127.0.0.1:5190/ node scripts/measure-campaign.mjs` after serving the build.

| Measure | Sample |
| --- | ---: |
| Cold UI ready | 997.4 ms |
| Warm reload UI ready | 423.9 ms |
| Cold resource transfer | 1,359,242 bytes |
| Cold decoded resources | 4,717,955 bytes |
| Warm resource transfer | 4,500 bytes |
| Cold page long tasks | 131 ms |
| UI switch p50 / p95, 15 samples | 76.7 / 412.5 ms |
| Terminal activation | 92 ms |
| Quick Open | 64.4 ms |
| 2,000-line clipboard paste to visible preview | 871.1 ms |
| Reported page JS heap | 27.6 MB |

This is one local sample taken while the browser suite was running. UI timings include automation overhead, and the paste measurement includes preview rebuilding. Resource timing omits unavailable cross-origin sizes. The heap excludes worker and WASM memory. Long tasks cover the page main thread. These values are not directly comparable to earlier next-paint-only paste measurements.

Further isolated samples should cover compiler initialization, worker time, dependency network transfers, long-running memory and layout stress on representative hardware.
