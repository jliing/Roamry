import { TRANSIT_ENDPOINT, requestTransit } from "./transit.mjs";
import { validPoint, decodeShape, readRouteJson } from "./route-geometry.mjs";
import {
  MAX_STOPS,
  validStops,
  samePlace,
  hotelTrip,
  orderByTime,
  reorderStops,
} from "./route-order.mjs";
import { separation } from "./planner-order.mjs";
export { MAX_STOPS };

const modes = { auto: "drive", pedestrian: "pedestrian", bicycle: "bicycle" };
const copy = {
  en: {
    locale: "en",
    via: "Add waypoint",
    hotel: "Start and end at selected hotel",
    optimize: "Sort by travel time",
    proximity: "Sort by proximity",
    local: "Local proximity order only. Travel times unavailable for sorting.",
    ordered: "Sorted by travel time · Valhalla matrix estimate",
    orderFailed:
      "Time matrix unavailable. Original order kept. You can reorder stops manually.",
    matrixPrivacy:
      "Sorting by time sends these stops and the mode to Valhalla.",
    choices: "Route options",
    option: "Option",
    reverse: "Reverse",
    remove: "Remove",
    earlier: "Earlier",
    later: "Later",
    transit: "Public transport",
    pair: "For public transport, choose two stops. Check each journey separately.",
    next: (i, count) => `Calculate leg ${i} of ${count}`,
    contact: "Contact Roamry",
    sampled: "Saved example · Kuala Lumpur → Petaling Jaya",
    shape: "≈ Distance measured along the returned path.",
    clear: "Clear stops",
    title: "Plan a route",
    show: "Show saved route",
    hide: "Clear route",
    snapshot: "Calculated on 12 Dec 2026 · Includes tolls",
    offline: "Live routing is unavailable.",
    hint: "Select a map point, search result, or your location.",
    origin: "Start",
    destination: "Destination",
    setOrigin: "Set as start",
    setDestination: "Set as destination",
    mode: "Travel mode",
    auto: "Driving",
    pedestrian: "Walking",
    bicycle: "Cycling",
    submit: "Calculate route",
    privacy:
      "Each calculation sends stop coordinates and mode to the indicated service. Estimates exclude time at stops.",
    fixMap: "Fix the map",
    unavailable: "Route service is unavailable.",
    noPath: "No route found. Try different stops or a different mode.",
    sameStops: "Consecutive stops must differ.",
    loading: "Calculating route…",
    estimate: (mode, distance, duration, provider) =>
      `${mode} · ${distance} · ${duration} · ${provider} estimate`,
  },
  zh: {
    locale: "zh-Hans",
    via: "添加途经点",
    hotel: "从所选酒店出发并返回",
    optimize: "按交通时间排序",
    proximity: "按地理距离排序",
    local: "仅按地理距离在本地排序，交通时间排序不可用。",
    ordered: "已按交通时间排序 · Valhalla 矩阵预估",
    orderFailed: "时间矩阵不可用，已保留原顺序，可手动调整。",
    matrixPrivacy: "按时间排序时，站点坐标和交通方式将发送给 Valhalla。",
    choices: "可选路线",
    option: "方案",
    reverse: "反向",
    remove: "移除",
    earlier: "上移",
    later: "下移",
    transit: "公共交通",
    pair: "公共交通请只选择起终点，分次查询每段班次。",
    next: (i, count) => `计算第 ${i} 段（共 ${count} 段）`,
    contact: "联系 Roamry",
    sampled: "已保存示例 · 吉隆坡 → 八打灵再也",
    shape: "≈ 根据返回轨迹测算的距离。",
    clear: "清空站点",
    title: "规划路线",
    show: "查看已保存的路线",
    hide: "清除路线",
    snapshot: "计算于 2026 年 12 月 12 日 · 含收费路段",
    offline: "实时路线计算暂不可用。",
    hint: "点选地图、搜索结果或当前位置作为站点。",
    origin: "起点",
    destination: "终点",
    setOrigin: "设为起点",
    setDestination: "设为终点",
    mode: "交通方式",
    auto: "驾车",
    pedestrian: "步行",
    bicycle: "骑行",
    submit: "计算路线",
    privacy: "计算时会将站点坐标和出行方式发送到所示服务。预计时间不含停留。",
    fixMap: "修正地图",
    unavailable: "路线服务不可用。",
    noPath: "找不到路线。请更换站点或交通方式。",
    sameStops: "相邻站点不能相同。",
    loading: "正在计算路线…",
    estimate: (mode, distance, duration, provider) =>
      `${mode} · ${distance} · ${duration} · ${provider} 预估`,
  },
  ms: {
    locale: "ms",
    via: "Tambah hentian",
    hotel: "Pergi dan balik dari hotel pilihan",
    optimize: "Susun mengikut masa perjalanan",
    proximity: "Susun mengikut jarak",
    local:
      "Susunan mengikut jarak sahaja. Susunan mengikut masa perjalanan tidak tersedia.",
    ordered: "Disusun mengikut masa perjalanan · Anggaran matriks Valhalla",
    orderFailed:
      "Matriks masa tidak tersedia. Susunan asal dikekalkan. Susun semula secara manual.",
    matrixPrivacy:
      "Susunan mengikut masa menghantar hentian dan cara perjalanan ke Valhalla.",
    choices: "Pilihan laluan",
    option: "Pilihan",
    reverse: "Balik arah",
    remove: "Alih keluar",
    earlier: "Naik",
    later: "Turun",
    transit: "Pengangkutan awam",
    pair: "Pilih dua hentian bagi pengangkutan awam. Semak setiap perjalanan secara berasingan.",
    next: (i, count) => `Kira bahagian ${i} daripada ${count}`,
    contact: "Hubungi Roamry",
    sampled: "Contoh tersimpan · Kuala Lumpur → Petaling Jaya",
    shape: "≈ Jarak diukur sepanjang laluan.",
    clear: "Kosongkan hentian",
    title: "Rancang laluan",
    show: "Lihat laluan tersimpan",
    hide: "Padam laluan dari peta",
    snapshot: "Dikira pada 12 Dis 2026 · Termasuk tol",
    offline: "Pengiraan laluan langsung tidak tersedia.",
    hint: "Pilih titik peta, hasil carian atau lokasi anda.",
    origin: "Mula",
    destination: "Destinasi",
    setOrigin: "Tetapkan sebagai mula",
    setDestination: "Tetapkan sebagai destinasi",
    mode: "Cara perjalanan",
    auto: "Memandu",
    pedestrian: "Berjalan kaki",
    bicycle: "Berbasikal",
    submit: "Kira laluan",
    privacy:
      "Koordinat dan mod dihantar ke perkhidmatan yang ditunjukkan. Anggaran tidak termasuk masa di hentian.",
    fixMap: "Betulkan peta",
    unavailable: "Perkhidmatan laluan tidak tersedia.",
    noPath: "Tiada laluan ditemui. Cuba hentian atau cara perjalanan lain.",
    sameStops: "Hentian berturut-turut mesti berbeza.",
    loading: "Mengira laluan…",
    estimate: (mode, distance, duration, provider) =>
      `${mode} · ${distance} · ${duration} · Anggaran ${provider}`,
  },
};

