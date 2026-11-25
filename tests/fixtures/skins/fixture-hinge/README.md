# fixture-hinge

A test-only skin (SKIN_FIXTURE=1, never in `pnpm build`). It sets the left-hinge flip and nothing else,
so `tests/e2e/skins.spec.ts` can check that a card turned about its left edge stays inside its footprint.
