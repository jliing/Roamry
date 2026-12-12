const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const SOURCE = "https://open-meteo.com/";
const TIMEOUT_MS = 6_000;
const CACHE_MS = 5 * 60_000;
const HOURS = 6;

const defaultMessages = {
  choose: "Select a place on the map to see its weather.",
  loading: "Loading weather…",
  unavailable: "Weather is temporarily unavailable.",
  current: "Current conditions",
  hourly: "Hourly forecast",
  precipitation: "Precipitation chance",
  wind: "Wind",
  model: "Modelled conditions",
  conditions: {
    sun: "Clear",
    clouds: "Cloudy",
    fog: "Fog",
    rain: "Rain",
    snow: "Snow",
    storm: "Thunderstorm",
    night: "Clear night",
  },
};

const CONDITIONS = new Map([
  [0, "sun"],
  [1, "sun"],
  [2, "clouds"],
  [3, "clouds"],
  [45, "fog"],
  [48, "fog"],
  ...[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].map((code) => [
    code,
    "rain",
  ]),
  ...[71, 73, 75, 77, 85, 86].map((code) => [code, "snow"]),
  ...[95, 96, 99].map((code) => [code, "storm"]),
]);

const validNumber = (value, minimum, maximum) =>
  Number.isFinite(value) && value >= minimum && value <= maximum;
const validTime = (value) =>
  Number.isInteger(value) && validNumber(value, 1, 1e10);

function timeZoneOf(value) {
  if (typeof value !== "string") return "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
}

function currentOf(value, units) {
  if (
    !value ||
    !validTime(value.time) ||
    units?.temperature_2m !== "°C" ||
    !validNumber(value.temperature_2m, -100, 100) ||
    !CONDITIONS.has(value.weather_code) ||
    ![0, 1].includes(value.is_day)
  ) {
    return null;
  }

  return {
    time: value.time,
    temperature: value.temperature_2m,
    condition: CONDITIONS.get(value.weather_code),
    night: value.is_day === 0,
    windSpeed:
      units.wind_speed_10m === "km/h" &&
      validNumber(value.wind_speed_10m, 0, 500)
        ? value.wind_speed_10m
        : null,
    windDirection:
      units.wind_direction_10m === "°" &&
      validNumber(value.wind_direction_10m, 0, 360)
        ? value.wind_direction_10m
        : null,
  };
}

function hourlyOf(value, units, after) {
  const times = value?.time;
  const probabilities = value?.precipitation_probability;
  if (
    units?.precipitation_probability !== "%" ||
    !Array.isArray(times) ||
    !Array.isArray(probabilities) ||
    times.length !== probabilities.length ||
    times.length > HOURS + 1
  ) {
    return [];
  }

  const hours = [];
  let last = after;
  for (let index = 0; index < times.length; index++) {
    const time = times[index];
    const precipitation = probabilities[index];
    if (!validTime(time) || time <= last || !validNumber(precipitation, 0, 100))
      continue;
    hours.push({ time, precipitation });
    last = time;
    if (hours.length === HOURS) break;
  }
  return hours;
}

export function parseWeather(response, now = Date.now() / 1000) {
  const current = currentOf(response?.current, response?.current_units);
  return {
    current,
    hourly: hourlyOf(
      response?.hourly,
      response?.hourly_units,
      Math.max(current?.time ?? 0, now),
    ),
    timeZone: timeZoneOf(response?.timezone),
  };
}

async function forecastAt(latitude, longitude, signal) {
  const query = new URLSearchParams({
    latitude: latitude.toFixed(3),
    longitude: longitude.toFixed(3),
    current:
      "temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m",
    hourly: "precipitation_probability",
    forecast_hours: String(HOURS + 1),
    timezone: "auto",
    timeformat: "unixtime",
  });
  const response = await fetch(`${ENDPOINT}?${query}`, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok) throw new Error("Weather request failed");
  return parseWeather(await response.json());
}

