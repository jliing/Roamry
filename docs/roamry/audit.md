# Roamry source and release audit

## Baseline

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
