# Publishing AgentifAI packages

AgentifAI uses Changesets and npm Trusted Publishing.

## One-time bootstrap

1. Create or obtain access to the `agentifai` organization on npm.
2. Sign in locally with an npm account that can publish `@agentifai-oss/*`.
3. Enable two-factor authentication for publishing.
4. Run all release gates:

   ```bash
   npm run check
   npm run build
   npm run pack:check
   npm run test:consumer
   ```

5. Review each package:

   ```bash
   npm pack --dry-run --workspace @agentifai-oss/domain
   npm pack --dry-run --workspace @agentifai-oss/recorder
   npm pack --dry-run --workspace @agentifai-oss/cli
   ```

6. Bootstrap the unpublished packages using an authenticated maintainer:

   ```bash
   npm run release:publish
   ```

Changesets publishes the dependency graph in topological order. All scoped packages declare public access.

## Configure trusted publishing

After each package exists on npm:

1. Open the package settings on npmjs.com.
2. Add a GitHub Actions trusted publisher.
3. Set owner to `Lelianto`.
4. Set repository to `agentifai`.
5. Set workflow to `release.yml`.
6. Allow `npm publish`.
7. Require 2FA and disallow traditional write tokens after OIDC publishing is verified.

The release workflow uses a GitHub-hosted runner, Node.js 22.14, npm 11.5.1, and `id-token: write`.

## Normal release

Every public package change needs a changeset:

```bash
npx changeset
```

Commit the generated Markdown file. On `main`, the release workflow maintains a release pull request. Merging that pull request publishes the changed packages and generates npm provenance.

## Emergency checks

Never publish when:

- the repository is not clean;
- any quality gate fails;
- a tarball contains source tests, `.env` files, or build metadata;
- the isolated consumer test fails;
- package ownership or the release workflow identity is uncertain.