export function mountWeather({ panel, messages = {} }) {
  const doc = panel.ownerDocument;
  let active;
  let cached;

  function localizedMessages() {
    const labels = typeof messages === "function" ? messages() : messages;
    return {
      ...defaultMessages,
      ...labels,
      conditions: { ...defaultMessages.conditions, ...labels?.conditions },
    };
  }

  function element(tag, className, content) {
    const node = doc.createElement(tag);
    node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function state(status, messageKey) {
    panel.dataset.state = status;
    delete panel.dataset.condition;
    delete panel.dataset.night;
    delete panel.dataset.windy;
    panel.style.removeProperty("--wind-direction");
    if (messageKey !== undefined) {
      const message = element(
        "p",
        "weather-message",
        localizedMessages()[messageKey],
      );
      message.setAttribute("role", "status");
      panel.replaceChildren(message);
    }
  }

  function render(label, weather) {
    const text = localizedMessages();
    const { current, timeZone } = weather;
    const hourly = weather.hourly.filter(
      ({ time }) => time > Date.now() / 1000,
    );
    if (!current && !hourly.length) {
      state("unavailable", "unavailable");
      return;
    }
    const currentTime = new Intl.DateTimeFormat(text.locale, {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    const hourTime = new Intl.DateTimeFormat(text.locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
    });
    const number = new Intl.NumberFormat(text.locale, {
      maximumFractionDigits: 1,
    });

    function timeElement(time, formatter) {
      const date = new Date(time * 1000);
      const node = element("time", "weather-time", formatter.format(date));
      node.dateTime = date.toISOString();
      return node;
    }

    state("ready");
    const currentGroup = element("section", "weather-current");
    currentGroup.append(element("h3", "weather-title", text.current));
    if (current) {
      panel.dataset.condition = current.condition;
      panel.dataset.night = String(current.night);
      panel.dataset.windy = String(
        current.windSpeed !== null && current.windSpeed >= 30,
      );
      if (current.windDirection !== null)
        panel.style.setProperty(
          "--wind-direction",
          `${current.windDirection}deg`,
        );
      const condition =
        current.night && current.condition === "sun"
          ? "night"
          : current.condition;
      currentGroup.append(
        element(
          "strong",
          "weather-temp",
          `${number.format(current.temperature)} °C`,
        ),
        element("p", "weather-condition", text.conditions[condition]),
        timeElement(current.time, currentTime),
      );
      if (current.windSpeed !== null) {
        currentGroup.append(
          element(
            "p",
            "weather-wind",
            `${text.wind} · ${number.format(current.windSpeed)} km/h`,
          ),
        );
      }
    } else {
      currentGroup.append(element("p", "weather-message", text.unavailable));
    }

    const forecast = element("section", "weather-forecast");
    forecast.append(element("h3", "weather-title", text.hourly));
    if (hourly.length) {
      forecast.append(element("p", "weather-caption", text.precipitation));
      const hours = element("ol", "weather-hours");
      for (const hour of hourly) {
        const entry = element("li", "weather-hour");
        entry.append(
          timeElement(hour.time, hourTime),
          element(
            "strong",
            "weather-probability",
            `${number.format(hour.precipitation)}%`,
          ),
        );
        hours.append(entry);
      }
      forecast.append(hours);
    } else {
      forecast.append(element("p", "weather-message", text.unavailable));
    }

    const credit = element("p", "weather-credit", `${text.model} · `);
    const source = element("a", "weather-source", "Open-Meteo");
    source.href = SOURCE;
    credit.append(source);
    panel.replaceChildren(
      element("p", "weather-place", label),
      currentGroup,
      forecast,
      credit,
    );
  }

  state("idle", "choose");
  return async function show(place) {
    active?.abort();
    active = undefined;
    if (!place) {
      state("idle", "choose");
      return;
    }
    const { latitude, longitude, label } = place;
    if (!validNumber(latitude, -90, 90) || !validNumber(longitude, -180, 180)) {
      state("unavailable", "unavailable");
      return;
    }

    const coordinates = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
    const placeLabel = label ?? coordinates;
    if (cached?.coordinates === coordinates && cached.expires > Date.now()) {
      render(placeLabel, cached.weather);
      return;
    }

    const request = new AbortController();
    active = request;
    state("loading", "loading");
    const deadline = setTimeout(() => request.abort(), TIMEOUT_MS);
    try {
      const weather = await forecastAt(latitude, longitude, request.signal);
      if (request !== active) return;
      if (
        request.signal.aborted ||
        (!weather.current && !weather.hourly.length)
      ) {
        state("unavailable", "unavailable");
      } else {
        cached = { coordinates, weather, expires: Date.now() + CACHE_MS };
        render(placeLabel, weather);
      }
    } catch {
      if (request === active) state("unavailable", "unavailable");
    } finally {
      clearTimeout(deadline);
      if (active === request) active = undefined;
    }
  };
}
