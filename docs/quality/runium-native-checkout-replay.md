# Runium native checkout replay

The actual checkout at af88474 was selected through the local Runium interface. The companion created an isolated snapshot. Installation, tests, production build, development preview and shutdown passed after preserving executable file permissions in the snapshot. The build includes TypeScript checking.

The first test run failed because the snapshot removed the executable bit from Git hooks. The snapshot now preserves owner execution permission. A regression test covers this behavior.

The replay used the installed standalone pnpm executable. Corepack could not locate its cache under the companion's isolated home. The checkout snapshot excludes Git history and browser synchronization. A complete Git publication through Runium remains unverified.

Run the replay with the local experimental interface running at port 5192 and a standalone pnpm executable on PATH. The script operates on a temporary copy of the current checkout. Review its output before treating a run as successful.
