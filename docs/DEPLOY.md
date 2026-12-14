# Deploy the Roamry preview

[Roamry](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [V0.1 backup](https://roamry-travel.surekite130.chatgpt.site/)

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

Use a clean dedicated checkout of the current Pages branch. Build first, then stage the site from the source root. The staging script adds a new directory under `releases/<source commit>/`. Both entry pages load code and styles from the same revision. Keep earlier assets reachable while old HTML may still be cached.

```sh
git clone --single-branch --branch gh-pages https://github.com/jliing/Roamry.git ../roamry-pages
node preview/stage-pages.mjs preview/dist ../roamry-pages
git -C ../roamry-pages add -A
git -C ../roamry-pages diff --cached --stat
```

Review the changes and test the staged site with a local static server. Install Chromium for Playwright or set `ROAMRY_CHROMIUM` to its executable. For the manual browser check run `node preview/tests/release.browser.mjs http://127.0.0.1:3076 "$(git rev-parse HEAD)" ../screenshots-before` if the staged checkout is served on port 3076. It accesses live maps, weather and nearby data. Test a new route manually. For light, supervised testing only, the optional last argument `--request-one-route` requests a single walking route. Keep these checks out of scheduled jobs.

```sh
git -C ../roamry-pages commit -m "Publish Roamry from $(git rev-parse HEAD)"
git -C ../roamry-pages push origin gh-pages
```

For a theme change, also run the [three-width contrast and layout checks](design/DESIGN_SYSTEM.md#verification-before-and-after-publication) before and after publication.

After Pages finishes building, repeat the check with `https://jliing.github.io/Roamry`, the published source SHA and another screenshot directory. Only mark the release verified after both paths and viewport checks pass.

### Roll back GitHub Pages

Use a clean, up-to-date checkout of `gh-pages`. Choose a previously verified **artifact commit**. The last verified version before V0.7 is [b9ded31](https://github.com/jliing/Roamry/commit/b9ded31d93ff8f279a394c9ea76061d8855facf4). The old UI cannot display IndexedDB entries. Preserve browser storage through rollback and redeploy V0.7 to view them again. The commands below switch the entry pages and credits back to that version. Keep the original root assets for this rollback and retain versioned resources for visitors with cached HTML. Run them from the artifact checkout root, and stop if the branch or clean status check fails.

```sh
test "$(git branch --show-current)" = gh-pages &&
  test -z "$(git status --porcelain)" &&
  git pull --ff-only origin gh-pages &&
  git restore --source=b9ded31d93ff8f279a394c9ea76061d8855facf4 --staged --worktree -- index.html public/explore/index.html LICENSE.txt NOTICES.txt &&
  git diff --cached --stat
```

Once the staged changes match the intended rollback, publish the restore commit.

```sh
git commit -m "Restore verified Roamry Pages artifact b9ded31" &&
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
