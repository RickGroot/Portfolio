# fixture

A test-only skin. It exists in `pnpm build:test` (SKIN_FIXTURE=1) and never in `pnpm build`;
`tests/e2e/skins.spec.ts` asserts that. It is the "first non-default skin" the switch specs use,
and it turns on the pointer hook, a different tilt, no drag and the swap flip so those paths run.
