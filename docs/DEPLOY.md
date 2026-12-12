# Deploy the Roamry preview

The standalone preview runs on static hosting. The app serves the world map, GeoNames city search, Open-Meteo weather, and a travel journal stored in the visitor's browser. The full TREK-derived application requires a separate persistent server. [Hosted preview](https://roamry-travel.surekite130.chatgpt.site/) · [Explore](https://roamry-travel.surekite130.chatgpt.site/public/explore/)

## Build an artifact

Use a clean source checkout at the commit you intend to publish. Install the locked npm workspaces with the Node.js version in [CONTRIBUTING.md](../CONTRIBUTING.md). The build requires `curl` and `unzip` when fetching the GeoNames archive.

```sh
npm ci
node --test preview/*.test.mjs
node preview/build.mjs
```

The output is `preview/dist/`. Keep the full directory, including `.nojekyll`, `public/explore/index.html`, `LICENSE.txt`, `NOTICES.txt`, and the vendor notices. The compiled page links to the exact source commit. Publish that commit to GitHub before sharing the artifact. Keep the built artifact and its Git revision together for rollback. To build another release, rename the existing output or pass an empty output directory to `preview/build.mjs`.

## GitHub Pages

GitHub Pages can host this public repository on GitHub Free. On first setup, push the contents of `preview/dist/` to the root of a dedicated `gh-pages` branch. Use a separate artifact checkout so the application branches keep their source and history. Keep `.nojekyll` at the branch root and review the artifact commit before pushing.

A repository admin then opens [Settings → Pages](https://github.com/jliing/Roamry/settings/pages), selects **Deploy from a branch**, and chooses **`gh-pages` / `(root)`**. Wait for GitHub's Pages deployment to complete and use the URL displayed in Settings. The project URLs are `/Roamry/` and `/Roamry/public/explore/` on `jliing.github.io`. The integration used for development lacks the admin permission to enable Pages. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

Update the artifact branch with an ordinary commit for each release. To roll back, revert its latest release commit, push, and verify the replacement deployment after GitHub reports success.

## Cloudflare Pages

An operator with a Cloudflare account can create a **Direct Upload** Pages project on the Free plan and upload `preview/dist/`. Use the production URL issued by Cloudflare and the `/public/explore/` path. To roll back, open the deployment history, select the prior verified production version, and choose **Rollback to this deployment**. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Managed preview

For the existing ChatGPT Sites project, publish the `dist/` directory with the project's static hosting manifest. Keep the published artifact and corresponding source SHA together. To restore an earlier release, select its saved version and redeploy it, or upload the retained artifact from that release. The public setting allows opening the preview without an account.

## Verify publication and rollback

Open the base URL and the canonical `public/explore/` directory URL beneath it in a signed-out browser. Check that both return HTTP 200, the application's CSS and modules load, and map tiles render. Search for Kuala Lumpur, select it, and check the current and hourly weather readouts. Save a temporary journal entry, reload to verify it persists, then delete the test entry. Repeat at phone width and keep the screenshots with the deployment record. Verify the footer source link and provider credits against the artifact.

Select a city and submit a nearby category search. Verify the location and its OpenStreetMap source link. Toggle effects, check reduced motion, and display the dated Kuala Lumpur to Petaling Jaya driving route. Verify the toll notice, distance, time estimate and route line on the map, then clear it. When using a configured route service, select two cities, set their roles, choose a mode and request a fresh route. [Provider and browser test configuration](../preview/README.md)

Review the data limits before public use. The Open-Meteo free endpoint is for non-commercial use. The map and data remain subject to their provider and attribution terms. [Roamry provider notes](roamry/providers.md)
