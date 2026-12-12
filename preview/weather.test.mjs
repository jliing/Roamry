import assert from "node:assert/strict";
import { test } from "node:test";
import { mountWeather, parseWeather } from "./weather.mjs";

const now = 1_800_000_000;

function weatherFixture() {
  return {
    timezone: "Asia/Kuala_Lumpur",
    current_units: {
      temperature_2m: "°C",
      wind_speed_10m: "km/h",
      wind_direction_10m: "°",
    },
    current: {
      time: now,
      temperature_2m: 28.1,
      is_day: 0,
      weather_code: 95,
      wind_speed_10m: 35.5,
      wind_direction_10m: 145,
    },
    hourly_units: { precipitation_probability: "%" },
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
    night: true,
    windSpeed: 35.5,
    windDirection: 145,
  });
  assert.deepEqual(value.hourly, [
    { time: now + 3_600, precipitation: 45 },
    { time: now + 7_200, precipitation: 60 },
  ]);
});

test("rejects unrecognized current conditions without discarding valid hourly probabilities", () => {
  const payload = weatherFixture();
  payload.current.weather_code = 100;
  payload.hourly.precipitation_probability = [8, null, 110];

  const invalid = parseWeather(payload, now - 10);
  assert.equal(invalid.current, null);
  assert.deepEqual(invalid.hourly, [{ time: now, precipitation: 8 }]);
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
    timeZone: "UTC",
  });
});

test("uses current labels and cached data when the locale changes", async (t) => {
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
  const panel = Object.assign(createElement(), {
    ownerDocument: { createElement },
    dataset: {},
    style: { removeProperty() {}, setProperty() {} },
  });
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(weatherFixture()),
  );
  const place = { latitude: 3.139, longitude: 101.687, label: "Kuala Lumpur" };
  let messages = { choose: "Choose a city" };
  const show = mountWeather({ panel, messages: () => messages });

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
});
