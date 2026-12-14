import {
  GPUInitializationError,
  Map as LibreMap,
  Marker,
  NavigationControl,
} from "./vendor/maplibre-gl.mjs";
import { mountCitySearch } from "./city-search.mjs";
import { copy } from "./copy.mjs";
import { discoveryUrl, photonUrl } from "./discovery-config.mjs";
import { mountFavorites } from "./favorites.mjs";
import { travelTimes } from "./route-order.mjs";
import { createPlanner } from "./planner.mjs";
import { discoverPlaces, mountDiscovery } from "./discovery.mjs";
import { mountJournal } from "./journal.mjs";
import { mountRouting } from "./routing.mjs";
import { routeEndpoint, matrixEndpoint } from "./routing-config.mjs";
import { mountAlerts } from "./weather-alerts.mjs";
import { tripWeatherCopy } from "./trip-weather.mjs";
import { mountWeather } from "./weather.mjs";

const get = (id) => document.getElementById(id);
const preferDark = matchMedia("(prefers-color-scheme: dark)");
const styles = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

// The renderer APIs take resolved colors. These map tokens are shared by both themes.
const tokens = getComputedStyle(document.documentElement);
const mapColors = {
  marker: tokens.getPropertyValue("--marker").trim(),
  route: tokens.getPropertyValue("--route").trim(),
  halo: tokens.getPropertyValue("--map-halo").trim(),
};

const preference = {
  read(key) {
    try {
      return localStorage.getItem(`roamry-preview:${key}`);
    } catch {
      return null;
    }
  },
  save(key, value) {
    try {
      localStorage.setItem(`roamry-preview:${key}`, value);
    } catch {
      /* session state still applies */
    }
  },
};

const savedTheme = preference.read("theme");
const savedLanguage = preference.read("language");
const browserLanguage = navigator.language.split("-")[0];
let theme =
  savedTheme === "dark" || savedTheme === "light"
    ? savedTheme
    : preferDark.matches
      ? "dark"
      : "light";
let language = ["en", "zh", "ms"].includes(savedLanguage)
  ? savedLanguage
  : ["en", "zh", "ms"].includes(browserLanguage)
    ? browserLanguage
    : "en";
let map;
let marker;
let rasterMap;
let selected;
let mapLoaded = false;
let mapStatus = "";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const weatherPanel = get("weather-panel");
const mapWeather = get("map-weather");
const weatherEffects = get("motion");
weatherEffects.checked = preference.read("weather-effects") !== "off";
const attach = get("attach-place");

const alerts = mountAlerts(
  get("weather-alerts"),
  () => language,
  (items) => planner.setAlerts(items),
);
const refreshWeather = get("weather-refresh");
let refreshTimer;
const showWeather = mountWeather({
  onWeather: (place, data, expires, retryAt) => {
    planner.setForecast(place, data, expires);
    clearTimeout(refreshTimer);
    refreshWeather.hidden =
      !place || !!data || weatherPanel.dataset.state === "loading";
    if (data)
      refreshTimer = setTimeout(
        () => {
          refreshWeather.hidden = false;
        },
        Math.max(0, retryAt - Date.now()),
      );
  },
  panel: weatherPanel,
  messages: () => ({
    ...copy[language].forecast,
    locale: copy[language].locale,
  }),
});

function updateMapEffect() {
  const condition = weatherPanel.dataset.condition;
  const effects =
    mapLoaded &&
    !document.hidden &&
    !routeLine &&
    Boolean(condition) &&
    weatherEffects.checked &&
    !reducedMotion.matches;
  mapWeather.dataset.on = String(effects);
  mapWeather.dataset.condition = condition ?? "";
  mapWeather.dataset.night = weatherPanel.dataset.night ?? "false";
  mapWeather.dataset.windy = weatherPanel.dataset.windy ?? "false";
  mapWeather.style.setProperty(
    "--wind-direction",
    weatherPanel.style.getPropertyValue("--wind-direction"),
  );
}
const weatherObserver = new MutationObserver(() => {
  updateMapEffect();
  planner.refreshWeather();
});
weatherObserver.observe(weatherPanel, {
  attributes: true,
  attributeFilter: ["data-condition", "data-night", "data-windy", "style"],
});
weatherEffects.addEventListener("change", () => {
  preference.save("weather-effects", weatherEffects.checked ? "on" : "off");
  updateMapEffect();
});
reducedMotion.addEventListener("change", updateMapEffect);
document.addEventListener("visibilitychange", updateMapEffect);

function coordinates(place) {
  return `${place.latitude.toFixed(3)}°, ${place.longitude.toFixed(3)}°`;
}

