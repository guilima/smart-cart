# ADR 006: Automated BDD Test Harness via Vitest Plugin

## Status
Approved

## Context
Business requirements written in Gherkin `.feature` files and executable tests must remain aligned. Maintaining separate documentation and test implementations manually creates a risk of drift. The project also needs a single, fast local verification workflow without introducing a separate standalone Cucumber runner.

## Considered Alternatives

1. **Plugin-Based Integration (Chosen for MVP):** Use a Vitest Gherkin integration plugin (the V2 decision named `vitest-cucumber`) to bridge Gherkin feature text to TypeScript step definitions at runtime.
2. **AI-Driven Code Generation Pipeline (Future Evolution):** Generate temporary `.spec.ts` artifacts from `.feature` files during pre-commit or CI/CD execution.

## Decision

We will use **Alternative 1** for the initial phase:

1. **Unified runner:** All tests execute under Vitest; no separate standalone Cucumber CLI runner is used.
2. **Gherkin mapping:** The selected plugin maps Gherkin scenarios and steps to TypeScript step definitions without a separate compilation step.
3. **Assertions:** Vitest's `expect()` API is used for assertions in step definitions.

The exact plugin package and version remain implementation-level dependencies and must be verified against the selected Vitest version when the test harness is implemented.

## Future Evolutionary Path

Consider **Alternative 2** when one or more of the following conditions apply:

- The codebase transitions from a monolithic repository to independently deployed services.
- Custom enterprise AI pipelines or SDK scripts are already established in CI/CD.
- Plugin parsing overhead materially slows local test startup or maintenance compatibility becomes a demonstrated constraint.

The generated-test approach is a future option, not part of the current MVP implementation.

## Consequences

* **Positive:** A unified test runner and executable BDD specifications reduce documentation/test drift and simplify local verification.
* **Positive:** The team can use Vitest's native assertion and execution ecosystem for unit, integration, and behavioral tests.
* **Negative:** The project depends on a third-party Vitest BDD integration plugin that must remain compatible with future Vitest versions.
