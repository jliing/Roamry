import { copy } from "./copy.mjs";
import { plannerCopy } from "./planner-copy.mjs";
import { makeDays, optimize } from "./planner-order.mjs";

const categories = [
  "attractions",
  "restaurants",
  "cafes",
  "bars",
  "shopping",
  "nightMarkets",
  "outdoors",
];

// The optional device model may only suggest interest categories. No locations,
// travel times, POIs, prices or routes are ever taken from model output.
export async function classifyInterests(input, model, signal) {
  if (
    !input.trim() ||
    input.length > 200 ||
    (await model?.availability()) !== "available"
  ) {
    throw new Error("Local model unavailable");
  }
  signal.throwIfAborted();
  const session = await model.create({ signal });
  try {
    const result = await session.prompt(
      "Return a JSON array of 1 to 3 interests from this list only: " +
        categories.join(", ") +
        ". Traveller interests: " +
        JSON.stringify(input),
      {
        signal,
        responseConstraint: {
          type: "array",
          items: { type: "string", enum: categories },
          minItems: 1,
          maxItems: 3,
        },
      },
    );
    const choices = JSON.parse(result);
    if (
      !Array.isArray(choices) ||
      !choices.length ||
      choices.length > 3 ||
      !choices.every((key) => categories.includes(key)) ||
      new Set(choices).size !== choices.length
    ) {
      throw new Error("Invalid interests");
    }
    return choices;
  } finally {
    session.destroy();
  }
}