function selectPlace(place, recenter = false) {
  get("city-results")
    .querySelector("[aria-current]")
    ?.removeAttribute("aria-current");
  selected = place;
  discovery.setCenter(place);
  renderFavorites(place);
  const label = place.label || coordinates(place);
  const candidate = { ...place, label };
  routing.choosePlace(candidate);
  planner.select(candidate);
  alerts.select(candidate);
  get("place-name").textContent = label;
  attach.disabled = false;
  if (map) {
    if (!marker) {
      marker = new Marker({ color: mapColors.marker })
        .setLngLat([place.longitude, place.latitude])
        .addTo(map);
    } else {
      marker.setLngLat([place.longitude, place.latitude]);
    }
    if (recenter)
      map.easeTo({
        center: [place.longitude, place.latitude],
        zoom: Math.max(11, map.getZoom()),
        duration: reducedMotion.matches ? 0 : 650,
      });
  } else rasterMap?.select(place, recenter);
  void showWeather({ ...place, label });
}

function renderMapStatus() {
  const node = get("map-status");
  node.dataset.state = !mapStatus
    ? ""
    : ["loadingMap", "locating"].includes(mapStatus)
      ? "loading"
      : "error";
  node.hidden = !mapStatus;
  node.textContent = mapStatus ? copy[language][mapStatus] : "";
}

async function startMap() {
  try {
    map = new LibreMap({
      container: "map",
      style: styles[theme],
      center: [19, 19],
      zoom: 1.55,
      maxPitch: 55,
    });
    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    map.on("style.load", () => {
      routeStyleReady = true;
      renderRouteLine();
    });
    map.on("load", () => {
      mapLoaded = true;
      updateMapEffect();
      if (mapStatus === "noMap") {
        mapStatus = "";
        renderMapStatus();
      }
    });
    map.on("error", () => {
      if (!mapLoaded && !map.isStyleLoaded()) {
        mapStatus = "noMap";
        renderMapStatus();
      }
    });
    map.on("click", (event) => {
      const { lat, lng } = event.lngLat.wrap();
      selectPlace({ latitude: lat, longitude: lng });
    });
  } catch (error) {
    if (error instanceof GPUInitializationError) {
      mapStatus = "loadingMap";
      renderMapStatus();
      try {
        const { mountRasterMap } = await import("./raster-map.mjs");
        rasterMap = mountRasterMap({
          container: get("map"),
          colors: mapColors,
          onPick: selectPlace,
          onStatus: (status) => {
            if (!mapLoaded && !status) {
              mapLoaded = true;
              updateMapEffect();
            }
            if (["loadingMap", "noMap", ""].includes(mapStatus)) {
              mapStatus = status;
              renderMapStatus();
            }
          },
        });
        if (selected) rasterMap.select(selected, true);
        if (routeLine) rasterMap.drawRoute(routeLine);
        return;
      } catch {
        // A failed fallback is shown using the same map status.
      }
    }
    mapStatus = "noMap";
    renderMapStatus();
  }
}

get("locate").addEventListener("click", () => {
  if (!navigator.geolocation) {
    mapStatus = "noLocation";
    renderMapStatus();
    return;
  }
  get("locate").disabled = true;
  mapStatus = "locating";
  renderMapStatus();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      get("locate").disabled = false;
      mapStatus = "";
      renderMapStatus();
      selectPlace(
        { latitude: coords.latitude, longitude: coords.longitude },
        true,
      );
    },
    () => {
      get("locate").disabled = false;
      mapStatus = "noLocation";
      renderMapStatus();
    },
    { timeout: 10000, maximumAge: 30000 },
  );
});

const scope = get("city-scope");
scope.querySelector('[value="world"]').disabled = !photonUrl;
const resetSearch = mountCitySearch({
  scope,
  photonUrl,
  form: get("city-form"),
  input: get("city-query"),
  results: get("city-results"),
  status: get("city-status"),
  messages: () => ({
    ...copy[language].city,
    ...(scope.value === "world" ? copy[language].world : {}),
    locale: copy[language].locale,
  }),
  onSelect: (place) => selectPlace(place, true),
});
function renderSearch() {
  const t = copy[language],
    world = scope.value === "world";
  resetSearch();
  get("world-credit").hidden = !world;
  get("city-query").setAttribute(
    "aria-label",
    world ? t.worldLabel : t.cityInput,
  );
  get("city-query").placeholder = world ? t.worldLabel : t.cityExample;
}
scope.addEventListener("change", () => {
  get("city-query").value = "";
  renderSearch();
});
const renderFavorites = mountFavorites({
  toggle: get("favorite-toggle"),
  onChange: () => planner.render(),
  notice: get("favorite-notice"),
  list: get("favorite-list"),
  messages: () => copy[language].favorite,
  onSelect: (place) => {
    selectPlace(place, true);
    get("discovery-details").scrollIntoView({ block: "nearest" });
  },
});

let routeLine;
let routeStyleReady = false;
const routeLayer = "roamry-route";

function renderRouteLine() {
  if (!map || !routeStyleReady) return;
  const data = {
    type: "FeatureCollection",
    features: routeLine
      ? [{ type: "Feature", properties: {}, geometry: routeLine }]
      : [],
  };
  const source = map.getSource(routeLayer);
  if (source) {
    source.setData(data);
  } else if (routeLine) {
    map.addSource(routeLayer, { type: "geojson", data });
    for (const [id, color, width] of [
      [routeLayer + "-halo", mapColors.halo, 8.5],
      [routeLayer, mapColors.route, 4.5],
    ]) {
      map.addLayer({
        id,
        type: "line",
        source: routeLayer,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": color, "line-width": width },
      });
    }
  }
}

