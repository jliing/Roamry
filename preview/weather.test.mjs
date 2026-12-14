import assert from "node:assert/strict";
import { test } from "node:test";
import { mountWeather, parseWeather } from "./weather.mjs";

const now = 1_800_000_000;

function weatherFixture() {
  return {
    timezone: "Asia/Kuala_Lumpur",
    utc_offset_seconds: 28800,
    current_units: {
      time: "unixtime",
      rain: "mm",
      snowfall: "cm",
      weather_code: "wmo code",
      temperature_2m: "°C",
      wind_speed_10m: "km/h",
      wind_direction_10m: "°",
    },
    current: {
      time: now,
      temperature_2m: 28.1,
      rain: 0.1,
      snowfall: 0,
      is_day: 0,
      weather_code: 95,
      wind_speed_10m: 35.5,
      wind_direction_10m: 145,
    },
    hourly_units: { time: "unixtime", precipitation_probability: "%" },
    hourly: {
      time: [now, now + 3_600, now + 7_200],
      precipitation_probability: [20, 45, 60],
    },
  };
}

test("keeps provider current conditions separate from future precipitation probabilities", () => {
  const value = parseWeather(weatherFixture(), now);

  assert.equal(value.timeZone, "Asia/Kuala_Lumpur");
  assert.deepEqual(value.current, {
    time: now,
    temperature: 28.1,
    condition: "storm",
    rain: 0.1,
    snow: 0,
    night: true,
    windSpeed: 35.5,
    windDirection: 145,
  });
  assert.deepEqual(value.hourly, [
    {
      time: now + 3_600,
      precipitation: 45,
      condition: null,
      temperature: null,
      snow: null,
    },
    {
      time: now + 7_200,
      precipitation: 60,
      condition: null,
      temperature: null,
      snow: null,
    },
  ]);
});

test("rejects unrecognized current conditions without discarding valid hourly probabilities", () => {
  const payload = weatherFixture();
  payload.current.weather_code = 100;
  payload.hourly.precipitation_probability = [8, null, 110];

  const invalid = parseWeather(payload, now - 10);
  assert.equal(invalid.current, null);
  assert.deepEqual(invalid.hourly, [
    {
      time: now,
      precipitation: 8,
      condition: null,
      temperature: null,
      snow: null,
    },
  ]);
});

test("rejects a mismatched or wrong-unit forecast without replacing valid current weather", () => {
  const payload = weatherFixture();
  payload.hourly_units.precipitation_probability = "mm";
  payload.hourly.precipitation_probability = [20];

  const value = parseWeather(payload, now);
  assert.equal(value.current.temperature, 28.1);
  assert.deepEqual(value.hourly, []);
});

test("shows no current or forecast values when both are missing", () => {
  assert.deepEqual(parseWeather({ timezone: "invalid" }, now), {
    current: null,
    hourly: [],
    daily: [],
    timeZone: "UTC",
  });
});

function mockPanel() {
  function createElement() {
    return {
      children: [],
      append(...children) {
        this.children.push(...children);
      },
      replaceChildren(...children) {
        this.children = children;
      },
      setAttribute() {},
    };
  }
  return Object.assign(createElement(), {
    ownerDocument: { createElement },
    dataset: {},
    style: { removeProperty() {}, setProperty() {} },
  });
}
test("uses current labels and cached data when the locale changes", async (t) => {
  const panel = mockPanel();
  t.mock.method(Date, "now", () => now * 1000);
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(weatherFixture()),
  );
  const place = { latitude: 3.139, longitude: 101.687, label: "Kuala Lumpur" };
  let messages = { choose: "Choose a city" };
  const updates = [];
  const show = mountWeather({
    panel,
    messages: () => messages,
    onWeather: (p, w) => updates.push([p, w]),
  });

  assert.equal(panel.children[0].textContent, "Choose a city");
  await show(place);
  assert.equal(panel.children[1].children[0].textContent, "Current conditions");

  messages = {
    locale: "zh-CN",
    current: "当前天气",
    conditions: { storm: "雷暴" },
  };
  await show(place);
  assert.equal(panel.children[1].children[0].textContent, "当前天气");
  assert.equal(panel.children[1].children[2].textContent, "雷暴");
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  const params = new URL(url).searchParams;
  assert.equal(options.credentials, "omit");
  assert.equal(options.referrerPolicy, "no-referrer");
  assert.equal(params.get("forecast_days"), "16");
  assert.equal(params.get("forecast_hours"), null);
  assert.equal(params.get("timezone"), "auto");
  assert.equal(params.get("timeformat"), "unixtime");
  assert.match(params.get("daily"), /snowfall_sum/);
  assert.match(params.get("hourly"), /precipitation_probability/);
  assert.match(params.get("current"), /rain,snowfall/);
  const expected = parseWeather(weatherFixture(), now);
  assert.deepEqual(updates, [
    [place, null],
    [place, expected],
    [place, expected],
  ]);
});

const seconds = (date) => Date.parse(date) / 1000;
function datedFixture() {
  const result = weatherFixture();
  result.daily_units = {
    time: "unixtime",
    weather_code: "wmo code",
    temperature_2m_min: "°C",
    temperature_2m_max: "°C",
    precipitation_probability_max: "%",
    snowfall_sum: "cm",
  };
  const today = Math.floor((now + 28800) / 86400) * 86400 - 28800;
  result.daily = {
    time: [today, today + 86400],
    weather_code: [61, 0],
    temperature_2m_min: [23.5, 22],
    temperature_2m_max: [31, 30],
    precipitation_probability_max: [74, 0],
    snowfall_sum: [0, 0],
  };
  return result;
}