export async function lookupPlan(
  { center, interests, days, mode, budget, roundTrip = false },
  findPlaces,
  signal,
) {
  const pools = [];
  let failures = 0;
  for (const key of interests) {
    signal.throwIfAborted();
    try {
      const hits = await findPlaces(center, key, signal);
      pools.push(
        hits.map((place) => ({
          ...place,
          category: key,
          label: place.label || place.name,
        })),
      );
    } catch {
      signal.throwIfAborted();
      failures++;
    }
  }
  signal.throwIfAborted();
  if (!pools.length) throw new Error("Nearby places unavailable");
  const visits = makeDays(center, pools, days, mode, budget);
  if (!visits.some((day) => day.length)) {
    if (failures) throw new Error("Some categories unavailable");
    return null;
  }
  return {
    center,
    mode,
    roundTrip,
    visits: roundTrip
      ? visits.map((day) => optimize(center, day, true))
      : visits,
    partial: failures > 0,
  };
}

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
    prompt = "";
  const preferences = {
    roundTrip: false,
    days: 1,
    mode: "pedestrian",
    budget: "standard",
  };
  const interests = new Set(["attractions", "cafes"]);
  const text = () => plannerCopy[getLanguage()];
  const category = (key) =>
    copy[getLanguage()]["discovery" + key[0].toUpperCase() + key.slice(1)] ||
    key;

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
        ? [text().weather, condition, text()[advice]].join(" · ")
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

  function renderPlan() {
    output.replaceChildren();
    if (!plan) return;
    const t = text();
    output.append(
      element("strong", name(plan.center) + " · " + t[plan.mode]),
      element("p", t.hint, "fine-print"),
      ...(plan.roundTrip
        ? [element("p", t.hotel + " · " + name(plan.center), "status")]
        : []),
    );
    if (plan.partial) output.append(element("p", t.partial, "status"));
    plan.visits.forEach((stops, day) => {
      output.append(
        element(
          "h3",
          getLanguage() === "zh"
            ? "第 " + (day + 1) + " 天"
            : t.day + " " + (day + 1),
        ),
      );
      if (!stops.length) {
        output.append(element("p", t.empty, "status"));
        return;
      }
      const edit = (change) => {
        clearDay(day);
        change();
        renderPlan();
      };
      stops.forEach((place, index) => {
        const label =
          index + 1 + ". " + place.label + " · " + category(place.category);
        const link = element(place.source ? "a" : "span", label);
        if (place.source) {
          link.href = place.source;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        const actions = element("div", "", "route-buttons");
        const move = (delta) =>
          edit(() => {
            stops.splice(index, 1);
            stops.splice(index + delta, 0, place);
          });
        actions.append(
          action(t.up, () => move(-1), !index),
          action(t.down, () => move(1), index === stops.length - 1),
          action(t.remove, () => edit(() => stops.splice(index, 1))),
        );
        for (const btn of actions.children)
          btn.setAttribute("aria-label", btn.textContent + " · " + place.label);
        output.append(link, actions);
      });
      if (stops.length > 1)
        output.append(
          action(t.optimize, () =>
            edit(() => {
              plan.visits[day] = optimize(plan.center, stops, plan.roundTrip);
            }),
          ),
        );
      output.append(
        action(t.calculate, () => {
          loadStops(
            [plan.center, ...stops, ...(plan.roundTrip ? [plan.center] : [])],
            plan.mode,
          );
          selectedDay = day;
        }),
      );
    });
  }

  async function run(kind) {
    if (active) return;
    const task = new AbortController();
    active = task;
    message = "loading";
    render();
    const timer = setTimeout(() => task.abort(), 20000);
    try {
      if (kind === "ai") {
        const keys = await classifyInterests(
          prompt,
          globalThis.LanguageModel,
          task.signal,
        );
        task.signal.throwIfAborted();
        interests.clear();
        keys.forEach((key) => interests.add(key));
        message = "review";
      } else {
        const draft = await lookupPlan(
          {
            center: { ...center, label: name(center) },
            interests: [...interests],
            ...preferences,
          },
          findPlaces,
          task.signal,
        );
        task.signal.throwIfAborted();
        message = draft ? "" : "none";
        if (draft) {
          clearDay();
          plan = draft;
        }
      }
    } catch {
      if (active === task) message = kind === "ai" ? "noAI" : "failed";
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
        review: "success",
      }[message] ?? "";
    notice.textContent = t[message] || "";
    form.replaceChildren(
      element("p", center ? name(center) : t.choose, "status"),
      weather,
    );
    refreshWeather();
    const field = (key, options) => {
      const label = element("label", t[key]);
      label.htmlFor = "planner-" + key;
      const select = element("select", "", "quiet-button");
      select.id = label.htmlFor;
      select.style.minWidth = "0";
      for (const option of options)
        select.append(new Option(t[option] || option, option));
      select.value = preferences[key];
      select.disabled = Boolean(active);
      select.addEventListener("change", () => {
        preferences[key] = key === "days" ? Number(select.value) : select.value;
      });
      form.append(label, select);
    };
    field("days", [1, 2, 3, 4, 5, 6, 7]);
    field("budget", ["low", "standard", "flexible"]);
    field("mode", ["pedestrian", "bicycle", "auto"]);
    const hotel = element("label", "", "mini-switch");
    const loop = element("input");
    loop.id = "planner-round-trip";
    loop.type = "checkbox";
    loop.disabled = Boolean(active);
    loop.checked = preferences.roundTrip;
    loop.onchange = () => {
      preferences.roundTrip = loop.checked;
    };
    hotel.append(loop, t.hotel);
    form.append(hotel);
    if (globalThis.LanguageModel) {
      const input = element("input");
      input.value = prompt;
      input.maxLength = 200;
      input.disabled = Boolean(active);
      input.id = "planner-prompt";
      input.autocomplete = "off";
      const label = element("label", t.ai);
      label.htmlFor = input.id;
      const suggest = action(
        t.suggest,
        () => run("ai"),
        Boolean(active) || !prompt.trim(),
      );
      input.addEventListener("input", () => {
        prompt = input.value;
        suggest.disabled = !prompt.trim();
      });
      form.append(label, input, suggest);
    }
    const submit = element("button", t.build, "action");
    submit.type = "submit";
    form.append(element("strong", t.interests));
    const choices = element("div", "", "route-buttons");
    const update = () => {
      for (const box of choices.querySelectorAll("input")) {
        box.disabled = Boolean(active) || (!box.checked && interests.size >= 3);
      }
      submit.disabled = Boolean(active) || !center || !interests.size;
    };
    for (const key of categories) {
      const label = element("label", "", "mini-switch");
      const box = element("input");
      box.type = "checkbox";
      box.checked = interests.has(key);
      box.addEventListener("change", () => {
        if (box.checked) interests.add(key);
        else interests.delete(key);
        update();
      });
      label.append(box, category(key));
      choices.append(label);
    }
    update();
    form.append(choices, element("p", t.privacy, "fine-print"), submit);
    renderPlan();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (center && interests.size) void run("plan");
  });
  root.style.overflowWrap = "anywhere";
  render();
  return {
    render,
    refreshWeather,
    select(place) {
      active?.abort();
      active = undefined;
      center = place;
      message = "";
      render();
    },
  };
}
