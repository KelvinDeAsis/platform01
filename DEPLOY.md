# Deploy Platform 01

Reviewed 23 October 2026. The configured build output is `github-public/`. The complete offline file is `Platform01.html`; the root `index.html` is the editable source entry point.

## Validate the release

Run from the repository root with Node.js:

```powershell
npm run qa
node qa/deployment-check.mjs
```

The QA command rebuilds both standalone copies. The deployment check verifies that `Platform01.html` and `github-public/index.html` are byte-identical, the publishing folder contains only `index.html`, required configuration matches, and the embedded script parses.

Follow [QA workflow](qa/WORKFLOW.md) for browser checks. [Current verification](qa/current-status.md) separates checks rerun in the documentation pass from earlier browser evidence and unverified physical-device behavior.

## Vercel

`vercel.json` specifies build command `npm run build`, output directory `github-public`, and no framework preset. The project uses the Git-connected `main` branch. Publish the intended source changes through the repository's normal Git workflow, then inspect the host's deployment result.

A successful push establishes the remote Git commit, not successful deployment. Compare the hosted HTML with the local `github-public/index.html` and perform the hosted acceptance checks below before calling that build verified live.

## Cloudflare Workers Builds

The included `wrangler.jsonc` defines the `platform01` static worker and serves `./github-public`.

| Field | Value |
| --- | --- |
| Repository | KelvinDeAsis/platform01 |
| Production branch | main |
| Root directory | / |
| Build command | npm run build |
| Deploy command | npx wrangler deploy |
| Preview command (other branches) | npx wrangler preview |

The preview command needs the `previews` block in `wrangler.jsonc`. It is empty because previews need no settings of their own; without it, every pull request build fails.

Cloudflare deployment requires the host/account setup; it is not part of the local QA command. Neither this documentation update nor a configuration file proves a Cloudflare deployment exists.

## Manual static hosting

Upload only the contents of `github-public`, with `index.html` at the site root. Do not upload the development workspace. No production Node server, database, game API keys, or environment variables are needed.

The file embeds scripts, CSS, font, and runtime media. Serve it as HTML. If adding a restrictive content-security policy or iframe embedding, test inline code/styles, data assets, fullscreen, and pointer lock under that exact configuration.

## Hosted acceptance

- Confirm the deployed file matches the intended build and cold load has no console or required-asset errors.
- On a fresh browser profile, complete the five intro pages. On a completed profile, verify Skip; do not assume Skip is available on the first run.
- Verify mouse capture/drag fallback, touch movement/look/action together, flashlight and battery reload, pause isolation, and saved settings.
- Complete three fuses → install → lever → booth cassette → north exit. Verify early exit is blocked, then death/restart and return to menu.
- Check all pause tabs and scrolling in short landscape. Check fullscreen success/failure and Reset Screen without losing progress.
- Check audible output and sustained play on the intended browsers and physical devices. Browser emulation and synthetic render timings do not establish device FPS, thermal behavior, or touch comfort.

Keep the previous known-good deployment for rollback. Roll back if startup, controls, required assets, audio, or progression fails, then repeat hosted acceptance on the restored build.

## Scope and asset records

The public repository and the deployed directory have different scopes: deployment serves the generated game, while Git also contains source, tools, and evidence. Delivered code and assets remain inspectable by players. Current asset records are indexed in [documentation](docs/README.md); historical permission findings retain their original dates.

No deployment was performed or verified live by this documentation pass.