export function normalizeRouteEndpoint(raw) {
  const address = raw?.trim();
  if (!address) return null;
  if (/^\.?\/(?:[\w-]+\/)*[\w-]+$/.test(address)) return address;

  const parsed = URL.parse(address);
  const host = parsed?.hostname.replace(/\.+$/, "");
  if (
    parsed?.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    /(^|\.)(openstreetmap\.de|transitous\.org|project-osrm\.org)$/.test(host)
  )
    throw new Error(
      "Set ROAMRY_VALHALLA_ROUTE_URL to a same-origin path or a credential-free HTTPS URL for an operator-controlled route service.",
    );
  return parsed.href;
}

function endpointClose([lon, lat], stop) {
  const radians = Math.PI / 180;
  const halfLat = ((lat - stop.latitude) * radians) / 2;
  const halfLon = ((lon - stop.longitude) * radians) / 2;
  const haversine =
    Math.sin(halfLat) ** 2 +
    Math.cos(lat * radians) *
      Math.cos(stop.latitude * radians) *
      Math.sin(halfLon) ** 2;
  return haversine <= Math.sin(0.5 / (2 * 6371)) ** 2;
}

function positive(value) {
  return Number.isFinite(value) && value > 0;
}

export function parseRoute(trip, stops, mode) {
  const { length, time } = trip?.summary ?? {};
  if (
    !validStops(stops) ||
    trip?.status !== 0 ||
    trip.units !== "kilometers" ||
    !Object.hasOwn(modes, mode) ||
    !positive(length) ||
    !positive(time) ||
    !Array.isArray(trip.legs) ||
    trip.legs.length !== stops.length - 1 ||
    !Array.isArray(trip.locations) ||
    trip.locations.length !== stops.length ||
    !stops.every(({ latitude, longitude }, i) => {
      const { lat, lon } = trip.locations[i] ?? {};
      return (
        validPoint(lat, lon) &&
        Math.abs(latitude - lat) < 1e-5 &&
        Math.abs(longitude - lon) < 1e-5
      );
    })
  )
    throw new Error("Invalid Valhalla route");
  const segments = trip.legs.map((leg, i) => {
    const { length: distance, time: duration } =
      leg?.summary ?? (trip.legs.length === 1 ? trip.summary : {});
    if (
      !positive(distance) ||
      !positive(duration) ||
      leg?.maneuvers?.[0]?.travel_mode !== modes[mode]
    )
      throw new Error("Invalid route leg");
    const coordinates = decodeShape(leg.shape);
    if (
      !endpointClose(coordinates[0], stops[i]) ||
      !endpointClose(coordinates.at(-1), stops[i + 1])
    )
      throw new Error("Route geometry does not match its stops");
    return {
      distance,
      duration,
      mode,
      line: { type: "LineString", coordinates },
      provider: "Valhalla",
    };
  });
  const result = combineSegments(segments);
  if (
    Math.abs(length - result.distance) > 0.01 ||
    Math.abs(time - result.duration) > 2
  )
    throw new Error("Inconsistent route totals");
  return { ...result, distance: length, duration: time };
}

