# Runtime evaluation checkpoint

The default preview remains the opaque-origin browser iframe. Browser package
resolution is not npm installation, and a worker alone is not an origin boundary.

## Candidates

| Implementation | Evidence | Decision |
| --- | --- | --- |
| [almostnode 0.2.14](https://github.com/macaly/almostnode) | npm metadata and package license: MIT. Its documented createRuntime cross-origin mode uses an iframe, virtual filesystem and optional service worker. The published API also offers explicitly unsafe same-origin execution. | Experimental candidate only. Do not run untrusted code with createContainer or dangerouslyAllowSameOrigin. Review dependency licenses, network egress and message validation before adoption. |
| [Rifty](https://rifty.dev/) | Project describes an open, self-hostable Node-compatible runtime targeting Chromium, including tested Express and Vite workflows. | Investigate distribution and browser support before integration; not verified in Runium. |
| [WebContainers](https://webcontainers.io/) | Browser Node runtime; requires cross-origin isolation for supported configurations and commercial licensing review. | No paid licensing or hosting assumed. |
| Existing preview | esbuild WASM and opaque-origin iframe; browser-compatible modules only. | Keep as default and for static exports. |

The almostnode package exposes generateSandboxFiles, but its generated page
defaults to loading a CDN URL. Any experiment must pin and self-host artifacts,
serve the sandbox on a distinct origin, validate message origin and window,
and document network permissions. Its generated examples are not an audited
security boundary. A local proof of concept and independent security review
are still required before exposing Node execution in the workspace.

## Verification

Run `pnpm exec playwright install chromium` followed by `pnpm test:browser`.
The browser suite covers workspace backup/restore and authored exercise checks
with passing and failing cases. These run in the release workflow. Test output
is instructional feedback, not tamper-resistant grading: learner code executes
locally and the learner controls the browser.
