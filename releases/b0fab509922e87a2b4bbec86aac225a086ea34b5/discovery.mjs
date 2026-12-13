import { extractDetails, mountDetails } from "./poi-details.mjs";
import {
  tilePlaces,
  inArea,
  areaForBounds,
  nightMarket,
  matchesKeyword,
} from "./nearby-tiles.mjs";

const RADIUS_METRES = 1_000;
const LIMIT = 20;
const MAX_RESPONSE_BYTES = 128_000;
const TIMEOUT_MS = 8_000;
const RETRY_MS = 3_000;
const CACHE_MS = 60_000;
const TYPES = new Set(["node", "way", "relation"]);

const categories = {
  attractions: [
    [
      "tourism",
      /^(attraction|museum|gallery|artwork|viewpoint|zoo|theme_park)$/,
    ],
  ],
  restaurants: [["amenity", /^(restaurant|fast_food|food_court)$/]],
  bars: [["amenity", /^(bar|pub|biergarten)$/]],
  hotels: [["tourism", /^hotel$/]],
  nightMarkets: [["amenity", /^marketplace$/]],
  cafes: [["amenity", /^cafe$/]],
  shopping: [
    ["shop", /^(no|vacant|yes|ticket)$/, true],
    ["amenity", /^marketplace$/],
  ],
  outdoors: [
    ["leisure", /^(park|nature_reserve|garden)$/],
    ["natural", /^(peak|beach)$/],
  ],
};

categories.all = Object.entries(categories)
  .filter(([key]) => key !== "nightMarkets")
  .flatMap(([, values]) => values);

export function overpassEndpoint(value) {
  if (!value) return null;
  if (/[\s\\?#]/.test(value))
    throw new Error("Invalid Roamry Overpass endpoint.");
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Use a same-origin path or an HTTPS Overpass endpoint.");
  }
  return url.href;
}

function validLocation(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  );
}

export function makeOverpassQuery(category, { latitude, longitude }, area) {
  if (
    !Object.hasOwn(categories, category) ||
    !validLocation(latitude, longitude)
  ) {
    throw new Error("Invalid nearby search.");
  }
  const bounds = area
    ? [area.south, area.west, area.north, area.east]
        .map((value) => value.toFixed(5))
        .join(",")
    : `around:${RADIUS_METRES},${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const statements = categories[category].map(
    ([key, value, exclude]) =>
      `nwr(${bounds})["name"]["${key}"]` +
      `["${key}"${exclude ? "!" : ""}~"${value.source}"];`,
  );
  return `[out:json][timeout:6][maxsize:8388608];(${statements.join("")});out center ${LIMIT};`;
}

function distanceTo(center, latitude, longitude) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((latitude - center.latitude) * rad) / 2) ** 2 +
    Math.cos(center.latitude * rad) *
      Math.cos(latitude * rad) *
      Math.sin(((longitude - center.longitude) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function parseOverpassPlaces(
  payload,
  category,
  center,
  { area, keyword } = {},
) {
  if (
    !Array.isArray(payload?.elements) ||
    payload.elements.length > LIMIT ||
    payload.remark ||
    !Object.hasOwn(categories, category) ||
    !validLocation(center.latitude, center.longitude)
  ) {
    throw new Error("Invalid Overpass response.");
  }
  const places = new Map();
  for (const row of payload.elements) {
    if (!TYPES.has(row?.type) || !Number.isSafeInteger(row.id) || row.id < 1) {
      continue;
    }
    const label =
      typeof row.tags?.name === "string" ? row.tags.name.trim() : "";
    const matches = categories[category].some(([key, value, exclude]) => {
      const tag = row.tags?.[key];
      return typeof tag === "string" && value.test(tag) !== Boolean(exclude);
    });
    const { lat, lon } = row.type === "node" ? row : (row.center ?? {});
    if (!label || label.length > 200 || !matches || !validLocation(lat, lon))
      continue;
    const distance = distanceTo(center, lat, lon);
    if (
      !matchesKeyword(row.tags, keyword) ||
      (category === "nightMarkets" && !nightMarket(row.tags))
    )
      continue;
    if (area ? !inArea(area, lat, lon) : distance > RADIUS_METRES) continue;
    const id = `osm:${row.type}:${row.id}`;
    places.set(id, {
      id,
      label,
      details: extractDetails(row.tags),
      latitude: lat,
      longitude: lon,
      distance,
      source: `https://www.openstreetmap.org/${row.type}/${row.id}`,
    });
  }
  return [...places.values()].sort((a, b) => a.distance - b.distance);
}

async function boundedJson(response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing Overpass response body.");
  const decoder = new TextDecoder();
  let size = 0;
  let content = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(content + decoder.decode());
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Overpass response exceeded the limit.");
    }
    content += decoder.decode(value, { stream: true });
  }
}

