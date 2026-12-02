# ADR 003: Technology Stack Selection (Node.js/TypeScript & Flutter)

## Status
Approved

## Context
The backend must support strict DDD context isolation, application-layer orchestration, and the automated BDD test harness defined in ADR 006. The client application must provide a cross-platform mobile experience for importing purchase information.

## Decision
We will use the following technology stack:

1. **Backend:** Node.js with TypeScript, organized as a modular workspace that isolates bounded contexts.
2. **Backend Test Harness:** Vitest with the selected Gherkin integration plugin to execute `.feature` specifications. ADR 006 defines the BDD harness decision in detail.
3. **Frontend:** Flutter (Dart), providing a shared codebase for iOS and Android.
4. **Communication Contract:** RESTful APIs using JSON, with explicit contracts between the Flutter client and backend. Contract generation (for example, through OpenAPI) may be introduced if contract drift becomes a material issue.

## Consequences

* **Positive:** TypeScript supports strict typing and encapsulation across bounded contexts.
* **Positive:** Flutter supports cross-platform mobile delivery from a shared codebase.
* **Positive:** JSON contracts decouple the client from backend internals and persistence.
* **Negative:** Dart and TypeScript models cannot be shared directly without a generation strategy, which may be introduced if contract drift becomes a material issue.
