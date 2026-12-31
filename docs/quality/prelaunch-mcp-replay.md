# Pre-launch MCP replay

At Runium revision cdeb1d0, `e2e/agent-collaboration-mcp.spec.ts` passed
in Chromium against the local development server (1 test, 37.9 seconds).
The test uses a temporary companion home and isolated browser context. It
associates two agents in the rendered UI, grants workspace permissions,
pairs the companion, retrieves and acknowledges instructions using real MCP
SDK clients over stdio, publishes responses, checks scoped conversation
visibility, and tests reconnection and revocation.

This is an automated integration replay, not an independent human review or
a deployed production test. The harness reads a temporary pairing file and
uses browser-side setup for coordination tasks and conversation fixtures.
It also imports a runtime module to measure stored snapshot size. Those
setup steps are not performed through the UI. No external provider inference
or real user project was accessed.

The replay passed. Native mobile behavior, production deployment and
multi-user server-backed isolation remain outside this test.
