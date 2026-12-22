# Detached preview and asset lifecycle

The detached preview uses a same-origin host page and a randomly named, project-specific BroadcastChannel. The channel token is retained in local storage so the workspace can reconnect after a reload. The preview runs project code in a sandboxed iframe without same-origin access. The host handles refresh, connection status and channel cleanup on page exit. Switching projects disconnects the previous project's host until that project is opened again. This is browser-local communication and does not provide cross-device synchronization.

The existing import replacement flow retains the original file identity and path. Asset references therefore survive replacing binary content. The asset inspector detects literal references, repairs supported paths on moves, and warns before deleting referenced assets. Dynamically constructed paths cannot be reliably detected. Hosted asset storage and CDN delivery remain outside scope.

Evidence includes `e2e/standalone-live-preview.spec.ts` for editing, refresh and workspace reload, and `src/runtime/codeStudioAssets.test.ts` for nested references, moves, deletion and replacement. Multi-window isolation and production deployment require separate verification.
