# Runium engineering instructions

Preserve user projects, repository history, preferences and existing local changes. Use disposable fixtures for destructive tests.

Never acknowledge successful completion of a persistent operation before the required persistence boundary has been reached. Await the storage transaction, propagate failures and verify recovery after reload. Document the actual guarantees of each subsystem.

Treat loss or corruption of acknowledged user data as P0 and release-blocking. Serious recoverable persistence or workflow failures are P1. Ordinary usability and presentation defects have lower priority. Resolve integrity defects before visual polish or feature expansion.

For Git and other storage changes, follow [engineering health](docs/architecture/engineering-health.md) and record independent findings in [the durability incident register](docs/quality/durability-incidents.md). Do not claim independent verification without a reviewer and recorded results.