// Separate geometries avoid inventing a road between different snapped endpoints.
export function combineSegments(segments) {
  const { provider, mode } = segments[0];
  const legs = segments.map(
    ({ distance, duration, details, estimatedDistance }) => ({
      distance,
      duration,
      ...(details ? { details } : {}),
      ...(estimatedDistance ? { estimatedDistance: true } : {}),
    }),
  );
  return {
    provider,
    mode,
    legs,
    distance: legs.reduce((n, leg) => n + leg.distance, 0),
    duration: legs.reduce((n, leg) => n + leg.duration, 0),
    estimatedDistance: legs.some((leg) => leg.estimatedDistance),
    line:
      segments.length === 1
        ? segments[0].line
        : {
            type: "MultiLineString",
            coordinates: segments.map((s) => s.line.coordinates),
          },
  };
}

export function parseRouteOptions(data, stops, mode) {
  const route = parseRoute(data.trip, stops, mode);
  if (stops.length !== 2 || !Array.isArray(data.alternates)) return route;
  const alternatives = [];
  for (const option of data.alternates.slice(0, 2)) {
    try {
      const candidate = parseRoute(option.trip, stops, mode);
      if (
        ![route, ...alternatives].some(
          (existing) =>
            JSON.stringify(existing.line) === JSON.stringify(candidate.line),
        )
      )
        alternatives.push(candidate);
    } catch {
      // An invalid optional path cannot displace a verified primary route.
    }
  }
  return alternatives.length ? { ...route, alternatives } : route;
}

