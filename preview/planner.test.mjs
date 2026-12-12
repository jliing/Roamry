import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyInterests, lookupPlan } from "./planner.mjs";

test("local AI accepts only a small set of existing categories and releases the session", async () => {
  let result = ["outdoors", "cafes"];
  let closed = 0;
  const model = {
    availability: async () => "available",
    create: async () => ({
      prompt: async () => JSON.stringify(result),
      destroy: () => closed++,
    }),
  };
  const suggest = () =>
    classifyInterests(
      "a stroll then a coffee",
      model,
      new AbortController().signal,
    );
  assert.deepEqual(await suggest(), result);
  for (const invalid of [
    { category: "cafes", distance: 12 },
    ["cafes", "cafes"],
    ["unknown"],
    ["cafes", "shopping", "restaurants", "outdoors"],
    [],
  ]) {
    result = invalid;
    await assert.rejects(suggest(), /Invalid interests/);
  }
  assert.equal(closed, 6);
});

test("AI matching never starts a model download", async () => {
  let created = false;
  const model = {
    availability: async () => "downloadable",
    create: () => {
      created = true;
    },
  };
  await assert.rejects(
    classifyInterests("art", model, new AbortController().signal),
    /unavailable/,
  );
  assert.equal(created, false);
});

const form = {
  center: { latitude: 3, longitude: 101 },
  interests: ["cafes", "outdoors"],
  days: 2,
  budget: "standard",
  mode: "bicycle",
};
test("returns verified stop records for available categories, including sparse days", async () => {
  const signal = new AbortController().signal;
  const source = "https://www.openstreetmap.org/node/1";
  const stop = {
    label: "test",
    id: "osm:node:1",
    source,
    latitude: 3.001,
    longitude: 101.002,
  };
  const plan = await lookupPlan(
    form,
    async (center, category) => {
      if (category === "cafes") throw new Error("unavailable");
      assert.deepEqual(center, form.center);
      return [stop];
    },
    signal,
  );
  assert.equal(plan.partial, true);
  assert.equal(plan.mode, "bicycle");
  assert.deepEqual(plan.visits, [[{ ...stop, category: "outdoors" }], []]);
});

test("empty results are distinct from provider failures and interrupted requests", async () => {
  const controller = new AbortController();
  const lookup = (finder) => lookupPlan(form, finder, controller.signal);
  assert.equal(await lookup(async () => []), null);
  await assert.rejects(
    lookup(async () => {
      throw new Error("failure");
    }),
    /unavailable/,
  );
  let requests = 0;
  await assert.rejects(
    lookup(async () => {
      requests++;
      controller.abort();
      return [];
    }),
    { name: "AbortError" },
  );
  assert.equal(requests, 1);
});
