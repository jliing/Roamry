# Deploy the Roamry preview

[Roamry](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Independent backup](https://roamry-travel.surekite130.chatgpt.site/)

The standalone preview runs on static hosting. Each host stores journal entries in the visitor's browser under its own origin. Switching hosts does not transfer entries. The full TREK-derived application requires a separate persistent server.

## Build an artifact

Use a clean source checkout at the commit you intend to publish. Install the locked npm workspaces with the Node.js version in [CONTRIBUTING.md](../CONTRIBUTING.md). The build requires `curl` and `unzip` when fetching the GeoNames archive.

```sh
npm ci
node --test preview/*.test.mjs
node preview/build.mjs
```

The output is `preview/dist/`. Keep the full directory, including `.nojekyll`, `public/explore/index.html`, `LICENSE.txt`, `NOTICES.txt`, and the vendor notices. The compiled page links to the exact source commit. Publish that commit to GitHub before sharing the artifact. Keep the built artifact and its Git revision together for rollback. To build another release, rename the existing output or pass an empty output directory to `preview/build.mjs`.

## GitHub Pages

GitHub Pages serves this public repository from `gh-pages` at `/(root)`. GitHub detected the branch when the first artifact was pushed. Keep `.nojekyll`, the physical explore directory and project-relative asset paths. A push to `develop` alone leaves the published version unchanged. If the publishing source changes, check [Settings → Pages](https://github.com/jliing/Roamry/settings/pages) for **Deploy from a branch**, **gh-pages**, **/(root)**. [Publishing source reference](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

For updates, use a dedicated checkout containing only the published files. Run these commands at the source root after building. Use a new destination directory for each checkout. Review the staged changes for stale files, missing credits and private configuration before committing.

```sh
git clone --single-branch --branch gh-pages --no-checkout https://github.com/jliing/Roamry.git ../roamry-pages &&
  cp -R preview/dist/. ../roamry-pages/ &&
  git -C ../roamry-pages add -A &&
  git -C ../roamry-pages diff --cached --stat
```

After reviewing the artifact, publish it from the same source root.

```sh
git -C ../roamry-pages commit -m "Publish Roamry from $(git rev-parse HEAD)"
git -C ../roamry-pages push origin gh-pages
```

### Roll back GitHub Pages

Use a clean, up-to-date checkout of `gh-pages`. Choose a previously verified **artifact commit**. The first verified version is [51ba58d](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e). The commands below restore that version after a later release, keeping deployment history intact. Run them from the artifact checkout root, and stop if the branch or clean status check fails.

```sh
test "$(git branch --show-current)" = gh-pages &&
  test -z "$(git status --porcelain)" &&
  git pull --ff-only origin gh-pages &&
  git restore --source=51ba58d203529af77cd98c207159b2c8deadc04e --staged --worktree -- . &&
  git diff --cached --stat
```

Once the staged changes match the intended rollback, publish the restore commit.

```sh
git commit -m "Restore verified Roamry Pages artifact 51ba58d" &&
git push origin gh-pages
```

After either operation, wait for [Pages deployment](https://github.com/jliing/Roamry/actions) to finish. Check both public paths and match the footer to the intended **source commit** using the steps below.

## Cloudflare Pages

An operator with a Cloudflare account can create a **Direct Upload** Pages project on the Free plan and upload `preview/dist/`. Use the production URL issued by Cloudflare and the `/public/explore/` path. To roll back, open the deployment history, select the prior verified production version, and choose **Rollback to this deployment**. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Managed preview

For the existing ChatGPT Sites project, publish the `dist/` directory with the project's static hosting manifest. Keep the published artifact and corresponding source SHA together. To restore an earlier release, select its saved version and redeploy it, or upload the retained artifact from that release. The public setting allows opening the preview without an account.

## Verify publication and rollback

Open the base URL and the canonical `public/explore/` directory URL beneath it in a signed-out browser. Check that both return HTTP 200, the application's CSS and modules load, and map tiles render. Search for Kuala Lumpur, select it, and check the current and hourly weather readouts. Save a temporary journal entry, reload to verify it persists, then delete the test entry. Repeat at phone width and keep the screenshots with the deployment record. Verify the footer source link and provider credits against the artifact.

Select a city and submit a nearby category search. Verify the location and its OpenStreetMap source link. Toggle effects, check reduced motion, and display the dated Kuala Lumpur to Petaling Jaya driving route. Verify the toll notice, distance, time estimate and route line on the map, then clear it. When using a configured route service, select two cities, set their roles, choose a mode and request a fresh route. [Provider and browser test configuration](../preview/README.md)

Review the data limits before public use. The Open-Meteo free endpoint is for non-commercial use. The map and data remain subject to their provider and attribution terms. [Roamry provider notes](roamry/providers.md)