export async function requestRoute(endpoint, stops, mode, signal) {
  if (!validStops(stops) || !Object.hasOwn(modes, mode))
    throw new Error("Invalid route stops or mode");
  const service = normalizeRouteEndpoint(endpoint);
  if (!service) throw new Error("No Valhalla endpoint");
  signal.throwIfAborted();
  const response = await fetch(new URL(service, import.meta.url), {
    cache: "no-store",
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      locations: stops.map(({ latitude, longitude }) => ({
        lat: latitude,
        lon: longitude,
      })),
      costing: mode,
      ...(stops.length === 2 ? { alternates: 2 } : {}),
      units: "kilometers",
      directions_type: "maneuvers",
      shape_format: "polyline6",
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (response.status === 400 && response.body) {
    const failure = await readRouteJson(response);
    if (failure.error_code === 171 || failure.error_code === 442) return null;
    throw new Error("Valhalla rejected the route request");
  }
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new Error("Valhalla route unavailable");
  }
  return parseRouteOptions(await readRouteJson(response), stops, mode);
}

function formatUnit(value, unit, locale, maximumFractionDigits = 0) {
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit,
    maximumFractionDigits,
  }).format(value);
}

function formatDuration(duration, locale) {
  const seconds = Math.round(duration);
  const minutes = Math.floor(seconds / 60);
  const units = [];
  if (minutes) units.push(formatUnit(minutes, "minute", locale));
  if (seconds % 60 || !minutes) {
    units.push(formatUnit(seconds % 60, "second", locale));
  }
  return new Intl.ListFormat(locale, { type: "unit" }).format(units);
}

