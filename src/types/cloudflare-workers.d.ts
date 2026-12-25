// Minimal ambient declaration for the Cloudflare Workers virtual module so the
// local Next.js `tsc --noEmit` typecheck works without generated build state.
// The Worker build supplies the real runtime module; the generated types under
// `.cloudflare/types` may be added in CI/local builds if desired.

declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
