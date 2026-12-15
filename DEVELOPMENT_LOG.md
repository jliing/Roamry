# Roamry development log

## 2026-12-15 · Phase 7 verification

The executor recovered. Rechecked develop and the feature head before integrating [#24](https://github.com/jliing/Roamry/pull/24) into [#23](https://github.com/jliing/Roamry/pull/23). The final security head `4e66240e` declares Playwright directly, patches React Router and scopes tar 8.1.8 to Capacitor. The [license ledger](docs/roamry/npm-licenses.tsv) now covers 1,917 third-party npm paths. [Security Scan](https://github.com/jliing/Roamry/actions/runs/49436819834) found no high or critical npm findings. [Android and iOS](https://github.com/jliing/Roamry/actions/runs/49436819972) built successfully. Watch screenshots and widget previews were outside this run.

[Full regression](https://github.com/jliing/Roamry/actions/runs/49436819900) passed on the PR merge candidate, including all 20 client and server test shards, coverage, PostgreSQL 14 and 18, S3, both end-to-end shards, Docker and Helm. 40 jobs passed and Sonar was skipped. [Lint](https://github.com/jliing/Roamry/actions/runs/49436819870) passed. Merged #23 into develop at [4011f271](https://github.com/jliing/Roamry/commit/4011f2717e9737ad25ad39d2083e44fe3e24c644) with the same tree. Docker Scout did not run on develop.

The [Pages check](https://github.com/jliing/Roamry/actions/runs/49343693510/job/151845612251) passed 89 unit tests and three isolated browser suites. Public home and Explore returned 200 in Chromium at 1365 × 850 and 390 × 844 with both themes, three languages, license and exact source links. The live smoke check blocks external data requests. Static runtime files were unchanged. Keep Pages at `15cbac1` and preserve [rollback](docs/DEPLOY.md). No backend deployment, live migration or purchases.

## 2026-12-14 · Phase 7 decisions

The founder permanently cancelled Transport Status. Remove the backlog item and leave only distance and estimated journey time based on the engine's default speed model. The project will not implement live congestion, delay, disruption or closure reporting.

The old V0.1 Sites deployment was retired from public use. Sites access policy revision 3 was read back as custom with only the owner, no groups and zero external visitors. No Site version or journal was deleted. Browser storage is per origin. Closing the public endpoint prevents other users revisiting that origin until access is arranged.

Started from `develop` at `b5e23b5` and [Pages 15cbac1](https://github.com/jliing/Roamry/commit/15cbac1355dd6c519c464d7d8d119bea8ba85de2). The cloud executor failed initialization. Isolated GitHub branches preserved local work. [Security backport and CI](https://github.com/jliing/Roamry/pull/23) · [Dependency register](docs/roamry/audit.md). The current static release has no authenticated server and no server database migration.

## 2026-12-14 · V0.7 release verification

[PR #21](https://github.com/jliing/Roamry/pull/21) merged as `3c3cea9` after all five applicable checks passed. [Pages 15cbac1](https://github.com/jliing/Roamry/commit/15cbac1355dd6c519c464d7d8d119bea8ba85de2) serves [source 31666fc](https://github.com/jliing/Roamry/tree/31666fcf2b0de0ce399739b6eb7564355dfab7dc). [Home](https://jliing.github.io/Roamry/) and [Explore](https://jliing.github.io/Roamry/public/explore/) returned HTTP 200 and linked the expected source in Chromium on [desktop](docs/roamry/verification/journal/desktop-journal.png) and [mobile emulation](docs/roamry/verification/journal/mobile-journal.png) before and after deployment. [Rollback to b9ded31](docs/DEPLOY.md#roll-back-github-pages).

Fresh test profiles generated a two-day Kuala Lumpur itinerary, saved a stamped entry, checked the share preview, reloaded and deleted it. Desktop and mobile journal screenshots matched their respective staged captures byte for byte. The captures show test text and real POIs from OpenFreeMap, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Only numbered stops were available for these days. Map tiles, weather, nearby places, route editing, planner, languages and theme checks passed.

Chromium generated eight two-page PDFs across the two runs and two viewports. Text extraction confirmed that both outputs included both dates and the accommodation. Only the private journal included the test title and note. The separately reviewed clipboard preview omitted the hotel. No backups or PDFs were committed. Five targeted [server integration tests](server/tests/integration/journey.test.ts) passed, covering non-member reads, owner-only deletion, share token access and status updates. The first attempt ran out of temporary disk space before collecting tests. The retry used an in-memory temporary directory. These server checks do not establish account isolation on Pages.

## 2026-12-14 · V0.7 journal

[Usage and limits](preview/README.md#private-journal--v07) · [Access review](docs/roamry/journal-sync.md). The existing collaborative sharing model can grant linked members access. Keep personal entries local and transfer only through an explicit private backup.

25 focused Node checks passed across storage, planner snapshots, route geometry, routing, weather and share text. Offline Chromium verified original v1 bytes on reload, read-only fallback, a two-day saved plan, photos and stamps, album enlargement, print isolation, clipboard review, a separate clean profile, deletion, JSON round trip and rejection of conflicting or external image records. The test intercepted all requests and checked for private data. Test fixtures stay outside the release.

## 2026-12-14 · Weather release verification

[PR #19](https://github.com/jliing/Roamry/pull/19) merged as `45ec992` after five applicable checks passed. [Pages b9ded31](https://github.com/jliing/Roamry/commit/b9ded31d93ff8f279a394c9ea76061d8855facf4) served [source b80f883](https://github.com/jliing/Roamry/tree/b80f8835130cae630b14b3db6959130ea36aad2f) at [Home](https://jliing.github.io/Roamry/) and [Explore](https://jliing.github.io/Roamry/public/explore/). Both paths returned HTTP 200 and linked the expected source in Chromium before and after publication. Checks covered [desktop](docs/roamry/verification/weather/desktop-weather.png) at 1365 × 850 with WebGL and [phone emulation](docs/roamry/verification/weather/mobile-weather.png) at 390 × 844 without WebGL. Map, discovery, route editing, planning, budget, journal and language checks passed. [Rollback to 9c0a236](docs/DEPLOY.md#roll-back-github-pages)

In a separate phone session, Kuala Lumpur's forecast showed rain and an 85% peak precipitation probability. The [rain preview](docs/roamry/verification/weather/proposal.png) left all visits intact. [Confirm change](docs/roamry/verification/weather/confirmed.png) replaced only Station Cafe with Muzium Etnologi Dunia Melayu. Opening hours and admission price remained unknown. In New York, the browser made no alert request until the tester selected Check US alerts. One request returned a [Wind Advisory update](docs/roamry/verification/weather/nws.png). Changing cities cleared the bulletin. All screenshots are historical test evidence. Check the provider for current conditions and warnings.

Weather © [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Alerts from [NOAA National Weather Service](https://www.weather.gov/). Place data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/).

## 2026-12-14 · Trip weather and confirmation

[Usage and coverage](preview/README.md#weather-and-itinerary-changes). The 23 targeted tests passed. An offline Chromium phone test used a different browser timezone from the destination, checked weather dates with a missing third day, and verified both cancellation and explicit acceptance of rain and clear-weather alternatives. An edit invalidated the old proposal. The test also checked opt-in alerts and cleared them on location change.

A single live Kuala Lumpur query returned six upcoming hours and 16 daily records from 14 to 29 December. The NWS New York point check returned an actual Wind Advisory update. Both checks used the provider parsers. These observations are dated test evidence only. Never reuse them as an active warning or forecast.

## 2026-12-14 · Planner release verification

[PR #17](https://github.com/jliing/Roamry/pull/17) merged as `93c69fd` after five applicable checks passed. [Pages 9c0a236](https://github.com/jliing/Roamry/commit/9c0a2367381b68fc8dd7700a25fa9daa8c6de000) served [source 4a94b04](https://github.com/jliing/Roamry/tree/4a94b043161f8ee968428bc2275a8e542cbf4d77) at [Home](https://jliing.github.io/Roamry/) and [Explore](https://jliing.github.io/Roamry/public/explore/). Both paths returned HTTP 200 and linked the expected source in Chromium before and after publication. [Rollback to 4aadca6](docs/DEPLOY.md#roll-back-github-pages)

[Desktop day card](docs/roamry/verification/planner/desktop-day.png) at 1365 × 850 with WebGL and [phone day card](docs/roamry/verification/planner/mobile-day.png) at 390 × 844 in phone emulation without WebGL. Both sessions selected The St. Regis Kuala Lumpur, generated two days from live map records, checked each visit source link and confirmed day one stayed unchanged after regenerating day two. A group allowance of 480 MYR divided across two people and two days displayed 120 MYR per person per day. Hours, prices and uncalculated travel times remained unknown. Hotel return, route editing, tiles, weather, journal persistence and language switching passed. No AI or live routing requests were required.

Place data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/).

## 2026-12-14 · Deterministic planning

[Planner guide](preview/README.md#day-planner) · [Solver, deployment and model evaluation](docs/roamry/planner-evaluation.md)

The isolated phone test disabled AI, generated a two-day plan from attributed fixture records, edited and regenerated one day without changing the other, and rebuilt the original plan. A separate operator configuration in the same test checked a directed matrix, updated the schedule after calculating a route and invalidated leg times after an edit. Synthetic records stay in the test harness. The planner rejects missing provenance and renders no generated place facts.

The scheduler replayed the [local Monaco measurements](docs/roamry/regional-benchmark.md). The directed matrices reproduced A → D → B → C → A, costing 916 s driving, 1,960 s cycling and 5,180 s walking, including the return. These are offline benchmark probes. Public Pages has no matrix service. It keeps absent travel times unknown and consumes manually calculated route estimates. No external model or paid service was enabled.

## 2026-12-14 · Discovery release verification

[PR #15](https://github.com/jliing/Roamry/pull/15) merged as `5ad5b43` after all five applicable checks passed. [Pages 4aadca6](https://github.com/jliing/Roamry/commit/4aadca64eac0283a12dea66027de7d26bac273bd) serves [source 163430c](https://github.com/jliing/Roamry/tree/163430ca85b01e22c669aff3f791e7d9130a8ec5) at [Home](https://jliing.github.io/Roamry/) and [Explore](https://jliing.github.io/Roamry/public/explore/). Both returned HTTP 200 with versioned assets. [Rollback instructions](docs/DEPLOY.md#roll-back-github-pages) · [Previous release](https://github.com/jliing/Roamry/commit/76ba5a7f61dec74f4a1ac18de9a43abbad956a1f)

Chromium passed the release checks before and after publication at 1365 × 850 with WebGL and 390 × 844 in phone emulation without WebGL. Both found The St. Regis Kuala Lumpur through nearby search, loaded tiles and weather, edited a hotel-return itinerary, saved and deleted a journal entry across reload, and switched languages. No live route calculation was requested.

In mobile Chromium the public search distinguished the [British Museum](docs/roamry/verification/discovery/museum.png) from the stop and address. The article, Commons metadata and thumbnail loaded. Hours, website, price and record date stayed unavailable. The favorite survived reload and could be removed. The [address lookup](docs/roamry/verification/discovery/address.png) was captured in local preflight with a live Photon response.

The screenshots contain data from [Photon](https://photon.komoot.io/) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Museum excerpt by [Wikipedia contributors](https://en.wikipedia.org/?curid=4675), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Photo [British Museum from NE 2.JPG](https://commons.wikimedia.org/wiki/File:British_Museum_from_NE_2.JPG) by Ham, Wikimedia Commons, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), scaled for display.

## 2026-12-14 · Public discovery verification and follow-up

[PR #14](https://github.com/jliing/Roamry/pull/14) merged into develop. [Pages 76ba5a7](https://github.com/jliing/Roamry/commit/76ba5a7f61dec74f4a1ac18de9a43abbad956a1f) served [source 0240af5](https://github.com/jliing/Roamry/tree/0240af5265081db70baf2b030ddd6011ce6d2925) at [Home](https://jliing.github.io/Roamry/) and [Explore](https://jliing.github.io/Roamry/public/explore/). Both returned HTTP 200 in desktop Chromium and phone emulation. GeoNames city search, nearby hotels, weather, itinerary editing, journal persistence and languages passed. The public global search returned distinct OSM records for Trafalgar Square. A favorite survived reload and was removed. No Wikipedia excerpt or image was shown when the lookup was inconclusive.

A separate lookup found the British Museum and matching Wikipedia article. Its Commons record used a historical HTTP license identifier. The follow-up displays distinguishing source types and coordinates for ambiguous matches and checks legacy Commons metadata against the same strict CC allowlist. Thirteen focused checks passed, including mismatched license and hostname rejection. [Source rules](docs/roamry/discovery-sources.md) · [Deployment and rollback](docs/DEPLOY.md)

## 2026-12-14 · Place discovery and favorites

Expanded the three-language catalogue to fourteen discovery categories plus a hotel shortcut. [Source review](docs/roamry/discovery-sources.md) covers availability, record dates and licensing. The map error overlay no longer intercepts zoom controls. An isolated mobile Chromium test covers distance and visible-map searches, missing fields, credits, and favorite persistence and removal. A separate mobile check submitted a public London address once, received a Photon result and verified local save, reload and deletion. No paid account or extra quota was used.

## 2026-12-14 · Regional routing and hotel returns

[Home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [PR #12](https://github.com/jliing/Roamry/pull/12) · [Source 34eca07](https://github.com/jliing/Roamry/tree/34eca07ae8987e4918e40048cc7d587fc1b4dce5) · [Pages f6ff32a](https://github.com/jliing/Roamry/commit/f6ff32a3ee26000832849d808b88fbabe4775c87) · [Rollback](docs/DEPLOY.md#roll-back-github-pages)

All five applicable checks passed. The initial mobile preflight exposed a duplicated proximity message. The final build hides the redundant hint and verifies this behavior. Both paths returned HTTP 200 in fresh Chromium contexts before and after release, with the expected source revision. [Desktop 1365 × 850](docs/roamry/verification/routing/desktop-hotel.png) and [phone emulation 390 × 844](docs/roamry/verification/routing/mobile-hotel.png) found The St. Regis Kuala Lumpur using hotel search, built two days and reviewed a day with the same hotel at both ends before and after local ordering. Map tiles, weather, manual reordering, journal persistence and language switching passed. These captures show the ordered stops before calculation. The release checks sent zero requests to the public routing provider.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Vector tiles and styles by [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/).

Resumed after the Cloud workspace restarted. The source edits and [Monaco measurements](docs/roamry/regional-benchmark.md) survived. Replayed the local engine output through the production parsers. All three mode-specific directed matrices and four-leg route results matched the benchmark. Driving also returned a distinct two-point alternative. The [operating guide](docs/roamry/routing-operations.md) distinguishes public and operator features.

27 focused Node tests passed. Isolated Chromium exercised Valhalla route drawing and errors, an asymmetric hotel loop, alternative switching, a failed matrix, a failed public leg, explicit retry and stale geometry clearing. A test binding was corrected after the first run. No public routing API received benchmark requests. The static release uses local proximity sorting. Keep the matrix disabled until a managed regional relay is available.

## 2026-12-13 · Public theme published and verified

[Home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [PR #10](https://github.com/jliing/Roamry/pull/10) · [Source b0fab50](https://github.com/jliing/Roamry/tree/b0fab509922e87a2b4bbec86aac225a086ea34b5) · [Pages 57a4182](https://github.com/jliing/Roamry/commit/57a4182e3f63f661278a46acc5b3cd0ed3873283) · [Rollback to ba708a1](docs/DEPLOY.md#roll-back-github-pages)

The [palette](docs/design/THEME.md) and [component guidance](docs/design/DESIGN_SYSTEM.md) cover both public entry points. The layout, basemaps, attribution, journal storage and provider configuration are unchanged. All 43 Node tests, the isolated Valhalla browser regression and five applicable PR checks passed. The isolated test checked selection, route and halo colors, success and error states, and removal of stale geometry.

Fresh Chromium sessions before and after publication opened both paths with HTTP 200 and the expected source link. Light and dark themes retained map dimensions, attribution and the saved theme across pages. The following [browser checks](preview/tests/theme.browser.mjs) sampled visible app text, control boundaries and keyboard focus. The lowest observed ratios meet WCAG AA contrast thresholds for the samples. The automated contrast check excludes native checkboxes, map tiles and transient interactions.

| Public captures                                                                                                             | Viewport   | Minimum text / control / focus                     |
| --------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------- |
| Desktop [light](docs/roamry/verification/theme/desktop-light.png) · [dark](docs/roamry/verification/theme/desktop-dark.png) | 1365 × 850 | 6.84 / 4.41 / 10.57 light, 6.62 / 3.96 / 9.81 dark |
| Tablet [light](docs/roamry/verification/theme/tablet-light.png) · [dark](docs/roamry/verification/theme/tablet-dark.png)    | 768 × 1024 | Same as desktop                                    |
| Phone [light](docs/roamry/verification/theme/phone-light.png) · [dark](docs/roamry/verification/theme/phone-dark.png)       | 390 × 844  | Same as desktop                                    |

Desktop and mobile [release checks](preview/tests/release.browser.mjs) covered zoom, city and nearby search, Open-Meteo weather, editing a two-day plan, reordering stops, saving and removing a journal entry across a reload, and switching languages. Mobile used touch emulation with WebGL disabled to exercise Leaflet. Desktop used MapLibre. One deliberate [live walking query](docs/roamry/verification/theme/desktop-live-route.png) per environment from Kuala Lumpur to Peacock Sandwich Bar returned a Transitous estimate of 456 m in 6 min 38 sec. [Mobile plan and test journal](docs/roamry/verification/theme/mobile-plan.png).

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Vector tiles and styles by [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). City data © [GeoNames](https://www.geonames.org/) and weather by [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The following [earlier audit](https://github.com/jliing/Roamry/commit/8e422cf) describes the site before the theme change.

## 2026-12-13 · Roamry 现状审计

**正式站运行 V0.2，备份站仍为 V0.1。** 两站均可匿名访问。若切换到备份站，访客可以使用地图、天气和浏览器手账，但不能使用 V0.2 的按需算路和每日规划器。两站域名不同，手账不会自动迁移。

Orchestrator 与 Repo Auditor 交叉核对了仓库和线上运行情况。远端状态于 12:47 UTC 复核。以下分支和 PR 数量以该时点为准。审计只更新本日志，未更改应用、样式、服务配置或部署。

### 仓库和发布版本

- GitHub 默认分支 `main` 仍为上游 TREK 5.2.2 基线 [`a4446f1`](https://github.com/jliing/Roamry/commit/a4446f16bed419279182f02a2684d737cdb01b2e)。本地与远端 `develop` 均为 [`402cb19`](https://github.com/jliing/Roamry/commit/402cb19a6c9c2e66851d77bc18815ce28a662dde)，对应 [PR #9](https://github.com/jliing/Roamry/pull/9) 的发布记录。与线上源码 `42318a6` 相比，差异仅为文档和截图，`preview/` 完全一致。
- [PR #3](https://github.com/jliing/Roamry/pull/3) 已于 2026-12-12 08:10:40 UTC 从 `mvp/durable-preview` 合入 `develop`，合并提交 [`225a620`](https://github.com/jliing/Roamry/commit/225a6202b0b5307f2f5f1f42728e231f03a7fcf2)。GitHub 显示 `merged=true`、`draft=false`。分支末次提交的五项有效检查全部通过，另有 16 项跳过。正文中的“等待托管后的浏览器验证”是历史描述。
- 当时远端共 12 个分支，PR #1–#9 均已合并，无待处理 PR。除 `main`、`develop`、`gh-pages` 外，下列分支仍保留在远端。逐一核实后，九个分支的末次提交均已包含在 `develop` 中。

| PR         | 远端分支与末次提交                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| #1、#2、#3 | `phase-1/guest-map` · `d97a622`，`phase-2/guest-search` · `7dab9c1`，`mvp/durable-preview` · `9dbeac3`        |
| #4、#5、#6 | `phase-6/preview-weather` · `3163d21`，`phase-4/guest-routing` · `3ffd0e6`，`phase-5/preview-poi` · `e3de4ae` |
| #7、#8、#9 | `docs/public-mvp-entry` · `4b8d62c`，`v0.2/navigation-discovery` · `42318a6`，`docs/v02-release` · `5350ea3`  |

### 公开入口实测

| 站点               | 首页                                                        | 探索页                                                                     | 版本依据                                                                                                                                                                                                                                    |
| ------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Pages       | [HTTP 200](https://jliing.github.io/Roamry/)                | [HTTP 200](https://jliing.github.io/Roamry/public/explore/)                | `gh-pages` 根目录 [`ba708a1`](https://github.com/jliing/Roamry/commit/ba708a1ffafb7db4cf84a92739c055b7f83b2ebb) 构建状态为 `built`，源码为 [V0.2 · 42318a6](https://github.com/jliing/Roamry/tree/42318a61fbe74e8d643b89b0fa1cbed102d34c1f) |
| ChatGPT Sites 备份 | [HTTP 200](https://roamry-travel.surekite130.chatgpt.site/) | [HTTP 200](https://roamry-travel.surekite130.chatgpt.site/public/explore/) | 站点为公开、活跃状态。Sites 版本序号 3 对应的网页源码仍为 [V0.1 · e3de4ae](https://github.com/jliing/Roamry/tree/e3de4aef547317878c16df30051b9d3b1d4afa09)                                                                                  |

未登录 Chromium 访问两站首页和无尾斜杠的探索路径，后者均跳转至带斜杠的目录。四页都加载了 MapLibre 画布和 OpenFreeMap 矢量瓦片，未捕获页面脚本异常，也未复现 404。将浏览器实际下载的文件与页脚对应的 Git 源码做 SHA-256 比对，两站的 `app.mjs`、`roamry.css`、`routing.mjs`、`discovery.mjs`、`weather.mjs` 均匹配。正式站还加载并匹配了 `transit.mjs` 和 `planner.mjs`。本次未向路线服务发起新行程查询，前次实算结果见下方发布记录。

### 已知限制的差异

以上次 V0.2 汇报、[交接记录](docs/HANDOFF.md) 和 [服务比较](docs/roamry/navigation-v02.md) 为对照。

| 先前说法                                          | 本次结论                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 公开预览需登录、仍然 404，或须管理员先启用 Pages  | **已解除。** 当前四个入口均可用。独立开发环境的旧端口地址不在本次核验范围内。                                                                                                                                                                                                                  |
| 只能显示固定路线，须先有 FOSSGIS 联系邮箱才可算路 | **正式站已解除，备份站仍限已保存路线。** 正式站默认使用 Transitous MOTIS。线上 `routeEndpoint` 为空表示未覆盖为自托管 Valhalla。旧路线作为独立示例保留。公交行程可查询，有别于仍显示数据不可用的交通状态卡片。                                                                                 |
| 路线支持任意起终点和多个途经点                    | **有限制。** 可选地图点、城市、地点及主动获取的 GPS 位置。正式站道路路线含首尾最多 7 点，每次点击计算一段，全部成功才汇总。道路查询设置 `maxDirectTime=7200`，即每段行程时长上限为 2 小时，服务端可能进一步限制。公交仅支持两个端点，依赖班次覆盖，缺少里程时标注按轨迹测算的近似值。          |
| 全球地点搜索和资料完整性                          | **仍有限。** 线上索引含 34,272 条 GeoNames 城市记录。商户名称在附近 1 公里或当前视窗的候选中筛选，每次最多 20 条。视窗搜索使用 11–14 级、最多 9 张瓦片。线上未配置 Overpass，默认使用 OpenFreeMap。缺少营业时间、可靠介绍或可署名照片时显示不可用。                                            |
| AI 自动规划、预算和天气约束                       | **仅部分实现。** 可编辑 1–7 天，选 1–3 个兴趣。经济档每天最多 2 个访问点，其余最多 3 个。先按地理距离排序，真实路程另行计算。预算影响数量和多样性，未核算价格或营业时段。建议依据当前选点天气。设备端模型可用时只负责兴趣归类。                                                                |
| 免费服务和运维                                    | **仍有限。** [Transitous](https://transitous.org/api/) 适用于轻量、非商业开源项目。自动化、大量用户或每 24 小时超过 720 次重型查询需先协调。该门槛不保证可用额度。页面内 1.5 秒节流无法限制全站总量。[Open-Meteo 免费接口](https://open-meteo.com/en/terms) 限非商业使用。仓库 Issues 仍关闭。 |

### CSS 变量和主题架构

- 正式站使用 [preview/roamry.css](preview/roamry.css) 的 `:root` 与 `:root[data-theme="dark"]`。两套主题均定义 11 个变量，分别为 `--paper`、`--card`、`--ink`、`--muted`、`--line`、`--green`、`--on-green`、`--sage`、`--clay`、`--water`、`--shadow`。天气另有动态 `--wind-direction`。主要响应式断点为 840 和 530 像素，另有粗指针与减少动态效果规则。
- [preview/app.mjs](preview/app.mjs) 优先读取 `localStorage["roamry-preview:theme"]`，否则启动时读取系统偏好。未监听系统主题的后续变化。实测两站从浅色切换到深色时，`--paper` 从 `#f5f1e7` 变为 `#19251f`，在同一站点进入探索页后保持深色。
- MapLibre 分别加载 OpenFreeMap 的 `positron` 和 `dark` 样式。[Leaflet 降级模式](preview/raster-map.mjs) 使用固定的 OSM 标准瓦片。标记、路线和部分天气效果颜色直接写在脚本或样式中，仅修改上述变量无法统一控制这些颜色。
- 完整客户端另有 [applyAppearance](client/src/theme/applyAppearance.ts) 和 [主题预设](client/src/theme/schemes.ts)，使用 `.dark`、`data-scheme`、7 个预设及自定义强调色，并管理密度、字号和减少动态效果。其 [React 访客页](client/src/pages/publicExplore/publicExplore.css) 在 `.public-explore` 下单独定义 12 个变量，由 [usePublicExplore](client/src/pages/publicExplore/usePublicExplore.ts) 管理主题。GitHub Pages 加载的是 `preview/` 静态应用。

本次审计到此完成。若后续要求备份站可完整替代正式站，下一项是评估将备份升级到已验证的 V0.2 版本，并独立验证两个入口和手账存储边界。本次没有同步站点或调整 UI。

## 2026-12-12 · V0.2 published and verified

[Home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Source 42318a6](https://github.com/jliing/Roamry/tree/42318a61fbe74e8d643b89b0fa1cbed102d34c1f) · [Pages ba708a1](https://github.com/jliing/Roamry/commit/ba708a1ffafb7db4cf84a92739c055b7f83b2ebb) · [Deployment and rollback](docs/DEPLOY.md)

All five applicable checks passed on [PR #8](https://github.com/jliing/Roamry/pull/8). Both public paths returned HTTP 200 with the exact release's source footer in fresh Chromium contexts. Desktop used MapLibre at 1365 × 850. The phone check used touch emulation at 390 × 844 with WebGL disabled to test Leaflet. A separate isolated two-leg failure test confirmed that a 503 on the second leg does not fabricate a total. Retrying that leg and reversing the route cleared stale geometry.

| Published browser capture                                                                                                  | Observation                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Kuala Lumpur walk](docs/roamry/verification/v02/desktop-live-route.png)                                                   | Transitous returned 456 m, estimated 6 min 38 sec, with a road path to Peacock Sandwich Bar.                              |
| [Berlin U8](docs/roamry/verification/v02/mobile-transit.png)                                                               | Transitous returned 26 min with boarding and alighting stations. Approximately 3.619 km measured along the returned path. |
| [London place details](docs/roamry/verification/v02/mobile-place.png)                                                      | The map-area name filter found Trafalgar Square. The photo and description loaded. Opening hours were unavailable.        |
| [Desktop plan](docs/roamry/verification/v02/desktop-plan.png) · [Phone plan](docs/roamry/verification/v02/mobile-plan.png) | Built and edited a two-day draft. Tested weather, languages, theme and the browser-local journal across a reload.         |

Screenshot credits include [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [Transitous sources](https://transitous.org/sources/), [GeoNames](https://www.geonames.org/) and [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the latter two. The London capture includes an excerpt by [Wikipedia contributors](https://en.wikipedia.org/wiki/Trafalgar_Square) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [Trafalgar Square, London 2 - Jun 2009.jpg](https://commons.wikimedia.org/wiki/File:Trafalgar_Square,_London_2_-_Jun_2009.jpg) by Diliff, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). These credits apply to the respective third-party material.

## V0.2 development and preflight

Development started at [27e21ec](https://github.com/jliing/Roamry/commit/27e21ec) while V0.1 was served by [Pages artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d). Changes target the public app in `preview/`. Keep the signed-in TREK services, map styling and transport status unchanged.

1. **Routing.** [Service comparison](docs/roamry/navigation-v02.md). Manual service checks obtained three direct travel modes in Kuala Lumpur and a Berlin itinerary including S9. Chromium calculated 456 m and 398 s on foot between the Kuala Lumpur city point and Peacock Sandwich Bar during verification. These observations are time-specific. The app always requests new routes on demand. Tested Valhalla configuration, path rendering and error recovery using an isolated browser fixture.
2. **Discovery.** Added eight categories plus a combined filter, map bounds and multilingual name matching. The initial area is a 1 km radius. Unverified names, absent fields or uncertain image licensing never generate facts. Validate the category filters and unmatched or ambiguous Wikimedia entries with the unit tests.
3. **Planner.** Use real nearby results, proximity ordering and adjustable preferences. Optional on-device classification takes interest text only. Current conditions inform suggestions. No model is required. No admission fees or availability are inferred. Edits invalidate previously linked routes.
4. **Release.** Desktop Chromium and a 390 px touch viewport tested both entry points, live tiles, GeoNames, Open-Meteo, real cafés, two-day plans, stop changes, browser storage, language and theme. The initial deletion check used an incomplete accessible name. It passed after targeting the full title and accepting the test entry's confirmation. Use the [release procedure](docs/DEPLOY.md) and record the public verification separately after deployment.

A pre-release check at Trafalgar Square found a valid Commons CC BY-SA link without its trailing slash. Accept both exact spellings of the same approved license and keep rejecting unrelated or restricted URLs.

The remaining production dependency is capacity for high traffic and long journeys. No new hosting account or paid API was used.