test("honors destination-local dates, max precipitation and zero snowfall", () => {
  const result = parseWeather(datedFixture(), now);
  assert.deepEqual(result.daily, [
    {
      date: "2027-01-15",
      condition: "rain",
      min: 23.5,
      max: 31,
      precipitation: 74,
      snow: 0,
    },
    {
      date: "2027-01-16",
      condition: "sun",
      min: 22,
      max: 30,
      precipitation: 0,
      snow: 0,
    },
  ]);
});

test("offset identifies local day through a DST change even for a fixed-offset provider series", () => {
  const fixture = datedFixture();
  fixture.timezone = "America/New_York";
  fixture.utc_offset_seconds = -14400;
  const stamp = seconds("2026-10-31T12:00Z");
  fixture.current.time = stamp;
  fixture.daily.time = [
    seconds("2026-11-01T04:00Z"),
    seconds("2026-11-02T04:00Z"),
  ];
  assert.deepEqual(
    parseWeather(fixture, stamp).daily.map((row) => row.date),
    ["2026-11-01", "2026-11-02"],
  );
});

test("checks true horizon, array lengths, units, invalid zones and stale timestamps", () => {
  const data = datedFixture();
  const today = data.daily.time[0];
  data.daily.time = [today - 86400, today + 16 * 86400];
  assert.deepEqual(parseWeather(data, now).daily, []);
  data.daily.time = [today, today + 15 * 86400];
  assert.equal(parseWeather(data, now).daily.length, 2);
  data.daily.time = Array(17).fill(today);
  assert.deepEqual(parseWeather(data, now).daily, []);
  data.daily.time = [today, today + 86400];
  data.daily.weather_code = [88, 95];
  data.daily_units.snowfall_sum = "mm";
  data.daily.temperature_2m_min = [33, 19];
  data.daily.precipitation_probability_max = [5];
  assert.deepEqual(parseWeather(data, now).daily, [
    {
      date: "2027-01-16",
      condition: "storm",
      min: 19,
      max: 30,
      snow: null,
      precipitation: null,
    },
  ]);
  for (const change of [
    { timezone: "nonsense" },
    { utc_offset_seconds: null },
    { current: { time: now - 3601 } },
    { current: { time: now + 301 } },
  ]) {
    assert.deepEqual(parseWeather({ ...data, ...change }, now).daily, []);
  }
});

test("keeps hourly temperature and snow with unknown probability and omits out-of-window forecasts", () => {
  const data = weatherFixture();
  data.current_units.rain = "cm";
  data.current.snowfall = null;
  data.hourly_units = {
    ...data.hourly_units,
    temperature_2m: "°C",
    weather_code: "wmo code",
    snowfall: "cm",
  };
  data.hourly = {
    time: [now, now + 3600, now + 7 * 3600],
    temperature_2m: [1, -2, -6],
    precipitation_probability: [1, null, 25],
    weather_code: [0, 75, 95],
    snowfall: [0, 2.13, 0],
  };
  const result = parseWeather(data, now);
  assert.deepEqual(result.hourly, [
    {
      time: now + 3600,
      temperature: -2,
      precipitation: null,
      snow: 2.13,
      condition: "snow",
    },
  ]);
  assert.equal(result.current.rain, null);
  assert.equal(result.current.snow, null);
  data.hourly.time = Array(399).fill(now + 3600);
  assert.deepEqual(parseWeather(data, now).hourly, []);
});

test("late results cannot restore another place's forecast and failures clear it", async (t) => {
  t.mock.method(Date, "now", () => now * 1000);
  const panel = mockPanel();
  const events = [];
  const show = mountWeather({
    panel,
    onWeather: (place, w) =>
      events.push([place?.label, w?.daily.length ?? null]),
  });
  let resolve;
  const first = new Promise((done) => {
    resolve = done;
  });
  let count = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (count++ === 0) return first;
    if (count > 2) return Response.json(null, { status: 503 });
    return Response.json(datedFixture());
  });
  const a = { latitude: 2, longitude: 101, label: "A" };
  const b = { latitude: 3, longitude: 101, label: "B" };
  const old = show(a);
  await show(b);
  resolve(Response.json(datedFixture()));
  await old;
  assert.deepEqual(events, [
    ["A", null],
    ["B", null],
    ["B", 2],
  ]);
  await show(a);
  assert.equal(panel.dataset.state, "unavailable");
  assert.deepEqual(events.at(-1), ["A", null]);
  await show(null);
  assert.deepEqual(events.at(-1), [undefined, null]);
});

test("rejects responses larger than the shared body cap", async (t) => {
  t.mock.method(Date, "now", () => now * 1000);
  const panel = mockPanel();
  const show = mountWeather({ panel });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ...datedFixture(), padding: "a".repeat(2 * 1024 * 1024) }),
  );
  await show({ latitude: 3, longitude: 101 });
  assert.equal(panel.dataset.state, "unavailable");
  assert.equal(panel.dataset.condition, undefined);
});
