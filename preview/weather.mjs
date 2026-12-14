import { readRouteJson as readBoundedJson } from "./route-geometry.mjs";

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const SOURCE = "https://open-meteo.com/";
const TIMEOUT_MS = 12_000;
const CACHE_MS = 5 * 60_000;
const HOURS = 6;
const FORECAST_DAYS = 16;
const DAY = 86400;

const defaultMessages = {
  choose: "Select a place on the map to see its weather.",
  loading: "Loading weather…",
  unavailable: "Weather is temporarily unavailable.",
  current: "Current conditions",
  hourly: "Hourly forecast",
  precipitation: "Precipitation chance",
  rain: "Rain",
  snow: "Snowfall",
  unknown: "Unknown",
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
  if (typeof value !== "string" || !value || value.length > 100) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

// A missing value is unknown. Never coerce a provider null into 0% or 0 cm.
function measure(value, actual, unit, min, max) {
  return actual === unit && validNumber(value, min, max) ? value : null;
}

function currentOf(value, units, now) {
  if (
    !validTime(value?.time) ||
    units?.time !== "unixtime" ||
    value.time < now - 3600 ||
    value.time > now + 300 ||
    units.temperature_2m !== "°C" ||
    !validNumber(value.temperature_2m, -100, 100) ||
    units.weather_code !== "wmo code" ||
    !CONDITIONS.has(value.weather_code) ||
    ![0, 1].includes(value.is_day)
  )
    return null;

  return {
    time: value.time,
    temperature: value.temperature_2m,
    condition: CONDITIONS.get(value.weather_code),
    night: value.is_day === 0,
    rain: measure(value.rain, units.rain, "mm", 0, 2000),
    snow: measure(value.snowfall, units.snowfall, "cm", 0, 1000),
    windSpeed: measure(
      value.wind_speed_10m,
      units.wind_speed_10m,
      "km/h",
      0,
      500,
    ),
    windDirection: measure(
      value.wind_direction_10m,
      units.wind_direction_10m,
      "°",
      0,
      360,
    ),
  };
}

function rowReader(group, units, count, index) {
  return (key, unit, min, max) => {
    const series = group[key];
    if (!Array.isArray(series) || series.length !== count) return null;
    return measure(series[index], units[key], unit, min, max);
  };
}

function hourlyOf(value, units, after) {
  const times = value?.time;
  if (
    units?.time !== "unixtime" ||
    !Array.isArray(times) ||
    times.length > FORECAST_DAYS * 24 + 1
  )
    return [];

  const hours = [];
  let last = after;
  for (let index = 0; index < times.length; index++) {
    const time = times[index];
    if (!validTime(time) || time <= last || time > after + HOURS * 3600)
      continue;
    const read = rowReader(value, units, times.length, index);
    const condition =
      CONDITIONS.get(read("weather_code", "wmo code", 0, 99)) ?? null;
    const precipitation = read("precipitation_probability", "%", 0, 100);
    const temperature = read("temperature_2m", "°C", -100, 100);
    const snow = read("snowfall", "cm", 0, 1000);
    if (
      condition === null &&
      precipitation === null &&
      temperature === null &&
      snow === null
    )
      continue;
    hours.push({ time, precipitation, temperature, condition, snow });
    last = time;
    if (hours.length === HOURS) break;
  }
  return hours;
}

function localDay(timeZone, now) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now * 1000));
  const part = (key) => Number(parts.find((p) => p.type === key).value);
  return Date.UTC(part("year"), part("month") - 1, part("day")) / 1000;
}

function dailyOf(response, zone, now) {
  const group = response?.daily,
    units = response?.daily_units;
  const times = group?.time,
    offset = response?.utc_offset_seconds;
  if (
    !zone ||
    units?.time !== "unixtime" ||
    !Array.isArray(times) ||
    times.length > FORECAST_DAYS ||
    !Number.isInteger(offset) ||
    Math.abs(offset) > 14 * 3600 ||
    offset % 900 !== 0
  )
    return [];
  const today = localDay(zone, now);
  const days = [];
  let last = today - DAY;
  for (const [index, time] of times.entries()) {
    if (!validTime(time)) continue;
    // Open-Meteo encodes *daily* Unix timestamps with a fixed UTC offset.
    // Reapply this offset even when the local clock changes later in the trip.
    const midnight = time + offset;
    if (
      midnight % DAY !== 0 ||
      midnight <= last ||
      midnight >= today + FORECAST_DAYS * DAY
    )
      continue;
    const read = rowReader(group, units, times.length, index);
    let min = read("temperature_2m_min", "°C", -100, 100);
    let max = read("temperature_2m_max", "°C", -100, 100);
    if (min !== null && max !== null && min > max) min = max = null;
    const condition =
      CONDITIONS.get(read("weather_code", "wmo code", 0, 99)) ?? null;
    const precipitation = read("precipitation_probability_max", "%", 0, 100);
    const snow = read("snowfall_sum", "cm", 0, 1000);
    if ([min, max, condition, precipitation, snow].every((v) => v === null))
      continue;
    days.push({
      date: new Date(midnight * 1000).toISOString().slice(0, 10),
      condition,
      min,
      max,
      precipitation,
      snow,
    });
    last = midnight;
  }
  return days;
}

