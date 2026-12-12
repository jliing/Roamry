const modes = { auto: "drive", pedestrian: "pedestrian", bicycle: "bicycle" };
const copy = {
  en: {
    locale: "en",
    title: "Plan a route",
    show: "Show saved route",
    hide: "Clear route",
    snapshot: "Calculated on 12 Dec 2026 · Includes tolls",
    offline: "Live routing is unavailable.",
    hint: "Find a city, then add it as a route stop.",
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
      "Calculating sends only the two city coordinates and selected travel mode to the route service.",
    fixMap: "Fix the map",
    unavailable: "Route service is unavailable.",
    noPath: "No route found. Try different stops or a different mode.",
    sameStops: "Choose two different cities.",
    loading: "Calculating route…",
    estimate: (mode, distance, duration) =>
      `${mode} · ${distance} · ${duration} · Valhalla estimate`,
  },
  zh: {
    locale: "zh-Hans",
    title: "规划路线",
    show: "查看已保存的路线",
    hide: "清除路线",
    snapshot: "计算于 2026 年 12 月 12 日 · 含收费路段",
    offline: "实时路线计算暂不可用。",
    hint: "搜索并选择城市，再将其设为路线站点。",
    origin: "起点",
    destination: "终点",
    setOrigin: "设为起点",
    setDestination: "设为终点",
    mode: "交通方式",
    auto: "驾车",
    pedestrian: "步行",
    bicycle: "骑行",
    submit: "计算路线",
    privacy: "计算路线时，只将两座城市的坐标和交通方式发送给路线服务。",
    fixMap: "修正地图",
    unavailable: "路线服务不可用。",
    noPath: "找不到路线。请更换站点或交通方式。",
    sameStops: "请选择两座不同的城市。",
    loading: "正在计算路线…",
    estimate: (mode, distance, duration) =>
      `${mode} · ${distance} · ${duration} · Valhalla 预估`,
  },
  ms: {
    locale: "ms",
    title: "Rancang laluan",
    show: "Lihat laluan tersimpan",
    hide: "Padam laluan dari peta",
    snapshot: "Dikira pada 12 Dis 2026 · Termasuk tol",
    offline: "Pengiraan laluan langsung tidak tersedia.",
    hint: "Cari bandar, kemudian tambahkannya sebagai hentian.",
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
      "Pengiraan hanya menghantar koordinat dua bandar dan cara perjalanan kepada perkhidmatan laluan.",
    fixMap: "Betulkan peta",
    unavailable: "Perkhidmatan laluan tidak tersedia.",
    noPath: "Tiada laluan ditemui. Cuba hentian atau cara perjalanan lain.",
    sameStops: "Pilih dua bandar yang berbeza.",
    loading: "Mengira laluan…",
    estimate: (mode, distance, duration) =>
      `${mode} · ${distance} · ${duration} · Anggaran Valhalla`,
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
    host === "valhalla1.openstreetmap.de" ||
    host?.endsWith(".valhalla1.openstreetmap.de")
  )
    throw new Error(
      "Set ROAMRY_VALHALLA_ROUTE_URL to a same-origin path or a credential-free HTTPS URL for an operator-controlled route service.",
    );
  return parsed.href;
}

function validPoint(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Math.abs(lat) <= 90 &&
    Number.isFinite(lon) &&
    Math.abs(lon) <= 180
  );
}

