# Authenticated request observer — 2026-10-27

Homelab needs request-based user presence separately from audited actions. Add optional `RawWebsiteConfig.onAuthenticatedRequest`, invoked with website context after the route guard allows the request and before controller/static/template handling. Both bearer and cookie identities count. Guests and invalid user IDs are ignored. Observer failures are isolated and logged. Denied routes never reach the observer. The framework stores no presence data; sites own retention and throttling.

Validation: `bun test tests/Unit/authenticated-request-observer.test.ts` plus framework typecheck. Homelab must be updated to use a framework revision containing this hook before deploying its new presence recorder. The Operator updates dependencies; agents do not install packages. No existing framework installation under a site's node_modules was edited.