const routing = mountRouting({
  root: get("routing"),
  summary: get("map-route-summary"),
  endpoint: routeEndpoint,
  matrixEndpoint,
  language: () => language,
  onEstimate: (...args) => planner.applyRoute(...args),
  onRoute(line) {
    routeLine = line;
    updateMapEffect();
    renderRouteLine();
    rasterMap?.drawRoute(line);
    if (!line || !map) return;
    const path =
      line.type === "MultiLineString"
        ? line.coordinates.flat()
        : line.coordinates;
    const first = path[0];
    const bounds = [[...first], [...first]];
    for (const [longitude, latitude] of path) {
      const wrapped = first[0] + (((longitude - first[0] + 540) % 360) - 180);
      bounds[0][0] = Math.min(bounds[0][0], wrapped);
      bounds[0][1] = Math.min(bounds[0][1], latitude);
      bounds[1][0] = Math.max(bounds[1][0], wrapped);
      bounds[1][1] = Math.max(bounds[1][1], latitude);
    }
    map.fitBounds(bounds, {
      padding: 42,
      maxZoom: 15,
      duration: reducedMotion.matches ? 0 : 650,
    });
  },
});

const discovery = mountDiscovery({
  getBounds() {
    const b = map?.getBounds() ?? rasterMap?.getBounds();
    return (
      b && {
        west: b.getWest(),
        east: b.getEast(),
        north: b.getNorth(),
        south: b.getSouth(),
      }
    );
  },
  endpoint: discoveryUrl,
  form: get("discovery-form"),
  category: get("discovery-category"),
  results: get("discovery-results"),
  status: get("discovery-status"),
  messages: () => copy[language].discovery,
  onSelect: (place) => {
    selectPlace(place, true);
    get("map-heading").scrollIntoView({ block: "nearest" });
  },
});

const planner = createPlanner({
  favorites: renderFavorites.items,
  matrix: matrixEndpoint
    ? (points, mode, signal) =>
        travelTimes(routeEndpoint, matrixEndpoint, points, mode, signal)
    : null,
  getLanguage: () => language,
  getWeather: () => weatherPanel.dataset.condition,
  loadStops: routing.loadStops,
  showRoute: routing.clearPlanner,
  findPlaces: (point, category, signal) =>
    discoverPlaces(
      discoveryUrl,
      category,
      {
        latitude: Number(point.latitude.toFixed(3)),
        longitude: Number(point.longitude.toFixed(3)),
      },
      AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    ),
});
const journal = mountJournal({
  getLanguage: () => language,
  getPlan: planner.snapshot,
  form: get("journal-form"),
  titleInput: get("note-title"),
  noteInput: get("note-text"),
  list: get("journal-list"),
  status: get("journal-status"),
  getLocation: () =>
    attach.checked && selected
      ? { ...selected, label: selected.label || coordinates(selected) }
      : null,
  onVisit: (place) => {
    selectPlace(place, true);
    get("map-heading").scrollIntoView({ block: "nearest" });
  },
  messages: () => ({
    ...copy[language].entries,
    locale: copy[language].locale,
  }),
});

function renderTheme() {
  document.documentElement.dataset.theme = theme;
  get("theme").textContent =
    copy[language][theme === "dark" ? "lightMode" : "darkMode"];
  get("theme").setAttribute("aria-pressed", String(theme === "dark"));
}

function renderLanguage() {
  const text = copy[language];
  document.documentElement.lang = text.locale;
  for (const node of document.querySelectorAll("[data-copy]")) {
    node.textContent =
      node.id === "place-name" && selected
        ? selected.label || coordinates(selected)
        : text[node.dataset.copy];
  }
  get("language").value = language;
  get("language").setAttribute("aria-label", text.language);
  renderSearch();
  renderFavorites();
  get("map").setAttribute("aria-label", text.mapLabel);
  get("journal-status").textContent = "";
  renderTheme();
  renderMapStatus();
  journal.render();
  discovery.render();
  routing.render();
  planner.render();
  alerts.render();
  refreshWeather.textContent = tripWeatherCopy[language].refresh;
  void showWeather(
    selected
      ? { ...selected, label: selected.label || coordinates(selected) }
      : undefined,
  );
}

refreshWeather.addEventListener("click", async () => {
  if (!selected) return;
  refreshWeather.disabled = true;
  try {
    await showWeather({
      ...selected,
      label: selected.label || coordinates(selected),
    });
  } finally {
    refreshWeather.disabled = false;
  }
});

get("theme").addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  preference.save("theme", theme);
  renderTheme();
  routeStyleReady = false;
  map?.setStyle(styles[theme], { diff: false });
});

get("language").addEventListener("change", (event) => {
  language = event.currentTarget.value;
  preference.save("language", language);
  renderLanguage();
});

renderLanguage();
void startMap();