function decodeShape(encoded) {
  if (typeof encoded !== "string" || encoded.length > 180_000)
    throw new Error("Invalid route shape");
  let index = 0;
  let lat = 0;
  let lon = 0;
  const coordinates = [];

  function delta() {
    let value = 0;
    for (let shift = 0; shift < 30 && index < encoded.length; shift += 5) {
      const byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) break;
      value += (byte & 31) * 2 ** shift;
      if (byte < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    throw new Error("Invalid route shape");
  }

  while (index < encoded.length) {
    lat += delta();
    lon += delta();
    if (!validPoint(lat / 1e6, lon / 1e6) || coordinates.length >= 24_000)
      throw new Error("Invalid route shape");
    coordinates.push([lon / 1e6, lat / 1e6]);
  }
  if (coordinates.length < 2) throw new Error("Invalid route shape");
  return coordinates;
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
  return haversine <= Math.sin(10 / (2 * 6371)) ** 2;
}

export function parseRoute(trip, stops, mode) {
  const { length, time } = trip?.summary ?? {};
  const leg = trip?.legs?.[0];
  if (
    trip?.status !== 0 ||
    trip.units !== "kilometers" ||
    !Object.hasOwn(modes, mode) ||
    !Array.isArray(trip.legs) ||
    trip.legs.length !== 1 ||
    leg?.maneuvers?.[0]?.travel_mode !== modes[mode] ||
    !Number.isFinite(length) ||
    length <= 0 ||
    !Number.isFinite(time) ||
    time <= 0 ||
    !Array.isArray(trip.locations) ||
    trip.locations.length !== 2 ||
    !stops.every(({ latitude, longitude }, index) => {
      const { lat, lon } = trip.locations[index] ?? {};
      return (
        validPoint(lat, lon) &&
        Math.abs(latitude - lat) < 1e-5 &&
        Math.abs(longitude - lon) < 1e-5
      );
    })
  )
    throw new Error("Invalid Valhalla route");

  const coordinates = decodeShape(leg.shape);
  if (
    !endpointClose(coordinates[0], stops[0]) ||
    !endpointClose(coordinates.at(-1), stops[1])
  ) {
    throw new Error("Route geometry does not match its stops");
  }
  return {
    distance: length,
    duration: time,
    mode,
    line: { type: "LineString", coordinates },
  };
}

async function readRouteJson(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    size += value.byteLength;
    if (size > 2 * 1024 * 1024) {
      void reader.cancel().catch(() => {});
      throw new Error("Route response is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function requestRoute(endpoint, stops, mode, signal) {
  if (
    stops.length !== 2 ||
    !stops.every(({ latitude, longitude }) =>
      validPoint(latitude, longitude),
    ) ||
    !Object.hasOwn(modes, mode) ||
    samePlace(...stops)
  )
    throw new Error("Invalid route stops or mode");
  const response = await fetch(new URL(endpoint, import.meta.url), {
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
  return parseRoute((await readRouteJson(response)).trip, stops, mode);
}

function samePlace(first, second) {
  return (
    first &&
    second &&
    first.latitude === second.latitude &&
    first.longitude === second.longitude
  );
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

export function mountRouting({ root, summary, endpoint, language, onRoute }) {
  const get = (id) => root.querySelector(`#route-${id}`);
  const form = get("form");
  const mode = get("mode");
  const submit = form.querySelector('button[type="submit"]');
  let selected;
  let origin;
  let destination;
  let request;
  let route;
  let failure;

  function render() {
    const labels = copy[language()];
    for (const node of root.querySelectorAll("[data-route-copy]"))
      node.textContent = labels[node.dataset.routeCopy];
    const duplicate = samePlace(origin, destination);
    form.hidden = !endpoint;
    get("saved").hidden = Boolean(endpoint);
    get("show").textContent = route ? labels.hide : labels.show;
    get("show").disabled = Boolean(request);
    get("candidate").textContent = selected?.label ?? labels.hint;
    get("origin").textContent = origin?.label ?? "—";
    get("destination").textContent = destination?.label ?? "—";
    get("set-origin").disabled = !selected;
    get("set-destination").disabled = !selected;
    submit.disabled = !origin || !destination || duplicate || Boolean(request);
    let message = "";
    if (request) message = labels.loading;
    else if (duplicate) message = labels.sameStops;
    else if (failure) message = labels[failure];
    else if (route) {
      message = labels.estimate(
        labels[route.mode],
        formatUnit(route.distance, "kilometer", labels.locale, 3),
        formatDuration(route.duration, labels.locale),
      );
    }
    summary.hidden = !route;
    if (route) {
      const trip = endpoint
        ? `${origin.label} → ${destination.label}`
        : `Kuala Lumpur → Petaling Jaya · ${labels.snapshot}`;
      summary.textContent = `${trip}\n${message}`;
    } else summary.textContent = "";
    get("status").textContent =
      endpoint || failure || request ? message : labels.offline;
  }

  function resetRoute() {
    request?.abort();
    request = undefined;
    route = undefined;
    failure = undefined;
    onRoute(null);
    render();
  }

  get("show").addEventListener("click", async () => {
    if (endpoint || request) return;
    if (route) return resetRoute();
    const pending = new AbortController();
    request = pending;
    failure = undefined;
    render();
    try {
      const response = await fetch(
        new URL("./kuala-lumpur-route.json", import.meta.url),
        {
          credentials: "omit",
          signal: AbortSignal.any([pending.signal, AbortSignal.timeout(8000)]),
        },
      );
      if (!response.ok) throw new Error("Saved route unavailable");
      const saved = await readRouteJson(response);
      if (request !== pending) return;
      route = parseRoute(
        saved.trip,
        [
          { latitude: 3.1412, longitude: 101.68653 },
          { latitude: 3.10726, longitude: 101.60671 },
        ],
        "auto",
      );
      onRoute(route.line);
    } catch {
      if (request !== pending) return;
      failure = "unavailable";
      route = undefined;
      onRoute(null);
    } finally {
      if (request === pending) {
        request = undefined;
        render();
        if (route)
          summary.closest("section").scrollIntoView({ block: "nearest" });
      }
    }
  });
  get("set-origin").addEventListener("click", () => {
    origin = selected;
    resetRoute();
  });
  get("set-destination").addEventListener("click", () => {
    destination = selected;
    resetRoute();
  });
  mode.addEventListener("change", resetRoute);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!endpoint || submit.disabled) return;
    const pending = new AbortController();
    resetRoute();
    request = pending;
    render();
    try {
      const result = await requestRoute(
        endpoint,
        [origin, destination],
        mode.value,
        pending.signal,
      );
      if (request === pending) {
        route = result;
        if (result) onRoute(result.line);
        else failure = "noPath";
      }
    } catch {
      if (request === pending) {
        route = undefined;
        onRoute(null);
        failure = "unavailable";
      }
    } finally {
      if (request === pending) {
        request = undefined;
        render();
      }
    }
  });

  return {
    chooseCity(city) {
      selected = city;
      if (!endpoint && (request || route || failure)) return resetRoute();
      render();
    },
    render,
  };
}
