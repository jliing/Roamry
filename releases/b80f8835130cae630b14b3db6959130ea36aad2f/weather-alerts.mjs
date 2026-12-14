// NWS is an opt-in, point-specific check independent of the Open-Meteo model.
import { readRouteJson } from "./route-geometry.mjs";
import { samePlace } from "./route-order.mjs";
const labels = {
  en: {
    title: "Official weather alerts",
    world: "WMO · local warning services",
    check: "Check US alerts",
    loading: "Checking NWS…",
    hint: "US coverage only. Checking sends the selected coordinates to the National Weather Service.",
    outside:
      "In-app alerts unavailable for this location. Check local warnings.",
    empty: "NWS returned no active alerts for this point. Coverage varies.",
    failed: "NWS alerts unavailable. Check local warnings.",
    expired: "Alert check expired. Check again.",
    until: "Bulletin expires",
    instructions: "Official instructions",
    checked: "Checked",
  },
  zh: {
    title: "官方天气预警",
    world: "世界气象组织 · 各地官方预警",
    check: "查询美国预警",
    loading: "正在查询美国国家气象局…",
    hint: "仅覆盖美国服务区。查询会将所选坐标发送给美国国家气象局（NWS）。",
    outside: "此处暂无应用内预警，请查看当地官方预警。",
    empty: "NWS 未返回此地点的有效预警，覆盖范围有限。",
    failed: "NWS 预警暂不可用，请查看当地官方预警。",
    expired: "预警查询结果已过期，请重新查询。",
    until: "通告有效期至",
    instructions: "官方指引",
    checked: "查询时间",
  },
  ms: {
    title: "Amaran cuaca rasmi",
    world: "WMO · amaran tempatan",
    check: "Semak amaran AS",
    loading: "Menyemak NWS…",
    hint: "Liputan AS sahaja. Semakan menghantar koordinat pilihan kepada National Weather Service.",
    outside:
      "Amaran dalam aplikasi tidak tersedia di sini. Semak amaran tempatan.",
    empty:
      "NWS tidak memulangkan amaran aktif untuk lokasi ini. Liputan berbeza.",
    failed: "Amaran NWS tidak tersedia. Semak amaran tempatan.",
    expired: "Semakan sudah luput. Semak semula.",
    until: "Buletin tamat",
    instructions: "Arahan rasmi",
    checked: "Disemak",
  },
};

// Coarse bounds are a request filter only. They cannot establish coverage.
export function mayUseNws({ latitude: y, longitude: x }) {
  return [
    [24, 50, -125, -66],
    [51, 72, -180, -129],
    [51, 54, 170, 180],
    [18, 23, -161, -154],
    [17, 19, -68, -64],
    [12, 21, 144, 147],
    [-15, -10, -172, -168],
  ].some(([s, n, w, e]) => y >= s && y <= n && x >= w && x <= e);
}
function instant(value) {
  return typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)
    ? Date.parse(value)
    : NaN;
}
export function readAlerts(data, now = Date.now()) {
  if (
    data?.type !== "FeatureCollection" ||
    !Array.isArray(data.features) ||
    data.features.length > 100 ||
    data.pagination?.next
  )
    throw Error("Invalid bulletin");
  const results = [];
  for (const feature of data.features) {
    const p = feature?.properties;
    if (
      !p ||
      p.status !== "Actual" ||
      !["Alert", "Update"].includes(p.messageType)
    )
      continue;
    const from = instant(p.effective),
      expires = instant(p.expires),
      ends = p.ends == null ? expires : instant(p.ends);
    const title = p.headline || p.event;
    if (
      !(from <= now && now < expires && now < ends) ||
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 1000 ||
      typeof feature.id !== "string" ||
      !/^https:\/\/api\.weather\.gov\/alerts\/urn:[a-z0-9:.-]+$/i.test(
        feature.id,
      )
    )
      continue;
    const onset = instant(p.onset);
    results.push({
      id: feature.id,
      title,
      expires,
      ends,
      onset: Number.isFinite(onset) ? onset : from,
      instruction:
        typeof p.instruction === "string" && p.instruction.length <= 12000
          ? p.instruction
          : "",
    });
  }
  if (data.features.length && !results.length)
    throw Error("No verifiable bulletin");
  return results;
}
export function mountAlerts(root, language, onChange) {
  let point,
    active,
    state = "",
    results = [],
    timer,
    checked;
  const make = (tag, text, cls = "fine-print") => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    return el;
  };
  const link = (label, url) => {
    const a = make("a", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  };
  function render() {
    root.replaceChildren();
    if (!point) return;
    const t = labels[language()];
    root.append(make("h3", t.title, "weather-title"));
    if (mayUseNws(point)) {
      const button = make(
        "button",
        active ? t.loading : t.check,
        "quiet-button",
      );
      button.id = "check-nws";
      button.type = "button";
      button.disabled = !!active || !!checked;
      button.onclick = check;
      root.append(make("p", t.hint), button);
      const stamp = (ms) =>
        new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";
      const message = make(
        "p",
        t[state] || (checked ? t.checked + " · " + stamp(checked) : ""),
      );
      message.setAttribute("role", "status");
      root.append(message);
      for (const item of results) {
        const headline = link(item.title, item.id);
        headline.lang = "en";
        headline.dataset.state = "warning";
        root.append(
          headline,
          make("p", "NWS · " + t.until + " " + stamp(item.expires)),
        );
        if (item.instruction) {
          const details = make("details", "");
          const content = make("p", item.instruction);
          content.lang = "en";
          details.append(make("summary", t.instructions), content);
          root.append(details);
        }
      }
    } else root.append(make("p", t.outside));
    root.append(link(t.world, "https://severeweather.wmo.int/"));
  }
  function clear() {
    clearTimeout(timer);
    state = "";
    results = [];
    checked = undefined;
    active?.abort();
    active = null;
  }
  async function check() {
    if (!point || active || checked || !mayUseNws(point)) return;
    const job = (active = new AbortController());
    render();
    try {
      const coords =
        point.latitude.toFixed(4) + "," + point.longitude.toFixed(4);
      const response = await fetch(
        "https://api.weather.gov/alerts/active?point=" +
          coords +
          "&status=actual",
        {
          headers: { Accept: "application/geo+json" },
          credentials: "omit",
          referrerPolicy: "origin",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.any([job.signal, AbortSignal.timeout(10000)]),
        },
      );
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        throw Error("NWS unavailable");
      }
      const items = readAlerts(await readRouteJson(response));
      if (active !== job) return;
      results = items;
      checked = Date.now();
      state = items.length ? "" : "empty";
    } catch {
      if (active !== job) return;
      state = "failed";
      results = [];
      checked = undefined;
    }
    active = null;
    clearTimeout(timer);
    const until = Math.min(
      Date.now() + 300000,
      ...results.map((item) => Math.min(item.expires, item.ends)),
    );
    onChange(results);
    timer = setTimeout(
      () => {
        results = [];
        state = "expired";
        checked = undefined;
        onChange([]);
        render();
      },
      Math.max(0, until - Date.now()),
    );
    render();
  }
  return {
    select(place) {
      if (!samePlace(place, point)) {
        clear();
        point = place;
        onChange([]);
      }
      render();
    },
    render,
  };
}