export function parseWeather(response, now = Date.now() / 1000) {
  const zone = timeZoneOf(response?.timezone);
  const stamp = response?.current?.time;
  const stale = validTime(stamp) && (stamp < now - 3600 || stamp > now + 300);
  const current = currentOf(response?.current, response?.current_units, now);
  return {
    current,
    hourly: stale
      ? []
      : hourlyOf(
          response?.hourly,
          response?.hourly_units,
          Math.max(current?.time ?? 0, now),
        ),
    daily: stale ? [] : dailyOf(response, zone, now),
    timeZone: zone ?? "UTC",
  };
}

async function forecastAt(latitude, longitude, signal) {
  const query = new URLSearchParams({
    latitude: latitude.toFixed(3),
    longitude: longitude.toFixed(3),
    current:
      "temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,rain,snowfall",
    hourly: "temperature_2m,weather_code,precipitation_probability,snowfall",
    daily:
      "weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,snowfall_sum",
    forecast_days: String(FORECAST_DAYS),
    timezone: "auto",
    timeformat: "unixtime",
  });
  const response = await fetch(`${ENDPOINT}?${query}`, {
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new Error("Weather request failed");
  }
  return parseWeather(await readBoundedJson(response));
}

export function mountWeather({ panel, messages = {}, onWeather }) {
  const doc = panel.ownerDocument;
  let active;
  let cached;
  let expiry;
  function display(place, label, item) {
    render(label, item.weather);
    onWeather?.(place, item.weather, item.validUntil, item.expires);
    expiry = setTimeout(
      () => {
        state("unavailable", "unavailable");
        onWeather?.(place, null);
      },
      Math.max(0, item.validUntil - Date.now()),
    );
    expiry.unref?.();
  }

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
    if (!current && !hourly.length && !weather.daily.length) {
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
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const number = new Intl.NumberFormat(text.locale, {
      maximumFractionDigits: 2,
    });
    const amount = (value, unit) =>
      value === null ? text.unknown : number.format(value) + unit;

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
      currentGroup.append(
        element(
          "p",
          "weather-amounts",
          text.rain +
            " · " +
            amount(current.rain, " mm") +
            " · " +
            text.snow +
            " · " +
            amount(current.snow, " cm"),
        ),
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
      forecast.append(
        element("p", "weather-caption", text.precipitation + " · " + text.snow),
      );
      const hours = element("ol", "weather-hours");
      for (const hour of hourly) {
        const entry = element("li", "weather-hour");
        entry.append(
          timeElement(hour.time, hourTime),
          element(
            "span",
            "weather-hour-condition",
            text.conditions[hour.condition] ?? text.unknown,
          ),
          element(
            "span",
            "weather-hour-temperature",
            amount(hour.temperature, " °C"),
          ),
          element(
            "strong",
            "weather-probability",
            amount(hour.precipitation, "%"),
          ),
          element("span", "weather-snow", amount(hour.snow, " cm")),
        );
        hours.append(entry);
      }
      forecast.append(hours);
    } else {
      forecast.append(element("p", "weather-message", text.unavailable));
    }

    const credit = element(
      "p",
      "weather-credit",
      `${text.model} · ${timeZone} · `,
    );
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
    clearTimeout(expiry);
    active?.abort();
    active = undefined;
    if (!place) {
      onWeather?.(place, null);
      state("idle", "choose");
      return;
    }
    const { latitude, longitude, label } = place;
    if (!validNumber(latitude, -90, 90) || !validNumber(longitude, -180, 180)) {
      state("unavailable", "unavailable");
      onWeather?.(place, null);
      return;
    }

    const coordinates = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
    const placeLabel = label ?? coordinates;
    if (
      cached?.coordinates === coordinates &&
      Math.min(cached.expires, cached.validUntil) > Date.now()
    ) {
      display(place, placeLabel, cached);
      return;
    }

    const request = new AbortController();
    active = request;
    state("loading", "loading");
    onWeather?.(place, null);
    const deadline = setTimeout(() => request.abort(), TIMEOUT_MS);
    try {
      const weather = await forecastAt(latitude, longitude, request.signal);
      if (request !== active) return;
      if (
        request.signal.aborted ||
        (!weather.current && !weather.hourly.length && !weather.daily.length)
      ) {
        state("unavailable", "unavailable");
        onWeather?.(place, null);
      } else {
        cached = {
          coordinates,
          weather,
          expires: Date.now() + CACHE_MS,
          validUntil: Math.min(
            Date.now() + 15 * 60_000,
            weather.current ? (weather.current.time + 3600) * 1000 : Infinity,
          ),
        };
        display(place, placeLabel, cached);
      }
    } catch {
      if (request === active) {
        state("unavailable", "unavailable");
        onWeather?.(place, null);
      }
    } finally {
      clearTimeout(deadline);
      if (active === request) active = undefined;
    }
  };
}
