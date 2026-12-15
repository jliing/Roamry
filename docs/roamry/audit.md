# Roamry source and release audit

## Phase 7 review · 2026-12-14

This review distinguishes the deployed static [V0.7 source](https://github.com/jliing/Roamry/tree/31666fcf2b0de0ce399739b6eb7564355dfab7dc) and the [full application backport](https://github.com/jliing/Roamry/pull/23). No signed-in server, migration or plugin process runs on Pages. Keep the authenticated build out of public service until its CI, permissions, migration rehearsal and distribution gates are met.

### Security delta

[TREK 5.2.2](https://github.com/liketrek/TREK/releases/tag/v5.2.2) already invalidates reset links after email changes and revokes trip and Journey room access on existing connections. [TREK 5.3.0](https://github.com/liketrek/TREK/releases/tag/v5.3.0) lists the following 19 advisories plus [MCP scope restrictions](https://github.com/liketrek/TREK/pull/3359). The table records upstream evidence and backport scope. Check the PR for acceptance status. Retain 5.2.2 UI, schema history and Roamry guest routes. Exclude unrelated Places, Atlas, paid integrations and PostgreSQL toolchain upgrades.

| Advisory | Required control | Upstream patches |
| --- | --- | --- |
| [GHSA-gr9p-7cp3-r862](https://github.com/liketrek/TREK/security/advisories/GHSA-gr9p-7cp3-r862) | Plugin connection option integrity and process isolation | [3c2dc514](https://github.com/liketrek/TREK/commit/3c2dc51439d8ba4c6d3b2ac6a5f7c5c9e7fee0be) · [c22c464e](https://github.com/liketrek/TREK/commit/c22c464e68597330bdc6c189a8e6a17b152d18cf) · [871135ed](https://github.com/liketrek/TREK/commit/871135edeb6786015a496706358fbe87e7b9c2bd) |
| [GHSA-p25v-mpr7-w3vj](https://github.com/liketrek/TREK/security/advisories/GHSA-p25v-mpr7-w3vj) | Disable plugin SQLite access | [75cc0a4d](https://github.com/liketrek/TREK/commit/75cc0a4de28ede7ae439ab9c6082461c2449efb5) |
| [GHSA-3pm6-xf6w-wc33](https://github.com/liketrek/TREK/security/advisories/GHSA-3pm6-xf6w-wc33) | Trusted origins for browser writes | [7f18899d](https://github.com/liketrek/TREK/commit/7f18899dd74277300c086117c018a080a45e01bd) · [14d84d3c](https://github.com/liketrek/TREK/commit/14d84d3c8cd0b49471e699cb2987a1096914fe03) · [2ac8b868](https://github.com/liketrek/TREK/commit/2ac8b8687078dcc008fd25ca72a1e362150e6c7d) · [91637a09](https://github.com/liketrek/TREK/commit/91637a09c481982163085a0ccc74afc3d7d9ea8e) · [bd75b50f](https://github.com/liketrek/TREK/commit/bd75b50f33e176965b511c7b765ac60be6b3dafc) |
| [GHSA-vcgw-qrm5-q3px](https://github.com/liketrek/TREK/security/advisories/GHSA-vcgw-qrm5-q3px) | Plugin policy intrinsic capture | [3c2dc514](https://github.com/liketrek/TREK/commit/3c2dc51439d8ba4c6d3b2ac6a5f7c5c9e7fee0be) · [871135ed](https://github.com/liketrek/TREK/commit/871135edeb6786015a496706358fbe87e7b9c2bd) |
| [GHSA-c6pc-q4cv-qvwh](https://github.com/liketrek/TREK/security/advisories/GHSA-c6pc-q4cv-qvwh) | Invocation identity and declared settings | [5141b0ec](https://github.com/liketrek/TREK/commit/5141b0ecbbd1b4fc1aa15a86d6384a28987bd834) · [21cea519](https://github.com/liketrek/TREK/commit/21cea51996b34e7f3dda64578b1a16da21825bb7) · [30d256ea](https://github.com/liketrek/TREK/commit/30d256ea5ddf7e47477d32dd3d04c787320d8b37) · [bab9134d](https://github.com/liketrek/TREK/commit/bab9134d05649127d5527a7eaa1bd95fda79f9a2) · [7f4f4668](https://github.com/liketrek/TREK/commit/7f4f4668a35af3bcbbb2c4157d65c700297a4910) |
| [GHSA-mjh6-fj9w-5427](https://github.com/liketrek/TREK/security/advisories/GHSA-mjh6-fj9w-5427) | Passkey-only MFA and recovery | [02fbd1f6](https://github.com/liketrek/TREK/commit/02fbd1f6ccb3af15755c3d092b97e22e530faa83) · [34298c2a](https://github.com/liketrek/TREK/commit/34298c2af3bf3c4686758ce1f903fdcf3e69dc15) · [8b197aba](https://github.com/liketrek/TREK/commit/8b197abacd0dca53d282ff74f0a515366ad06eff) · [b5442f3e](https://github.com/liketrek/TREK/commit/b5442f3e236cf1ce4bdeed1ba65525d774118189) · [8b04e85e](https://github.com/liketrek/TREK/commit/8b04e85eabd239d301fb7973a115cbf4d46f6571) |
| [GHSA-jqqp-m2mg-p22f](https://github.com/liketrek/TREK/security/advisories/GHSA-jqqp-m2mg-p22f) | Verified OIDC mailbox matching with case-sensitive local part | [1ff8a814](https://github.com/liketrek/TREK/commit/1ff8a814ae31f95aa13c403a01970c4bf8e174d6) · [c22c464e](https://github.com/liketrek/TREK/commit/c22c464e68597330bdc6c189a8e6a17b152d18cf) |
| [GHSA-44mc-35h7-v588](https://github.com/liketrek/TREK/security/advisories/GHSA-44mc-35h7-v588) | Historical signup address trust migration | [0be00437](https://github.com/liketrek/TREK/commit/0be004370e2f6ac9723b836fe1d72ef3bfa1879e) |
| [GHSA-g6cr-f6rq-3vcv](https://github.com/liketrek/TREK/security/advisories/GHSA-g6cr-f6rq-3vcv) | OIDC-only setup and invite policy | [c0b28dd4](https://github.com/liketrek/TREK/commit/c0b28dd4dafe054a0501758ebbb5fc08bed88f99) |
| [GHSA-g6gj-cxg7-3qfc](https://github.com/liketrek/TREK/security/advisories/GHSA-g6gj-cxg7-3qfc) | Image type validation and safe response types | [24ddc3e4](https://github.com/liketrek/TREK/commit/24ddc3e4b09d825b9ff60ca4226df1e39e54fa2a) · [3089aee5](https://github.com/liketrek/TREK/commit/3089aee593ef92f01b100ad71ce9ce87667f077f) |
| [GHSA-vvr3-5268-296j](https://github.com/liketrek/TREK/security/advisories/GHSA-vvr3-5268-296j) | Explicit passkey origins | [d5a3404c](https://github.com/liketrek/TREK/commit/d5a3404c47dc3fdbc78740d675a1697968c03b8c) · [f7847bf2](https://github.com/liketrek/TREK/commit/f7847bf22c8e8a8449fa49cc8b10f078c5913aaa) |
| [GHSA-hw83-qgr5-c54r](https://github.com/liketrek/TREK/security/advisories/GHSA-hw83-qgr5-c54r) | MCP tool, prompt and calendar read scopes | [849d13f5](https://github.com/liketrek/TREK/commit/849d13f5d945f28b640dccb3bec24f0250b41b77) · [337770be](https://github.com/liketrek/TREK/commit/337770be5a56373aea4316e8a9c3a5fe75d70fc2) · [617e2e5a](https://github.com/liketrek/TREK/commit/617e2e5afd183e1591aeb04c9fa74c79a7e55049) · [3d1e4b4d](https://github.com/liketrek/TREK/commit/3d1e4b4db89abe76f67c8e90cfa8da92393bf66c) · [c4bc907e](https://github.com/liketrek/TREK/commit/c4bc907ed6870b9d33dd1e005849e971cd765e99) · [6a328bd9](https://github.com/liketrek/TREK/commit/6a328bd97042321b65ba875da4c29dfecb99d238) · [789d0a88](https://github.com/liketrek/TREK/commit/789d0a88a07509f626d0d426e00b331068caedbd) · [6582e1e1](https://github.com/liketrek/TREK/commit/6582e1e1b591bd12e7e8ee0f0d5eb9af05019b41) · [637636bb](https://github.com/liketrek/TREK/commit/637636bb2ed11da24b0c8ec8bceba722b0ddfe00) · [606e5826](https://github.com/liketrek/TREK/commit/606e582674ca923846389a723d0f752effe2f07f) |
| [GHSA-2xrw-xfhf-39x5](https://github.com/liketrek/TREK/security/advisories/GHSA-2xrw-xfhf-39x5) | Trip membership for original photos | [b6586322](https://github.com/liketrek/TREK/commit/b658632216191bd4c3dde1c8ac45e3e9144ac02f) |
| [GHSA-322x-2rr4-47fj](https://github.com/liketrek/TREK/security/advisories/GHSA-322x-2rr4-47fj) | Bounded decoding and thumbnail generation | [28eea685](https://github.com/liketrek/TREK/commit/28eea68559e93ee1c964db461e190854cc26fb2b) · [6e6671ca](https://github.com/liketrek/TREK/commit/6e6671cab7f0ef61d6122b0fa6d7f7ce76691d9f) · [860b3ff1](https://github.com/liketrek/TREK/commit/860b3ff145a465f17926c316eea89c5a4f61d489) · [fa69d7eb](https://github.com/liketrek/TREK/commit/fa69d7ebd0fe17f1a2b0991e2896e07b1f00d241) |
| [GHSA-r324-55w3-979x](https://github.com/liketrek/TREK/security/advisories/GHSA-r324-55w3-979x) | Bind notification credentials to the configured server | [e5f5da46](https://github.com/liketrek/TREK/commit/e5f5da462e268148757d97a67550c74f22880f25) · [f1917bbb](https://github.com/liketrek/TREK/commit/f1917bbb0eafff8626394ac843b20049bdb1b7c2) · [c3bcdc57](https://github.com/liketrek/TREK/commit/c3bcdc57b363af4ac733232a7791a1f5c400b648) |
| [GHSA-w8xc-xpp4-w66v](https://github.com/liketrek/TREK/security/advisories/GHSA-w8xc-xpp4-w66v) | Owner-only backup and restore staging | [1e5b5735](https://github.com/liketrek/TREK/commit/1e5b57359acb6c7d494f024a8b4c7da7c6592cb7) · [dcf30f98](https://github.com/liketrek/TREK/commit/dcf30f980e4425774581a8c022b282f1330aac47) · [b62aa538](https://github.com/liketrek/TREK/commit/b62aa5383bf623745ef04c8858b1528db9590bb4) · [06a7ad6f](https://github.com/liketrek/TREK/commit/06a7ad6f487b63fdf14ac8b92018733ad7e4e4a5) · [e6c1e0b9](https://github.com/liketrek/TREK/commit/e6c1e0b9b66e8483f51b72de3a51295f4acc1aaf) · [82d71b2d](https://github.com/liketrek/TREK/commit/82d71b2d23a5613292d0dd24db863c8b2f54f492) · [cf9bce3d](https://github.com/liketrek/TREK/commit/cf9bce3d21526de36d44b5b1c740b009fe5b85d2) · [e9247dad](https://github.com/liketrek/TREK/commit/e9247dad5b0503523e180f505ad1c959a2b7844e) · [def0617b](https://github.com/liketrek/TREK/commit/def0617b36d850493a07e680572211578a4e7d95) · [bc23ac67](https://github.com/liketrek/TREK/commit/bc23ac67e2bfee06598e6b692c0b5e10853ee0d4) |
| [GHSA-wc63-jv85-2q32](https://github.com/liketrek/TREK/security/advisories/GHSA-wc63-jv85-2q32) | Edit permission for Journey trip links | [ddedb66f](https://github.com/liketrek/TREK/commit/ddedb66f72888ad273bbff15db975d3bb854085e) · [8e9d107b](https://github.com/liketrek/TREK/commit/8e9d107b80abf28819a42ad34dcc4f8a049f190b) |
| [GHSA-3pvp-xwpr-h37p](https://github.com/liketrek/TREK/security/advisories/GHSA-3pvp-xwpr-h37p) | Album link removal scoped to owner | [4d3f7fd3](https://github.com/liketrek/TREK/commit/4d3f7fd355111b78140d5c87ee4738bdd83db266) |
| [GHSA-4xr2-4pvc-q6h9](https://github.com/liketrek/TREK/security/advisories/GHSA-4xr2-4pvc-q6h9) | Bridge replies bound to the active plugin document | [6e224cb7](https://github.com/liketrek/TREK/commit/6e224cb7a4190d05e2a26b7416ad740424b78753) · [eb4ace44](https://github.com/liketrek/TREK/commit/eb4ace44846cedac7ba3260e1a8be00ef76e19f9) |

Before upgrading an existing server, back up database and media, restore into a staging instance, review historical signup trust changes and verify existing OIDC identities. Declare exact `APP_URL`, `ALLOWED_ORIGINS` and `WEBAUTHN_ORIGINS` for the proxy and test a revoked session, an allowed write and rejected cross-origin writes. Check MFA recovery with a second administrator and verify local backup file ownership. Never roll a migrated database back by switching only the binary. Restore the matching data snapshot. No user database was migrated during this review.

### License inventory and operating terms

The December 15 root lock audit including development tools reported 13 moderate, zero high and zero critical findings. [React Router 7.18.7](https://registry.npmjs.org/react-router/7.18.7) retains MIT. Only the Capacitor CLI overrides [tar 8.1.8](https://registry.npmjs.org/tar/8.1.8) under BlueOak-1.0.0. It requires Node 22 or newer. Verified the registry integrity and extracted the CLI Android template with its CommonJS extract API on Node 24. Keep native release testing separate. [Playwright 1.65.1](https://registry.npmjs.org/playwright/1.65.1) is now a direct development dependency at the previously locked Apache-2.0 version. These local packages carry no metered API entitlement or subscription.

[GitHub audit on the same revision](https://github.com/jliing/Roamry/actions/runs/49436819834) counted 12 moderate across the root lock, five in the server/shared runtime subset and zero in SDK runtime. Do not add overlapping scopes. Registry results can differ between runs. Track the Hono adapter, glob, minimatch and terser trees before releasing the full application. Review upgrades against the MCP adapter and archive, lint and PWA tooling. The workflow exits unsuccessfully on high or critical findings. Branch protection is a separate repository setting.

The [per-path npm ledger](npm-licenses.tsv) covers both lockfiles in PR #23. It identifies the lockfile, full dependency path, version, license expression and development classification. There are **1,764** third-party paths in the root lock (935 dev-only) and **153** in the SDK (93 dev-only). Linked first-party workspaces are excluded. These are paths, including optional platforms, not unique packages or a statement that every component ships. The server adapter change from 1.19.17 to 1.19.19 follows [upstream](https://github.com/liketrek/TREK/commit/4ad926aafcd6bdfceeda7d15072bcfeb5ed6c5a4) under MIT. The baseline already locks cross-spawn 7.1.2, DOMPurify 3.5.1 and ws 8.23.2. Six tarball determinations and Mapbox product terms are marked separately in the ledger using the earlier package evidence below. Preserve notices, copyright and license choices. A declaration alone does not establish compatibility.

| Surface | Verified scope and limits |
| --- | --- |
| Static distribution | [Versioned vendor files](https://github.com/jliing/Roamry/tree/15cbac1355dd6c519c464d7d8d119bea8ba85de2/releases/31666fcf2b0de0ce399739b6eb7564355dfab7dc/vendor) include MapLibre GL 6.19.0 (BSD-3-Clause), Leaflet 1.9.4 (BSD-2-Clause), pbf 5.1.2 (BSD-3-Clause), @mapbox/vector-tile 3.0.0 (BSD-3-Clause) and @mapbox/point-geometry 1.1.0 (ISC). Local redistribution requires notices. These libraries have no hosted quota. |
| Full application | Hippocratic terms on React Leaflet and proprietary Mapbox GL remain distribution blockers pending replacement or clearance. Neither ships in the static artifact. Check LGPL replacement and source obligations, OFL fonts, MPL files and each image separately. Native platform and container transitive inventories require an actual target build. |
| Data | Retain OSM ODbL attribution, GeoNames CC BY 4.0 dataset attribution and checksum, route engine and operator credits, Open-Meteo CC BY 4.0, NWS source links and individual Wikimedia licenses. [Provider register](providers.md) and [routing terms](navigation-v02.md). No new provider. Hosted service limits can change. No commercial clearance or fresh quota verification for external map, weather or routing services is implied. Block those requests in the new layout check. |
| CI | This repository is public. Use only [standard GitHub-hosted public runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions), free under the public repository policy. No larger runners or paid artifacts. Existing [checkout](https://github.com/actions/checkout/blob/d23441a48e516b6c34aea4fa41551a30e30af803/LICENSE) and [setup-node](https://github.com/actions/setup-node/blob/249970729cb0ef3589644e2896645e5dc5ba9c38/LICENSE) use MIT. [Playwright 1.65.1](https://github.com/microsoft/playwright/blob/v1.65.1/LICENSE) is Apache-2.0 and runs locally with runner Chrome. No browser subscription. |
| Security tools | npm audit gates high and critical findings across the entire root lock including client and development tools, with separate server/shared and SDK runtime checks. The Node/Git snapshot check detects recognizable provider tokens and PEM key bodies without printing matches or sending files off-site. The public Firebase Android metadata is pinned to its exact unmodified upstream Git blob `9615c54`. No directory exemption. This does not scan history, arbitrary passwords or encoded data. |
| Alternatives | [Gitleaks CLI 8.30.1](https://github.com/gitleaks/gitleaks/blob/v8.30.1/LICENSE) is MIT and can scan locally without a hosted quota. Its [Action terms](https://github.com/gitleaks/gitleaks-action/blob/bcfb9cce635345aac9996cedc19b2de8e01b894f/LICENSE.txt) are distinct. Neither was installed. OSV, Trivy, CodeQL, CycloneDX, Syft, REUSE, ORT and ScanCode remain unevaluated candidates. No new service, keys or spending authorized. |

### Native and container dependencies outside the static release

Review scope includes [Android coordinates](../../client/android/app/build.gradle), [versions](../../client/android/variables.gradle), [Swift packages](../../client/ios/App/CapApp-SPM/Package.swift) and the [image recipe](../../Dockerfile). These are direct declarations. Native dependency resolution, OS packages and their notices depend on the built targets.

| Components | License evidence and release condition |
| --- | --- |
| AndroidX appcompat, coordinatorlayout, core-splashscreen, browser, biometric, core-ktx, Glance appwidget and material3, Compose BOM, material3, material-icons-extended, ui-tooling-preview, activity-compose, window, sharetarget, test ext JUnit and Espresso core | [AndroidX Apache-2.0](https://github.com/androidx/androidx/blob/androidx-main/LICENSE.txt). Retain component notices. Check resolved BOM versions before shipping. |
| Android Gradle plugin 8.13.0, Kotlin Gradle and Compose compiler plugins 2.2.21, Cordova Android 14.0.1 | Apache-2.0. Preserve tool and bundled notices. Inspect any generated Cordova plugin dependencies separately. |
| Firebase Messaging 24.1.2 and Play Billing 8.3.0 | [Firebase SDK Apache-2.0](https://github.com/firebase/firebase-android-sdk). Google service terms are separate. Play Billing is proprietary. No authorization to enable billing or assume a free service entitlement. Block native distribution pending terms review. |
| Android test JUnit 4.13.2 and org.json 20250517 | [JUnit EPL-1.0](https://github.com/junit-team/junit4/tree/r4.13.2) and [JSON-java public domain dedication](https://github.com/stleary/JSON-java/tree/20250517). Test scope. |
| Capacitor Android, Swift PM 8.5.2 and action-sheet, app, dialog, filesystem, haptics, keyboard, share, splash-screen, status-bar | MIT under the [Swift package](https://github.com/ionic-team/capacitor-swift-pm/tree/8.5.2) and npm ledger. Keep bundled notices. |
| Node 24, Go 1.26, gosu, dumb-init, wget, SQLite and PostgreSQL client 18 | MIT plus bundled notices, BSD-3-Clause, Apache-2.0, MIT, GPL-3.0-or-later, public domain and PostgreSQL License respectively. Preserve corresponding source access for redistributed GPL binaries. |
| Alpine and Debian bases, tzdata, CA certificates, libkitinerary-bin and test storage image | Multiple component terms. Capture exact image digests and package copyright files and verify MinIO test image terms before reuse. No blanket distribution approval. |

### AGPL network release checklist

- [x] Preserve upstream copyright, AGPL-3.0 and third-party notices. Keep Roamry changes public. Both Pages entry documents link to the exact source tree, license and credits.
- [x] Verify that both entry documents load the same source-versioned assets. Keep the build scripts, dependency locks, attribution and previous release available. [Rollback guide](../DEPLOY.md).
- [ ] Before operating any modified account service, offer every remote user prominent no-charge access to the corresponding server and client source under [AGPL §13](https://www.gnu.org/licenses/agpl-3.0.html#section13). Include modifications, installation and build scripts, interface definitions and the exact deployed revision. Do not publish credentials or private data. Verify the link without logging in after each release.
- [ ] Resolve full-app license conflicts and complete a target-specific inventory of native, OS, image and bundled font dependencies before distributing those artifacts.

## Historical Phase 1 findings

All sections below describe the earlier snapshot. The Phase 7 register above supersedes those dependency counts and release decisions.

### Baseline

Roamry `main` and [TREK `main`](https://github.com/liketrek/TREK/tree/a4446f16bed419279182f02a2684d737cdb01b2e) pointed to `a4446f16bed419279182f02a2684d737cdb01b2e` at the start of Phase 1 (TREK 5.2.2). Roamry retains the upstream AGPL-3.0 license, copyright references, third-party notices, and trademark policy. The audit covers the checkout inventory, key feature and permission paths, pipeline configuration, and locked dependency metadata. Release acceptance also requires deployed-instance verification and review of distributed assets and licenses.

## Release findings

| Finding | Impact and verification required |
| --- | --- |
| Guest access | The existing map, weather, routing and transit APIs are protected. Keep `GlobalAuthGuard` and the boot-time route allowlist in effect. The new guest map has no server-side provider endpoint and no access to trips, account credentials, or journals. |
| Runtime redistribution | React Leaflet declares Hippocratic-2.1 and the optional Mapbox renderer ships a proprietary license. Resolve compatibility and verify which code the release build distributes. See dependency inventory below. |
| Upstream identity | The upstream trademark policy excludes logos and marks from the code license. Audit app icons, PWA/native metadata, store material, images, and source links before distributing a Roamry build. Preserve upstream attribution. |
| Provider use | Review hosted service policies separately from source licenses, including commercial constraints and fair-use budgets. The guest map uses OpenFreeMap with the inherited standard OSM raster fallback. Confirm attribution, caching and traffic policy for that fallback before public hosting. See [provider research](providers.md). |
| Public hosting | A release needs an approved host, a source link for the deployed revision, HTTPS, environment-scoped credentials, backup and restore checks, and a verified private-data boundary. Provision the first admin privately, configure registration, and verify proxy hops for rate-limit identity. The inherited auth service can assign admin to the first registered account. An owner-only development preview does not establish public availability. |
| CI and publication | Phase 1 adds `develop` to existing validation. Keep upstream release jobs and public publication separate from validation. |

## Functional inventory
### 服务端与客户端能力核查

- **匿名访问和权限。** `client/src/App.tsx:479` 将登录、显式行程分享 `/shared/:token` 和显式手账分享 `/public/journey/:token` 放在公开路由。行程规划器经 `ProtectedRoute`。`server/src/nest/maps/maps.controller.ts:53`、`weather/weather.controller.ts:23` 和 `transit/transit.controller.ts:24` 对现有 API 使用 JWT。名为 Public API 的集成接口也需要有权限范围的长效令牌，见 `server/src/nest/public-api/api-token.guard.ts`。公开 MVP 需有独立受限入口，继续使用现有账号和行程访问控制。用于可分享页面的媒体应继续经专用访问校验和去位置元数据处理，见 `server/src/nest/journey/journey-public.controller.ts`。
- **地图与发现。** `server/src/nest/maps/maps.service.ts` 已有 TREK Places、Photon、OSM Nominatim/Overpass、Wikimedia、可选 Google/Amap 的搜索与附近查询。合并排序和同名地物处理见 `maps-merge.helpers.ts`，索引客户端有请求上限、超时、熔断器、可配置 URL 和禁用选项，见 `trek-places.client.ts`。继承的索引默认是 places.liketrek.com，公开流量前需确定其适用条款与配额。搜索相关性可以先作为排序依据，有来源的热度指标需另行建立。
- **天气。** `server/src/nest/weather/weather.impl.ts` 已按坐标和日期取 Open-Meteo 当前、按日与逐小时预报以及历史，含超时、正文大小上限、合并在途请求和有期限的缓存。 `wind.service.ts` 单独提供逐小时风速、阵风、风向和预报期限。 `client/src/components/Weather/WeatherWidget.tsx` 为已选行程日期与地点显示天气并重验证缓存。现有天气响应的当前值缺少供应商数据时间和昼夜字段，档案数据部分仍返回 `type: 'forecast'`，缺 WMO 代码时会从温度和降水估计天气描述。新地图天气使用供应商的有效时间、当前与未来字段，以及明确的缺失状态。WMO 服务端描述目前在德语与英语间切换，前端本地化需要复用天气代码。动态地图效果需单独实现与验证。
- **路网与公交。** `client/src/components/Map/RouteCalculator.ts` 通过每交通方式的 OSRM 配置和 Valhalla 获得路线形状与各段距离、时长，并区分缓存引擎。 `tripRouteGeometry.ts:210` 用直线连接尚未路由或路由失败的地点并将其排除在距离与时长汇总外。 `server/src/nest/transit/transit.service.ts` Route API 返回来源并缓存，默认 Transitous，可由管理员配置 Google。 `transit-itinerary.helpers.ts` 验证获取的方案， `client/src/components/Planner/TransitSearchPanel.tsx:400` 在实时字段缺失时显示时刻表。状态因此需根据实际数据覆盖另行判断。 `server/src/nest/flight-live/flight-live.feeds.ts` 独立接入 adsb.lol/adsb.fi 的飞机位置，并含供应商限制与访问预算。飞机位置是航班特定数据，无法推断道路或其他公交延误。
- **AI。** `server/src/nest/assistant/assistant.controller.ts` 已按功能开关、JWT 和行程权限保护对话、决策、已找到地点、建议与撤销接口。 `assistant.prompt.ts` 要求通过 `search_place` 获取真实地点， `assistant-found-places.service.ts` 从工具结果解析地点引用并生成待批准操作。应复用现有工具和审核入口，新增可验证的数据来源约束和预算、营业窗口、住宿、交通矩阵、天气变化的确定性求解。Ollama/OpenAI 兼容服务已有配置，见 `server/src/nest/llm-parse/router/ollama-format.client.ts` 和 `wiki/AI-Connections.md`。
- **手账与隐私。** `server/src/nest/day-notes/day-notes.controller.ts` 的每日笔记继承编辑权限， `server/src/nest/memories/memories-access.service.ts` 按素材所有权、手账或行程共享授权。 `client/src/components/Journey` 已有日记编辑、照片筛选、地图图层和录制路线， `client/src/components/Studio` 已有纪念册、照片卡片、旅行图形、贴纸、导出与印刷检查。优先添加 Roamry 样式和邮戳元素，复用既有数据模型。 `client/vite.config.js:261` 将有账号数据的 API 设为仅网络访问，离线读由按用户隔离的 IndexedDB 提供。公开天气、路线或探索的缓存应保留此隔离。
- **移动端与本地化。** `client/src/mobile` 提供专门的触摸与响应式布局， `client/src/native/geolocation.ts` 适配原生定位， `client/android`、`client/ios` 和 `client/capacitor.config.ts` 为原生外壳。PWA manifest 和 Workbox 配置在 `client/vite.config.js:283`，现有原生应用 ID `com.liketrek.trek`、应用名与资源属于上游发行标识。Roamry Store 发行需要独立标识、签名、链接验证与真机验证。 `shared/src/i18n/languages.ts` 含英语与简体、繁体中文，现有印尼语不替代 Bahasa Melayu。新增 `ms` 时覆盖移动壳与 PWA 所用的核心文案，并验证语言选择与持久化。

### 已有测试与发布前覆盖

- 服务端单测已有天气实现、缓存和风数据（`server/tests/unit/nest/weather`）、公交供应商与合约、道路路由、AI 对话与授权、日记、手账与公用素材。 `server/tests/e2e/weather.e2e.test.ts`、`transit.e2e.test.ts`、`roadtrip.e2e.test.ts`、`assistant-roadtrip.e2e.test.ts` 与 `journey.e2e.test.ts` 覆盖接口，PostgreSQL 单独有一组测试矩阵。
- 客户端已有 `WeatherWidget.test.tsx`、`VectorBasemap.test.tsx`、`client/src/native/geolocation.test.ts`，以及 Journey 与 Studio 的细分组件测试。Playwright 包括 `client/e2e/login.public.spec.ts`、`trip-planner.spec.ts`、`mobile-day-swipe-2051.spec.ts` 和 Chromium/WebKit 快照。正式发布还需针对匿名游览、当前与预报明确区分、所有外部服务失败、各语言与深色模式、PWA 安装，以及真实 iOS 和 Android 运行做验证。测试夹具能覆盖代码路径，公共服务烟雾测试负责证实真实数据。
- `.github/workflows/test.yml`、`security.yml` 与 `lint-prettier.yml` 在基线只匹配 main/dev。上游镜像、商店、Wiki 和 SDK 发布有仓库及触发限制。 `develop` 的 CI 需明确开启，建立独立的 Roamry 发布流程前核对供应商条款和 AGPL 对应源码链接。
## 依赖、许可证与分发

审计基线为 `a4446f16bed419279182f02a2684d737cdb01b2e`。应用源码沿用 TREK 的 AGPL-3.0，插件 SDK 的独立许可证是 MIT。保留根目录 `LICENSE`、`NOTICE.md`、`TRADEMARKS.md` 和 SDK 的许可证。面向网络用户部署修改版应用时，提供与运行版本对应的源码入口。TREK 标识的使用遵循上游商标政策。 [AGPL-3.0 §13](https://www.gnu.org/licenses/agpl-3.0.html#section13) · [TREK 商标政策](https://github.com/liketrek/TREK/blob/a4446f16bed419279182f02a2684d737cdb01b2e/TRADEMARKS.md)

| 范围 | 盘点结果 |
| --- | --- |
| npm 根锁文件 | 1,769 个第三方包路径，含 939 个仅开发依赖与 830 个其余路径，包括可选和平台专用依赖。MIT、Apache-2.0、ISC、BSD 等占多数，另有 OFL、MPL、LGPL 和受额外条款约束的组件。按锁文件路径计数，实际安装与打包集合取决于工作区、操作系统和构建配置。 |
| npm 插件 SDK 锁文件 | 153 个第三方包路径，含 93 个仅开发依赖。声明包括 MIT、MPL、ISC、Apache-2.0、BSD 及并列选项，未发现缺少许可证字段的包路径。 |
| npm 缺项核实 | 五个缺少字段的包 `busboy@1.6.0`、`exif-parser@0.1.12`、`iso-3166-2@1.0.0`、`streamsearch@1.1.0`、`thirty-two@1.0.2` 的发布 tarball 均附 MIT 文本。`react-leaflet-cluster@4.1.3` 的 `SEE LICENSE` 也解析为 MIT，仍依赖下文的 React Leaflet。 |
| 系统和原生依赖 | 已盘点 Docker、Compose、Helm、Gradle 和 SwiftPM 的声明入口。发布前按实际镜像摘要和制品生成 SBOM，覆盖 Go 构建的 gosu、基础镜像及 Debian 软件包、Capacitor、AndroidX、Firebase、Play Billing、SwiftPM 和直接随包分发的字体，记录许可证及归属。Gradle 与 SwiftPM 的传递依赖、操作系统包及构建制品尚未逐项确认。 |

**公开发布门槛**

- `react-leaflet@5.0.0` 与 `@react-leaflet/core@3.0.0` 的发布包包含 Hippocratic-2.1 及额外使用条件。公开构建中的 AGPL 兼容性待解决。评估迁移至 MapLibre 或直接使用 BSD-2-Clause 的 Leaflet，并验证现有地图功能。 [React Leaflet npm 发布包](https://registry.npmjs.org/react-leaflet/-/react-leaflet-5.0.0.tgz) · [React Leaflet core npm 发布包](https://registry.npmjs.org/@react-leaflet/core/-/core-3.0.0.tgz) · [Leaflet 许可证](https://github.com/Leaflet/Leaflet/blob/main/LICENSE)
- `mapbox-gl@3.32.0` 的发布包按 Mapbox 产品条款授权，要求有效账户及与相关产品配合使用。默认样式配置不会移除构建内的独立 Mapbox 代码块。公开版需检查 JavaScript、PWA 预缓存、Docker 和原生制品的实际内容，并决定发布构建如何排除该依赖。 [Mapbox GL npm 发布包](https://registry.npmjs.org/mapbox-gl/-/mapbox-gl-3.32.0.tgz) · [Mapbox 产品条款](https://www.mapbox.com/legal/service-terms)
- `heic-to@1.6.7` 发布包附 LGPL-3.0-or-later 文本，libvips 平台包也声明 LGPL。发布时需要核对相应源码、通知和替换或重链接要求，与分发方式匹配。OFL 字体、MPL 包及地图数据署名也需要核对实际制品。 [heic-to npm 发布包](https://registry.npmjs.org/heic-to/-/heic-to-1.6.7.tgz) · [LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.html) · [上游归属声明](https://github.com/liketrek/TREK/blob/a4446f16bed419279182f02a2684d737cdb01b2e/NOTICE.md)

## Security and performance baseline

The baseline tracks 14,887 paths across the client, server, shared contracts,
native projects, standalone SDK, deployment files and upstream guides. The
guest map is loaded as a route chunk. It defers the existing map renderer until
the route is opened and keeps device coordinates in memory for that visit.
The Phase 1 production web build precached 473 entries (about 61 MiB).
Measure the first-install cost on mobile before setting a production budget.

The npm advisory snapshot on 2026-12-09 returned these package counts. They
reflect the registry's report at audit time and can change independently of
the lockfile.

| Audit scope | Moderate | High | Critical |
| --- | ---: | ---: | ---: |
| All root workspaces, including development dependencies | 12 | 5 | 1 |
| Root workspaces with development dependencies omitted | 6 | 4 | 1 |
| Server and shared workspaces with development dependencies omitted | 6 | 3 | 1 |
| Standalone SDK with development dependencies omitted | 0 | 0 | 0 |

The CI repair raised the cross-spawn, DOMPurify and ws dependency floors.
The server and shared runtime audit then reported six moderate findings and
zero high or critical findings. The standalone SDK remained at zero.

Treat high and critical findings in release inputs as deployment work. Check
their actual presence in the browser and server artifacts, apply compatible
updates, and rerun the advisory and regression checks. The Phase 1 change
introduces no npm dependencies.

The code and lockfile audit establishes a release baseline. A production audit
still needs the selected build's SBOM, provider availability checks, and
target-environment performance measurements for cold start, cache hit rates,
database queries, and mobile rendering.