export function mountRouting({
  root,
  summary,
  endpoint,
  matrixEndpoint,
  language,
  onRoute,
  onEstimate,
}) {
  const get = (id) => root.querySelector("#route-" + id);
  const form = get("form"),
    mode = get("mode"),
    submit = form.querySelector('button[type="submit"]');
  let selected,
    pending,
    result,
    failure,
    saved = false,
    planner = false;
  let stops = [null, null],
    segments = [];
  let cooldown = 0;
  let choices = [];
  let orderStatus;
  let matrixTime;
  const alternatives = get("alternatives");
  const orderNotice = get("order-status");
  const useMatrix = !!endpoint && !!matrixEndpoint;
  function reset() {
    pending?.abort();
    pending = result = failure = undefined;
    saved = false;
    choices = [];
    orderStatus = matrixTime = undefined;
    segments = [];
    onRoute(null);
  }
  function replace(points, fromPlanner = false) {
    reset();
    stops = points;
    planner = fromPlanner;
    render();
  }
  function reorder(index, delta) {
    const points = stops.slice();
    points.splice(index + delta, 0, ...points.splice(index, 1));
    replace(points);
  }
  function render() {
    const labels = copy[language()];
    for (const node of root.querySelectorAll("[data-route-copy]"))
      node.textContent = labels[node.dataset.routeCopy];
    const useValhalla = endpoint && mode.value !== "transit";
    const count = stops.length - 1;
    const duplicate = stops.some((p, i) => samePlace(p, stops[i - 1]));
    const invalidTransit = mode.value === "transit" && count > 1;
    form.hidden = false;
    get("candidate").textContent = selected?.label ?? labels.hint;
    get("origin").textContent = stops[0]?.label ?? "—";
    get("destination").textContent = stops.at(-1)?.label ?? "—";
    get("set-origin").disabled = get("set-destination").disabled = !selected;
    get("add").disabled =
      !selected ||
      stops.length >= MAX_STOPS ||
      mode.value === "transit" ||
      !stops[0];
    get("reverse").disabled = !stops.every(Boolean);
    const transit = mode.value === "transit";
    get("hotel").disabled = transit || !hotelTrip(selected, stops);
    get("optimize").textContent = useMatrix
      ? labels.optimize
      : labels.proximity;
    get("optimize").disabled =
      !!pending || transit || stops.length < 4 || !validStops(stops);
    get("order-hint").textContent = useMatrix
      ? labels.matrixPrivacy
      : labels.local;
    get("order-hint").hidden = transit || stops.length < 4 || !!orderStatus;
    orderNotice.dataset.state =
      orderStatus === "loading"
        ? "loading"
        : orderStatus === "ordered"
          ? "success"
          : orderStatus === "orderFailed"
            ? "warning"
            : "";
    orderNotice.textContent = orderStatus
      ? labels[orderStatus] +
        (matrixTime ? " · " + formatDuration(matrixTime, labels.locale) : "")
      : "";
    get("trip-tools").hidden = transit || !stops.some(Boolean);
    get("optimize").hidden = stops.length < 4;
    const list = get("waypoints");
    list.replaceChildren();
    if (count > 1)
      stops.forEach((point, index) => {
        const row = document.createElement("li");
        row.className = "status";
        row.textContent = point?.label ?? "—";
        const buttons = document.createElement("div");
        buttons.className = "route-buttons";
        for (const [action, delta] of [
          ["earlier", -1],
          ["later", 1],
          ["remove", 0],
        ]) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "quiet-button";
          button.textContent = labels[action];
          button.disabled =
            delta !== 0 &&
            (!stops.every(Boolean) ||
              index + delta < 0 ||
              index + delta >= stops.length);
          button.onclick = () =>
            delta
              ? reorder(index, delta)
              : replace(stops.filter((_, i) => i !== index));
          buttons.append(button);
        }
        row.append(buttons);
        list.append(row);
      });
    const multi = !useValhalla && count > 1;
    submit.disabled =
      !validStops(stops) ||
      invalidTransit ||
      !!pending ||
      (!useValhalla && Date.now() < cooldown);
    submit.textContent = multi
      ? labels.next(segments.length + 1, count)
      : labels.submit;
    get("service").textContent = useValhalla ? "Valhalla" : "Transitous";
    get("show").disabled = !!pending;
    get("show").textContent = saved ? labels.hide : labels.show;
    const describe = (
      { estimatedDistance, distance, duration },
      provider,
      travel,
    ) =>
      labels.estimate(
        labels[travel],
        (estimatedDistance ? "≈ " : "") +
          formatUnit(distance, "kilometer", labels.locale, 3),
        formatDuration(duration, labels.locale),
        provider,
      );
    get("options").hidden = choices.length < 2;
    alternatives.replaceChildren(
      ...choices.map(
        (choice, i) =>
          new Option(
            labels.option +
              " " +
              (i + 1) +
              " · " +
              formatDuration(choice.duration, labels.locale),
            String(i),
          ),
      ),
    );
    alternatives.selectedIndex = choices.indexOf(result);
    const parts = result?.legs ?? segments;
    const rows = get("legs");
    rows.replaceChildren();
    if (!saved && count > 1)
      parts.forEach((leg, index) => {
        const row = document.createElement("li");
        row.textContent =
          stops[index].label +
          " → " +
          stops[index + 1].label +
          " · " +
          describe(leg, result?.provider ?? leg.provider, mode.value);
        rows.append(row);
      });
    const trip = saved
      ? "Kuala Lumpur → Petaling Jaya · " + labels.snapshot
      : stops.map((p) => p?.label).join(" → ");
    const message = result
      ? [
          describe(result, result.provider, result.mode),
          result.estimatedDistance && labels.shape,
          result.legs[0].details,
        ]
          .filter(Boolean)
          .join("\n")
      : "";
    summary.hidden = !result;
    summary.textContent = result ? trip + "\n" + message : "";
    get("status").dataset.state =
      orderStatus === "loading"
        ? ""
        : pending
          ? "loading"
          : failure
            ? "error"
            : result
              ? "success"
              : duplicate || invalidTransit
                ? "warning"
                : "";
    get("status").textContent = pending
      ? orderStatus === "loading"
        ? ""
        : labels.loading
      : failure
        ? labels[failure]
        : result
          ? message
          : duplicate
            ? labels.sameStops
            : invalidTransit
              ? labels.pair
              : "";
  }
  function display(route, points) {
    result = route;
    onRoute(route.line, points);
    if (planner && !saved)
      onEstimate?.(points, mode.value, route.legs, route.line);
    render();
    summary.closest("section").scrollIntoView({ block: "nearest" });
  }
  alternatives.onchange = () => {
    const route = choices[alternatives.selectedIndex];
    if (route && !pending) display(route, stops);
  };
  get("hotel").onclick = () => {
    const loop = hotelTrip(selected, stops);
    if (loop) replace(loop);
  };
  get("optimize").onclick = async () => {
    if (get("optimize").disabled) return;
    reset();
    const job = (pending = new AbortController());
    orderStatus = "loading";
    render();
    try {
      const ordered = useMatrix
        ? await orderByTime(
            endpoint,
            matrixEndpoint,
            stops,
            mode.value,
            job.signal,
          )
        : reorderStops(stops, separation);
      if (pending !== job) return;
      stops = ordered.stops;
      orderStatus = useMatrix ? "ordered" : "local";
      if (useMatrix) matrixTime = ordered.cost;
    } catch {
      if (pending === job) orderStatus = "orderFailed";
    } finally {
      if (pending === job) {
        pending = undefined;
        render();
      }
    }
  };
  get("show").onclick = async () => {
    if (pending) return;
    if (saved) {
      reset();
      render();
      return;
    }
    reset();
    const job = (pending = new AbortController());
    render();
    try {
      const response = await fetch(
        new URL("./kuala-lumpur-route.json", import.meta.url),
        {
          credentials: "omit",
          signal: AbortSignal.any([job.signal, AbortSignal.timeout(8000)]),
        },
      );
      if (!response.ok) throw new Error("Saved route unavailable");
      const data = await readRouteJson(response);
      if (job !== pending) return;
      const points = [
        { latitude: 3.1412, longitude: 101.68653 },
        { latitude: 3.10726, longitude: 101.60671 },
      ];
      const route = parseRoute(data.trip, points, "auto");
      saved = true;
      display(route, points);
    } catch {
      if (job === pending) failure = "unavailable";
    } finally {
      if (job === pending) {
        pending = undefined;
        render();
      }
    }
  };
  get("set-origin").onclick = () => replace([selected, ...stops.slice(1)]);
  get("set-destination").onclick = () =>
    replace([...stops.slice(0, -1), selected]);
  get("reverse").onclick = () => replace(stops.slice().reverse());
  get("add").onclick = () =>
    replace([...stops.slice(0, -1), selected, stops.at(-1)]);
  get("clear").onclick = () => replace([null, null]);
  mode.onchange = () => replace(stops);
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled || pending) return;
    if (result) reset();
    failure = undefined;
    const job = (pending = new AbortController());
    render();
    try {
      if (endpoint && mode.value !== "transit") {
        const route = await requestRoute(
          endpoint,
          stops,
          mode.value,
          job.signal,
        );
        if (job !== pending) return;
        if (route) {
          choices = [route, ...(route.alternatives ?? [])];
          display(route, stops);
        } else failure = "noPath";
      } else {
        const i = segments.length;
        cooldown = Date.now() + 1550;
        setTimeout(render, 1600);
        const leg = await requestTransit(
          TRANSIT_ENDPOINT,
          stops.slice(i, i + 2),
          job.signal,
          mode.value,
        );
        if (job !== pending) return;
        if (!leg) {
          failure = "noPath";
          return;
        }
        segments.push(leg);
        const route = combineSegments(segments);
        if (segments.length === stops.length - 1) {
          if (stops.length === 2)
            choices = [
              route,
              ...(leg.alternatives ?? []).map((other) =>
                combineSegments([other]),
              ),
            ];
          segments = [];
          display(route, stops);
        } else onRoute(route.line, stops.slice(0, segments.length + 1));
      }
    } catch {
      if (job === pending) failure = "unavailable";
    } finally {
      if (job === pending) {
        pending = undefined;
        render();
      }
    }
  };
  return {
    choosePlace(place) {
      selected = place;
      render();
    },
    loadStops(points, travel) {
      if (!validStops(points) || !Object.hasOwn(modes, travel)) return;
      mode.value = travel;
      replace(points, true);
      root.scrollIntoView({ block: "start" });
    },
    clearPlanner() {
      if (planner) replace([null, null]);
    },
    render,
  };
}
