import { snapshotPlan } from "./journal-plan.mjs";
import { copy } from "./copy.mjs";
import { plannerCopy } from "./planner-copy.mjs";
import { separation } from "./planner-order.mjs";
import { categoryLabel, filters } from "./place-categories.mjs";
import {
  localDate,
  dayForecast,
  describeForecast,
  tripWeatherCopy,
} from "./trip-weather.mjs";
import { addDays } from "./day-schedule.mjs";
import { samePlace } from "./route-order.mjs";
import {
  allowance,
  weatherAlternative,
  lookupPlan,
  editedDay,
  regenerateDay,
  withRoute,
  explanationStyle,
  tripDate,
} from "./planner-engine.mjs";
const categories = filters.filter(
  (key) => !["hotels", "lodging", "all"].includes(key),
);

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function action(text, handler, disabled = false) {
  const node = element("button", text, "quiet-button");
  node.type = "button";
  node.disabled = disabled;
  node.addEventListener("click", handler);
  return node;
}

function name(place) {
  return (
    place.label ||
    place.name ||
    place.latitude.toFixed(4) + "°, " + place.longitude.toFixed(4) + "°"
  );
}

export function createPlanner({
  getLanguage,
  findPlaces,
  loadStops,
  showRoute,
  getWeather,
  favorites,
  matrix,
}) {
  const root = document.getElementById("planner");
  const details = element("details");
  const title = element("summary");
  title.style.cursor = "pointer";
  const form = element("form", "", "route-form");
  const weather = element("p", "", "fine-print");
  const notice = element("p", "", "status");
  notice.setAttribute("role", "status");
  const output = element("div", "", "route-form");
  details.append(title, form, notice, output);
  root.append(details);
  let center,
    active,
    plan,
    selectedDay,
    message,
    style = "brief";
  const must = new Set();
  let dateEdited = false;
  let forecast,
    alerts = [],
    suggestion;
  function outlook(day) {
    return dayForecast(
      forecast,
      plan.destination,
      addDays(plan.date, day),
      alerts,
    );
  }

  function displayWeather(card, day) {
    const lang = getLanguage(),
      t = tripWeatherCopy[lang];
    const info = outlook(day);
    const row = element(
      "p",
      describeForecast(info, lang, copy[lang].forecast),
      "fine-print",
    );
    row.dataset.dayWeather = "";
    if (["severe", "alert"].includes(info.advice))
      row.dataset.state = "warning";
    card.append(row);
    if (suggestion?.day === day) {
      const item = suggestion;
      const box = element("div", "", "route-form");
      box.dataset.weatherProposal = "";
      box.setAttribute("role", "status");
      if (item.note) box.append(element("p", t[item.note], "fine-print"));
      else {
        const { place, previous, result } = item.change;
        const source = element(
          "a",
          place.label +
            " · " +
            category(place.category) +
            " · " +
            place.provider,
        );
        source.href = place.source;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
        const confirm = action(t.apply, () => {
          if (active || suggestion !== item) return;
          if (
            item.base !== plan.schedules[day] ||
            item.forecast !== forecast ||
            outlook(day).category !== item.category
          ) {
            suggestion = { day, note: "stale" };
          } else {
            replaceDay(day, result);
            suggestion = { day, note: "updated" };
          }
          renderPlan();
        });
        confirm.dataset.weatherApply = "";
        confirm.className = "action";
        const cancel = action(t.cancel, () => {
          suggestion = undefined;
          renderPlan();
        });
        cancel.dataset.weatherCancel = "";
        box.append(
          element("p", t.replace + " · " + previous.label),
          element("strong", t.with),
          source,
          element(
            "p",
            [
              place.details.hours || text().hoursUnknown,
              text().price + " · " + (place.details.price || text().unknown),
              t.warning,
            ].join(" · "),
            "fine-print",
          ),
          confirm,
          cancel,
        );
      }
      card.append(box);
      if (!item.note) return;
    }
    if (info.category && plan.visits[day].some((p) => !p.must)) {
      const preview = action(t.preview, () => run("weather", day));
      preview.dataset.weatherPreview = "";
      card.append(preview);
    }
  }
  const preferences = {
    date: tripDate(),
    party: 1,
    budgetAmount: "",
    currency: "USD",
    companions: "",
    pace: "normal",
    diet: "",
    lodging: "",
    roundTrip: false,
    days: 1,
    mode: "pedestrian",
    budget: "standard",
  };
  const interests = new Set(["attractions", "cafes"]);
  const text = () => plannerCopy[getLanguage()];
  const category = (key) => categoryLabel(key, getLanguage());
  function refreshWeather() {
    const key = getWeather();
    const condition = copy[getLanguage()].forecast.conditions[key];
    const advice = ["storm", "fog"].includes(key)
      ? "severe"
      : ["snow", "rain"].includes(key)
        ? "shelter"
        : "check";
    weather.textContent =
      center && condition
        ? [
            text().weather,
            condition,
            alerts.length
              ? text().severe
              : key === "sun" && !forecast?.weather.current?.night
                ? tripWeatherCopy[getLanguage()].outdoor
                : text()[advice],
          ].join(" · ")
        : "";
    weather.dataset.state = advice === "severe" ? "warning" : "";
    weather.hidden = !weather.textContent;
  }

  function clearDay(day) {
    if (
      selectedDay !== undefined &&
      (day === undefined || day === selectedDay)
    ) {
      showRoute(null, []);
      selectedDay = undefined;
    }
  }

  function replaceDay(day, result) {
    suggestion = undefined;
    clearDay(day);
    plan.visits[day] = result.visits;
    plan.schedules[day] = result;
    message = "";
  }

  function renderPlan() {
    output.replaceChildren();
    if (!plan) return;
    const t = text();
    const paragraph = (value) => element("p", value, "fine-print");
    output.append(
      element(
        "strong",
        name(plan.destination) +
          " · " +
          t[plan.mode] +
          " · " +
          t.party +
          " " +
          plan.party,
      ),
    );
    if (plan.companions)
      output.append(paragraph(t.companions + " · " + plan.companions));
    if (plan.roundTrip)
      output.append(paragraph(t.base + " · " + name(plan.center)));
    if (plan.remote) output.append(element("p", t.remote, "status"));
    const daily = allowance(plan.budgetAmount, plan.party, plan.days);
    if (daily !== null)
      output.append(
        paragraph(
          t.budgetAmount +
            " · " +
            plan.budgetAmount +
            " " +
            plan.currency +
            " · " +
            t.perDay +
            " " +
            daily +
            " " +
            plan.currency,
        ),
      );
    output.append(paragraph(t.hint), paragraph(t[style]));
    if (globalThis.LanguageModel) output.append(action(t.ai, () => run("ai")));
    if (plan.partial) output.append(element("p", t.partial, "status"));
    const missing = plan.must.filter((p) => !plan.visits.flat().includes(p));
    if (missing.length) {
      const warning = element(
        "p",
        t.missed + " " + missing.map(name).join(" · "),
        "status",
      );
      warning.dataset.state = "warning";
      output.append(warning);
    }
    plan.schedules.forEach(({ events, visits, kind, omitted }, day) => {
      const card = element("div", "", "route-form");
      card.dataset.planDay = day;
      const heading =
        getLanguage() === "zh"
          ? "第 " + (day + 1) + " 天"
          : t.day + " " + (day + 1);
      card.append(element("h3", heading + " · " + addDays(plan.date, day)));
      displayWeather(card, day);
      const regen = action(t.regen, () => run("day", day));
      regen.dataset.regenerate = "";
      regen.setAttribute("aria-label", t.regen + " · " + heading);
      card.append(regen);
      if (omitted.length)
        card.append(
          paragraph(t.omitted + " · " + omitted.map(name).join(", ")),
        );
      if (!visits.length) card.append(paragraph(t.empty));
      else card.append(paragraph(t[kind]));
      const edit = (next, manual = true) => {
        const updated = editedDay(plan, day, next, manual);
        if (updated) replaceDay(day, updated);
        else message = "conflict";
        render();
      };
      const min = (n) => n + " " + t.minutes;
      const clock = (n) =>
        [Math.floor(n / 60), n % 60]
          .map((k) => String(k).padStart(2, "0"))
          .join(":");
      for (const event of events) {
        const { place, kind, at, travel, minutes, hours } = event;
        const time = at === null ? "" : clock(at) + " · ";
        if (place)
          card.append(
            paragraph(
              t.travel + " · " + (travel === null ? t.unknown : min(travel)),
            ),
          );
        if (kind !== "visit") {
          card.append(
            paragraph(
              time +
                t[kind] +
                " · " +
                (kind === "return" ? name(place) : min(minutes)) +
                (kind === "meal" && plan.diet ? " · " + plan.diet : ""),
            ),
          );
          continue;
        }
        const index = visits.indexOf(place);
        const link = element(
          "a",
          [
            time + place.label,
            category(place.category),
            place.must ? t.required : "",
            place.provider,
          ]
            .filter(Boolean)
            .join(" · "),
        );
        link.dataset.visit = "";
        link.href = place.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const status = hours === "unknown" ? t.hoursUnknown : t[hours];
        card.append(
          link,
          paragraph(
            [
              t.visit + " " + min(minutes),
              status,
              place.details.hours,
              t.price + " · " + (place.details.price || t.unknown),
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        );
        const actions = element("div", "", "route-buttons");
        const move = (delta) => {
          const next = visits.slice();
          next.splice(index, 1);
          next.splice(index + delta, 0, place);
          edit(next);
        };
        const remove = action(t.remove, () =>
          edit(visits.filter((p) => p !== place)),
        );
        remove.dataset.remove = "";
        actions.append(
          action(t.up, () => move(-1), !index),
          action(t.down, () => move(1), index === visits.length - 1),
          remove,
        );
        for (const btn of actions.children)
          btn.setAttribute("aria-label", btn.textContent + " · " + place.label);
        card.append(actions);
      }
      if (visits.length > 1)
        card.append(action(t.optimize, () => edit(visits, false)));
      if (visits.length)
        card.append(
          action(t.calculate, () => {
            loadStops(
              [
                plan.center,
                ...visits,
                ...(plan.roundTrip ? [plan.center] : []),
              ],
              plan.mode,
            );
            selectedDay = day;
          }),
        );
      output.append(card);
    });
    if (active)
      for (const btn of output.querySelectorAll("button")) btn.disabled = true;
  }

  async function run(kind, day) {
    if (active) return;
    const task = new AbortController();
    suggestion = undefined;
    active = task;
    message = "loading";
    render();
    const timer = setTimeout(() => task.abort(), kind === "ai" ? 5000 : 45000);
    try {
      if (kind === "weather") {
        const snapshot = forecast,
          base = plan.schedules[day],
          category = outlook(day).category;
        const change = await weatherAlternative(
          plan,
          day,
          category,
          findPlaces,
          matrix,
          task.signal,
        );
        task.signal.throwIfAborted();
        const current =
          snapshot === forecast &&
          base === plan.schedules[day] &&
          category === outlook(day).category;
        suggestion = !current
          ? { day, note: "stale" }
          : change
            ? { day, category, base, forecast: snapshot, change }
            : { day, note: "none" };
        message = "";
      } else if (kind === "ai") {
        const explanation = await explanationStyle(
          globalThis.LanguageModel,
          task.signal,
          plan.schedules.length,
        );
        task.signal.throwIfAborted();
        style = explanation;
        message = "";
      } else if (kind === "day") {
        const next = await regenerateDay(plan, day, matrix, task.signal);
        task.signal.throwIfAborted();
        replaceDay(day, next);
      } else {
        const saved = favorites();
        const lodging = saved.find((p) => p.id === preferences.lodging);
        const required = saved.filter((p) => must.has(p.id));
        const remote = [lodging, ...required].some(
          (p) => p && separation(center, p) > 50000,
        );
        const draft = await lookupPlan(
          {
            ...preferences,
            remote,
            center: { ...center, label: name(center) },
            lodging,
            must: required,
            interests: [...interests],
          },
          findPlaces,
          task.signal,
          matrix,
        );
        task.signal.throwIfAborted();
        message = draft ? "" : "none";
        if (draft) {
          clearDay();
          plan = draft;
          style = "brief";
        }
      }
    } catch {
      if (active === task) {
        if (kind === "ai") style = "brief";
        if (kind === "weather") {
          suggestion = { day, note: "error" };
          message = "";
        } else message = kind === "ai" ? "noAI" : "failed";
      }
    } finally {
      clearTimeout(timer);
      if (active === task) {
        active = undefined;
        render();
      }
    }
  }

  function render() {
    const t = text();
    title.textContent = t.title;
    notice.dataset.state =
      {
        loading: "loading",
        failed: "error",
        noAI: "warning",
        conflict: "warning",
      }[message] ?? "";
    notice.textContent = t[message] || "";
    form.replaceChildren(
      element(
        "p",
        center ? t.destination + " · " + name(center) : t.choose,
        "status",
      ),
      weather,
    );
    refreshWeather();
    const bind = (key, input, event) => {
      const label = element("label", t[key]);
      label.htmlFor = input.id = "planner-" + key;
      input.value = preferences[key];
      input.disabled = !!active;
      input.addEventListener(event, () => {
        if (key === "date") dateEdited = true;
        preferences[key] = ["days", "party"].includes(key)
          ? Number(input.value)
          : input.value;
      });
      form.append(label, input);
      return input;
    };
    const field = (key, options) => {
      const select = element("select", "", "quiet-button");
      for (const option of options)
        select.append(
          typeof option === "object"
            ? new Option(option.label, option.id)
            : new Option(t[option] || option, option),
        );
      return bind(key, select, "change");
    };
    const entry = (key, type, attrs) =>
      bind(
        key,
        Object.assign(element("input"), {
          type,
          autocomplete: "off",
          ...attrs,
        }),
        "input",
      );
    field("days", [1, 2, 3, 4, 5, 6, 7]);
    entry("date", "date", {
      required: true,
      min: "1900-01-01",
      max: "9998-12-31",
    });
    entry("party", "number", { min: 1, max: 99, required: true });
    entry("companions", "text", { maxLength: 100 });
    field("budget", ["low", "standard", "flexible"]);
    entry("budgetAmount", "number", {
      min: "0.01",
      max: 999999999,
      step: "0.01",
    });
    entry("currency", "text", {
      maxLength: 3,
      pattern: "[A-Z]{3}",
      required: true,
    }).addEventListener("input", (e) => {
      preferences.currency = e.target.value = e.target.value.toUpperCase();
    });
    field("mode", ["pedestrian", "bicycle", "auto"]);
    field("pace", ["slow", "normal", "fast"]);
    entry("diet", "text", { maxLength: 150 });
    const saved = favorites().filter((p) => p.category !== "city");
    if (!saved.some((p) => p.id === preferences.lodging))
      preferences.lodging = "";
    field("lodging", [{ id: "", label: t.selected }, ...saved]).onchange = () =>
      render();
    const loop = element("input");
    loop.type = "checkbox";
    loop.id = "planner-round-trip";
    loop.disabled = !!active || !!preferences.lodging;
    loop.checked = preferences.roundTrip || !!preferences.lodging;
    loop.onchange = () => {
      preferences.roundTrip = loop.checked;
    };
    const hotel = element("label", "", "mini-switch");
    hotel.append(loop, t.hotel);
    form.append(hotel);
    const start = saved.find((p) => p.id === preferences.lodging) || center;
    const available = saved.filter(
      (p) => p.id !== start?.id && !samePlace(p, start),
    );
    for (const id of must)
      if (!available.some((p) => p.id === id)) must.delete(id);
    const required = element("div", "", "route-buttons");
    required.id = "planner-must";
    const choices = element("div", "", "route-buttons");
    const submit = element("button", plan ? t.rebuild : t.build, "action");
    submit.type = "submit";
    const update = () => {
      for (const [group, set, limit] of [
        [choices, interests, 3],
        [required, must, 21],
      ]) {
        for (const box of group.querySelectorAll("input"))
          box.disabled = !!active || (!box.checked && set.size >= limit);
      }
      submit.disabled = !!active || !center || (!interests.size && !must.size);
    };
    function checkbox(group, set, key, name) {
      const label = element("label", "", "mini-switch");
      const box = element("input");
      box.type = "checkbox";
      box.checked = set.has(key);
      box.value = key;
      box.onchange = () => {
        if (box.checked) set.add(key);
        else set.delete(key);
        update();
      };
      label.append(box, name);
      group.append(label);
    }
    for (const p of available) checkbox(required, must, p.id, p.label);
    if (!available.length)
      required.append(element("p", t.saveFirst, "fine-print"));
    for (const key of categories)
      checkbox(choices, interests, key, category(key));
    update();
    form.append(
      element("strong", t.must),
      required,
      element("strong", t.interests),
      choices,
      element("p", t.privacy, "fine-print"),
    );
    if (matrix) form.append(element("p", t.matrixPrivacy, "fine-print"));
    form.append(submit);
    renderPlan();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (center && (interests.size || must.size)) void run("plan");
  });
  root.style.overflowWrap = "anywhere";
  render();
  return {
    render,
    refreshWeather,
    setForecast(place, data, expires) {
      suggestion = undefined;
      forecast = data ? { place, weather: data, expires } : undefined;
      if (
        data?.daily.length &&
        !dateEdited &&
        !plan &&
        !active &&
        samePlace(place, center)
      ) {
        preferences.date = localDate(data.timeZone, Date.now());
        form.querySelector("#planner-date").value = preferences.date;
      }
      refreshWeather();
      renderPlan();
    },
    setAlerts(items) {
      alerts = items;
      refreshWeather();
      suggestion = undefined;
      renderPlan();
    },
    snapshot: () => (!active && plan ? snapshotPlan(plan) : null),
    applyRoute(points, mode, legs, line) {
      if (!plan || active || selectedDay === undefined) return;
      const result = withRoute(plan, selectedDay, points, mode, legs);
      if (result === undefined) return;
      suggestion = undefined;
      if (result) plan.schedules[selectedDay] = { ...result, line };
      message = result ? "" : "conflict";
      render();
    },
    select(place) {
      active?.abort();
      active = undefined;
      forecast = suggestion = undefined;
      center = place;
      message = "";
      render();
    },
  };
}
