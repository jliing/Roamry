import { categoryLabel } from "./place-categories.mjs";
import { searchWorld } from "./world-search.mjs";
import { extractDetails } from "./poi-details.mjs";
const defaultMessages = {
  locale: "en",
  loading: "Loading the GeoNames city directory…",
  empty: "No matching cities.",
  unavailable: "City search is temporarily unavailable.",
  tooShort: "Enter at least two characters to find a city.",
  results: (count) => `${count} ${count === 1 ? "city" : "cities"} found.`,
};

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

export function indexCities(raw) {
  if (!Array.isArray(raw) || !raw.length)
    throw new Error("Empty GeoNames city directory.");
  return raw.map((entry) => {
    if (!Array.isArray(entry)) throw new Error("Invalid GeoNames city record.");
    const [id, name, code, latitude, longitude, population, alternateNames] =
      entry;
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      typeof name !== "string" ||
      !name ||
      typeof code !== "string" ||
      !/^[A-Z]{2}$/.test(code) ||
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 ||
      !Number.isSafeInteger(population) ||
      population < 0 ||
      typeof alternateNames !== "string"
    ) {
      throw new Error("Invalid GeoNames city record.");
    }
    const key = normalize(name);
    const aliases = [
      ...new Set(alternateNames.split(",").map(normalize)),
    ].filter((alias) => alias && alias !== key);
    return {
      id,
      updatedAt: entry[7],
      name,
      code,
      latitude,
      longitude,
      population,
      key,
      aliases,
    };
  });
}

export function searchCities(index, query, locale = "en") {
  const key = normalize(query);
  if (key.length < 2) return [];
  const terms = key.split(" ");
  const display = new Intl.DisplayNames([locale], { type: "region" });
  const countries = new Map();
  const matches = [];

  for (const city of index) {
    let rank = 0;
    if (city.key === key) rank = 5;
    else if (city.aliases.includes(key)) rank = 4;
    else if (city.key.startsWith(key)) rank = 3;
    else if (city.aliases.some((alias) => alias.startsWith(key))) rank = 2;
    else if (terms.every((term) => city.key.includes(term))) rank = 1;

    if (!countries.has(city.code)) {
      const name = display.of(city.code);
      countries.set(city.code, {
        name,
        key: normalize(`${name} ${city.code}`),
      });
    }
    const country = countries.get(city.code);
    if (!rank && terms.length > 1) {
      const combinedTerms = terms.filter((term) => !country.key.includes(term));
      if (
        combinedTerms.length &&
        [city.key, ...city.aliases].some((alias) =>
          combinedTerms.every((term) => alias.includes(term)),
        )
      )
        rank = 1;
    }
    if (rank) matches.push({ city, country: country.name, rank });
  }

  return matches
    .sort((a, b) => b.rank - a.rank || b.city.population - a.city.population)
    .slice(0, 8)
    .map(({ city, country }) => ({
      id: "geonames:" + city.id,
      provider: "GeoNames",
      updatedAt: city.updatedAt,
      source: "https://www.geonames.org/" + city.id + "/",
      category: "city",
      name: city.name,
      country,
      latitude: city.latitude,
      longitude: city.longitude,
    }));
}

// A square, station and street can all have the same name. Keep distinct
// OSM records selectable and use provider facts to disambiguate them.
export function placeResultLabel(place, results, locale) {
  const label = [place.label, place.context].filter(Boolean).join(", ");
  const type =
    categoryLabel(place.category, locale.split("-")[0]) || place.sourceType;
  const repeated = results.some(
    (p) =>
      p.id !== place.id &&
      p.label === place.label &&
      p.context === place.context,
  );
  return [
    label,
    type,
    repeated &&
      [place.latitude.toFixed(5), place.longitude.toFixed(5)].join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function mountCitySearch({
  form,
  input,
  results,
  status,
  onSelect,
  messages = {},
  scope,
  photonUrl,
}) {
  let catalog, active;
  function reset() {
    request++;
    active?.abort();
    results.replaceChildren();
    status.textContent = "";
    status.dataset.state = "";
  }
  let request = 0;
  const controller = new AbortController();

  async function loadCities() {
    catalog ??= fetch(new URL("./cities.json", import.meta.url), {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Could not load the GeoNames city directory.");
        return indexCities((await response.json()).cities);
      })
      .catch((error) => {
        catalog = undefined;
        throw error;
      });
    return catalog;
  }

  async function submit(event) {
    event.preventDefault();
    reset();
    const id = request;
    const remote = scope.value === "world";
    active = new AbortController();
    const labels = {
      ...defaultMessages,
      ...(typeof messages === "function" ? messages() : messages),
    };
    results.replaceChildren();
    const query = input.value.trim().slice(0, 100);
    if (normalize(query).length < 2) {
      status.dataset.state = "warning";
      status.textContent = labels.tooShort;
      return;
    }
    status.dataset.state = "loading";
    status.textContent = labels.loading;
    try {
      const cities = remote
        ? await searchWorld(photonUrl, query, active.signal)
        : searchCities(await loadCities(), query, labels.locale);
      if (id !== request) return;
      const document = results.ownerDocument;
      for (const city of cities) {
        const item = document.createElement(
          results.tagName === "UL" || results.tagName === "OL" ? "li" : "div",
        );
        const button = document.createElement("button");
        button.type = "button";
        button.className = "city-result";
        button.textContent = remote
          ? placeResultLabel(city, cities, labels.locale)
          : `${city.name}, ${city.country}`;
        button.addEventListener("click", () => {
          onSelect(
            remote
              ? city
              : {
                  ...city,
                  label: button.textContent,
                  details: extractDetails({ "name:en": city.name }),
                },
          );
          button.setAttribute("aria-current", "location");
        });
        item.append(button);
        results.append(item);
      }
      status.dataset.state = cities.length ? "success" : "";
      status.textContent = cities.length
        ? typeof labels.results === "function"
          ? labels.results(cities.length)
          : labels.results
        : labels.empty;
    } catch (error) {
      if (id === request) {
        status.dataset.state = "error";
        status.textContent =
          remote && error instanceof RangeError
            ? labels.wait
            : labels.unavailable;
      }
    }
  }

  form.addEventListener("submit", submit);
  input.addEventListener("input", reset);
  return reset;
}
