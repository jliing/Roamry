import {
  GPUInitializationError,
  Map as LibreMap,
  Marker,
  NavigationControl,
} from "./vendor/maplibre-gl.mjs";
import { mountCitySearch } from "./city-search.mjs";
import { copy } from "./copy.mjs";
import { discoveryUrl } from "./discovery-config.mjs";
import { mountDiscovery } from "./discovery.mjs";
import { mountJournal } from "./journal.mjs";
import { mountWeather } from "./weather.mjs";

const get = (id) => document.getElementById(id);
const preferDark = matchMedia("(prefers-color-scheme: dark)");
const styles = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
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
const attach = get("attach-place");

const showWeather = mountWeather({
  panel: weatherPanel,
  messages: () => ({
    ...copy[language].forecast,
    locale: copy[language].locale,
  }),
});

function updateMapEffect() {
  const condition = weatherPanel.dataset.condition;
  const effects =
    Boolean(condition) && get("motion").checked && !reducedMotion.matches;
  mapWeather.dataset.on = String(effects);
  mapWeather.dataset.condition = condition ?? "";
  mapWeather.dataset.night = weatherPanel.dataset.night ?? "false";
  mapWeather.dataset.windy = weatherPanel.dataset.windy ?? "false";
  mapWeather.style.setProperty(
    "--wind-direction",
    weatherPanel.style.getPropertyValue("--wind-direction"),
  );
}
const weatherObserver = new MutationObserver(updateMapEffect);
weatherObserver.observe(weatherPanel, {
  attributes: true,
  attributeFilter: ["data-condition", "data-night", "data-windy", "style"],
});
get("motion").addEventListener("change", updateMapEffect);
reducedMotion.addEventListener("change", updateMapEffect);

function coordinates(place) {
  return `${place.latitude.toFixed(3)}°, ${place.longitude.toFixed(3)}°`;
}

function selectPlace(place, recenter = false) {
  selected = place;
  discovery.setCenter(place);
  const label = place.label || coordinates(place);
  get("place-name").textContent = label;
  attach.disabled = false;
  if (map) {
    if (!marker) {
      marker = new Marker({ color: "#a65340" })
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
    map.on("load", () => {
      mapLoaded = true;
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
          onPick: selectPlace,
          onStatus: (status) => {
            if (["loadingMap", "noMap", ""].includes(mapStatus)) {
              mapStatus = status;
              renderMapStatus();
            }
          },
        });
        if (selected) rasterMap.select(selected, true);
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

mountCitySearch({
  form: get("city-form"),
  input: get("city-query"),
  results: get("city-results"),
  status: get("city-status"),
  messages: () => ({ ...copy[language].city, locale: copy[language].locale }),
  onSelect: (city) =>
    selectPlace({ ...city, label: `${city.name}, ${city.country}` }, true),
});

const discovery = mountDiscovery({
  endpoint: discoveryUrl,
  form: get("discovery-form"),
  category: get("discovery-category"),
  results: get("discovery-results"),
  status: get("discovery-status"),
  messages: () => copy[language].discovery,
  onSelect: selectPlace,
});

const journal = mountJournal({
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
  get("city-query").setAttribute("aria-label", text.cityInput);
  get("city-query").placeholder = text.cityExample;
  get("map").setAttribute("aria-label", text.mapLabel);
  get("city-results").replaceChildren();
  get("city-status").textContent = "";
  get("journal-status").textContent = "";
  renderTheme();
  renderMapStatus();
  journal.render();
  discovery.render();
  void showWeather(
    selected
      ? { ...selected, label: selected.label || coordinates(selected) }
      : undefined,
  );
}

get("theme").addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  preference.save("theme", theme);
  renderTheme();
  map?.setStyle(styles[theme]);
});

get("language").addEventListener("change", (event) => {
  language = event.currentTarget.value;
  preference.save("language", language);
  renderLanguage();
});

renderLanguage();
void startMap();
