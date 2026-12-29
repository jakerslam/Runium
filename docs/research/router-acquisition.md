# Router acquisition

## Decision

The standalone [Protheus Labs OmniRoute fork](https://github.com/protheuslabs/OmniRoute) is the provisional foundation. Upstream is [cheaper-inference/OmniRoute](https://github.com/cheaper-inference/OmniRoute), baseline `cbbc450ded22ccfa762631841afd35c2371a1ee3`. MIT license and upstream history remain intact. Selection does not approve shared hosting.

OmniRoute provides a Node/Next.js control plane, SQLite persistence, provider adapters, an OpenAI-compatible request path and combo routing. The existing route guard, combo implementation and credential storage offer more reusable surface than a new router. Shared tenant ownership is not established by provider preferences or a dashboard login. Its default encryption path can pass through plaintext. Neither a model label nor a free-only UI setting proves a zero-cost execution guarantee.

## Comparison

| Candidate | Evidence | Assessment |
| --- | --- | --- |
| OmniRoute | Source inspection of route guard, combo routing and DB encryption; clean dependency install and focused encryption tests | Selected provisionally. Broad adapters and admin UI, complex native Node/SQLite runtime. Tenant isolation and live inference unverified. |
| FreeLLMAPI | MIT, source and clean build | Useful lightweight free routing reference. Documentation describes trusted single-user deployment. |
| Portkey Gateway | MIT, TypeScript/Hono source, build and gateway tests | Portable gateway architecture. Gateway test run failed on TypeScript provider errors. Shared admin token is not tenant isolation. |
| LiteLLM | Source and license inspection, dependency installation attempt | Broad compatibility. Enterprise files have separate terms. Baseline install blocked by Rust toolchain requirement; deployment has additional services. |
| Free Tier Router | MIT, build and 77 tests passed | Small, understandable free router, narrower provider coverage. Tenant vault not established. |
| Free LLM API Resources | Requested repository returned 404 | Not evaluated. |

These are bounded investigations, not a complete certification of every advertised capability. No competitor code was copied. Provider support requires authorized live testing.

## Acquisition register

| Material | Version | License | Decision |
| --- | --- | --- | --- |
| OmniRoute | baseline above | MIT | Fork, retain notices, use existing routing and adapters |
| FreeLLMAPI | `f102506` | MIT | Reference only |
| Portkey | `669825c` | MIT | Reference only |
| LiteLLM | `f1b0562` | MIT with separately licensed enterprise material | Reference only |
| Free Tier Router | `f37d9c1` | MIT | Reference only |

The fork adds opt-in required encryption for calls through the central encryption helper and secret-column helper. Set `OMNIROUTE_REQUIRE_ENCRYPTION=1` and a strong `STORAGE_ENCRYPTION_KEY` to reject missing keys or encryption failures on those paths. This does not certify all storage paths or enforce tenant boundaries. Default upstream behavior remains unchanged.

## Maintenance

Keep `origin` on the fork and `upstream` on the original. Fetch upstream, review release notes and license changes, merge into a review branch, run upstream and Protheus tests, then review before merging. Never force-push upstream or replace history. Track inherited vulnerabilities and repeat provider authorization checks before activation.
