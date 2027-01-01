# Built-in free AI quality report

## Status

Blocked on provider authorization. The operator received inquiry INQ-000195 on 2026-12-29. See the [research report](../research/built-in-free-ai.md) for the operator terms and clarification request. No built-in inference route or UI has been activated.

## Verification

On 2026-12-29, the public model-list endpoint returned 401. The documented fixed anonymous samples returned 200. Ping returned OK in approximately 6.9 seconds and math returned 4 in approximately 11.9 seconds, measured end to end from the local environment. The model identities differed. These are single observations, not service-level or coding benchmarks.

No authenticated benchmark, streaming/tool validation, first-use onboarding measurement, independent review or production inference verification was possible. No user projects or credentials were transmitted. No deployment of a built-in provider was made.

## Next acceptance boundary

Obtain written authorization and an authorized platform token. Then benchmark the eight representative coding tasks in the campaign, recording correctness, latency, tokens, tool errors, retries and review burden. Verify quota enforcement and credential isolation under concurrency. Exercise consent, failure recovery, proposal approval and reload persistence using disposable projects. Compare onboarding against existing BYOK and verify the deployed release with an authorized test account. Do not mark the feature ready until these checks pass.

## Personal connection staging

The separate personal inquiry is INQ-000208. The guided FreeAI card is visible with an authorization status. Connection and inference requests remain disabled until the server's personal authorization and billing verification settings are both enabled.

Gateway tests cover the default denial, explicit free model filtering and rejection of paid model IDs using simulated responses. No personal token was available for a live coding benchmark, streaming validation or end-to-end application development. The existing OmniRoute gateway lacks tenant credential dispatch, so the staged direct connection does not verify the requested OmniRoute workflow. Provider confirmation, an authorized test account, and isolated gateway work remain necessary before release.

Two browser tests exercise the default authorization message and the approved
setup using simulated provider responses. The [screenshot](evidence/free-ai/freeai-authorization-pending.png)
shows the default state. These tests do not contact FreeAI.
