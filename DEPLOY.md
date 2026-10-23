# Deploy Platform 01

Run `npm run qa` and `node qa/deployment-check.mjs` before publishing. `npm run build` produces identical standalone
files at `Platform01.html` and `github-public/index.html`. No production Node server,
environment variables, database, or API keys are required by the game.

## Cloudflare Workers Builds

Connect `KelvinDeAsis/platform01`, production branch `main`, with these settings:

| Field | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

The repository's `wrangler.jsonc` publishes only `github-public` as static assets.
Push the changed build script and configuration to GitHub before retrying the
Cloudflare build. A successful deployment provides an HTTPS `workers.dev` URL.

## Other static hosts

The included `vercel.json` configures the already-connected Vercel project to
build the game and publish only `github-public`.

Use build command `npm run build` and output directory `github-public`.
For a manual static upload, upload the contents of `github-public`, with
`index.html` at the site's root. Do not upload the whole development workspace.

## Hosted acceptance

Check cold load, Play and intro skip, mouse capture and pause/resume, movement,
flashlight/audio after Play, settings persistence, notes, death/restart, and a
complete three-fuse-to-exit playthrough. Test the intended browsers and devices.
Automated local checks do not establish real-device frame rate or mouse quality.

Keep the last working deployment available. Roll back if startup, controls,
audio, or the required objective sequence fails.

## Repository visibility

The current public GitHub repository exposes source, tools, and QA files even
though Cloudflare serves only the build folder. A private repository can still
feed a public deployment. Browser-delivered game code and embedded assets remain
downloadable by players; never embed secrets in the game.