export async function discoverPlaces(
  endpoint,
  category,
  center,
  signal,
  { bounds, keyword = "" } = {},
) {
  const area = bounds ? areaForBounds(bounds) : undefined;
  if ((bounds && !area) || (endpoint && area && area.zoom !== 14))
    throw new RangeError("Zoom in to search a smaller area");
  if (area) center = area.center;
  if (
    !Object.hasOwn(categories, category) ||
    !validLocation(center.latitude, center.longitude) ||
    typeof keyword !== "string" ||
    keyword.length > 80
  )
    throw new Error("Invalid search");
  const options = { area, keyword };
  if (!endpoint) {
    const mapped = await tilePlaces(
      category,
      center,
      RADIUS_METRES,
      signal,
      options,
    );
    return mapped
      .map((place) => ({
        ...place,
        distance: distanceTo(center, place.latitude, place.longitude),
      }))
      .filter((place) =>
        area
          ? inArea(area, place.latitude, place.longitude)
          : place.distance <= RADIUS_METRES,
      )
      .sort((a, b) => a.distance - b.distance)
      .slice(0, LIMIT);
  }
  const response = await fetch(endpoint, {
    method: "POST",
    body: new URLSearchParams({
      data: makeOverpassQuery(category, center, area),
    }),
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "strict-origin-when-cross-origin",
    signal,
  });
  if (!response.ok) throw new Error("Overpass request failed.");
  return parseOverpassPlaces(
    await boundedJson(response),
    category,
    center,
    options,
  );
}

export function mountDiscovery({
  endpoint,
  form,
  category,
  results,
  status,
  messages,
  onSelect,
  getBounds,
}) {
  form.hidden = false;
  const button = form.querySelector("button");
  const keyword = form.querySelector("#discovery-keyword");
  const viewport = form.querySelector("#discovery-viewport");
  const details = results.ownerDocument.getElementById("discovery-details");
  let selected;
  let clearDetails;
  let renderedLanguage;
  let center;
  let active;
  let nextRequest = 0;
  let cached;
  let state = "choose";
  let places = [];

  function render() {
    button.disabled = (!center && !viewport.checked) || state === "loading";
    viewport.disabled = keyword.disabled = state === "loading";
    category.disabled = state === "loading";
    const text = messages();
    button.textContent = viewport.checked ? text.findInMap : text.findNearby;
    keyword.placeholder = text.keyword;
    keyword.setAttribute("aria-label", text.keyword);
    if (selected && renderedLanguage !== text.language) {
      clearDetails?.();
      details.replaceChildren();
      clearDetails = mountDetails(details, selected, text.language);
      renderedLanguage = text.language;
    }
    const labels = viewport.checked ? { ...text, ...text.area } : text;
    status.dataset.state =
      {
        unavailable: "error",
        wait: "warning",
        zoom: "warning",
        ready: "success",
        loading: "loading",
      }[state] ?? "";
    status.textContent =
      state === "ready" ? labels.results(places.length) : labels[state];
    results.replaceChildren(
      ...places.map((place) => {
        const doc = results.ownerDocument;
        const item = doc.createElement("li");
        const select = doc.createElement("button");
        select.type = "button";
        select.textContent = place.label;
        select.addEventListener("click", () => onSelect(place, true));
        const source = doc.createElement("a");
        source.className = "credit";
        source.href = place.source;
        source.textContent = text.source;
        const distance = doc.createElement("span");
        distance.className = "fine-print";
        distance.textContent = `≈ ${Math.round(place.distance)} m · `;
        item.append(select, distance, source);
        return item;
      }),
    );
  }

  function reset() {
    places = [];
    state = center || viewport.checked ? "idle" : "choose";
    render();
  }
  category.addEventListener("change", reset);
  viewport.addEventListener("change", reset);
  keyword.addEventListener("input", reset);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if ((!center && !viewport.checked) || active) return;
    const choice = category.value;
    const bounds = viewport.checked ? getBounds?.() : undefined;
    if (viewport.checked && !bounds) {
      places = [];
      state = "unavailable";
      render();
      return;
    }
    const options = { bounds, keyword: keyword.value.trim() };
    const key = JSON.stringify([choice, options, center]);
    const now = Date.now();
    places = [];
    if (cached?.key === key && cached.expiry > now) {
      places = cached.places;
      state = places.length ? "ready" : "empty";
      render();
      return;
    }
    if (now < nextRequest) {
      state = "wait";
      render();
      return;
    }
    nextRequest = now + RETRY_MS;
    const request = new AbortController();
    active = request;
    const timer = setTimeout(() => request.abort(), TIMEOUT_MS);
    state = "loading";
    render();
    try {
      const hits = await discoverPlaces(
        endpoint,
        choice,
        center,
        request.signal,
        options,
      );
      if (active !== request) return;
      places = hits;
      state = hits.length ? "ready" : "empty";
      cached = { key, places, expiry: Date.now() + CACHE_MS };
    } catch (error) {
      if (active !== request) return;
      state = error instanceof RangeError && bounds ? "zoom" : "unavailable";
    } finally {
      clearTimeout(timer);
      if (active === request) {
        active = undefined;
        render();
      }
    }
  });

  render();
  return {
    render,
    setCenter(place) {
      active?.abort();
      active = undefined;
      // Use the same rounded position for request, cache and result bounds.
      center = {
        latitude: Number(place.latitude.toFixed(3)),
        longitude: Number(place.longitude.toFixed(3)),
      };
      clearDetails?.();
      clearDetails = undefined;
      renderedLanguage = undefined;
      details.replaceChildren();
      selected = place.details ? place : null;
      reset();
    },
  };
}
