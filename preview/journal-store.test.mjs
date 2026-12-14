import assert from "node:assert/strict";
import test from "node:test";
import {
  additions,
  legacyEntries,
  parseBackup,
  openJournal,
} from "./journal-store.mjs";

const prefix = "roamry-preview.journal.v1:";
const day = "2026-01-23";
const old = {
  title: "旅程",
  note: "Selamat datang\n✈️",
  createdAt: Date.parse(day + "T12:00:00Z"),
  location: { latitude: 1, longitude: 2, label: "Place" },
};
const entry = {
  ...old,
  id: crypto.randomUUID(),
  date: day,
  city: "",
  country: "",
  stamp: "nature",
  photos: [],
  plan: {
    destination: "Destination",
    mode: "pedestrian",
    days: [
      {
        date: day,
        stops: [
          {
            ...old.location,
            label: "Start",
            minutes: null,
            stay: null,
            anchor: true,
          },
          {
            ...old.location,
            minutes: null,
            stay: 60,
            start: null,
            anchor: false,
            source: "OpenStreetMap",
          },
        ],
        breaks: [{ after: 0, kind: "meal", start: null, minutes: 45 }],
        geometry: {
          type: "MultiLineString",
          coordinates: [
            [
              [2, 1],
              [3, 1],
            ],
          ],
        },
      },
    ],
  },
};
const backup = (...entries) => JSON.stringify({ version: 2, entries });

test("blocked IndexedDB keeps legacy records readable and exportable without writes", async () => {
  const storage = {
    length: 1,
    key: () => prefix + "a",
    getItem: () => JSON.stringify(old),
  };
  const db = await openJournal(storage);
  assert.equal(db.readOnly, true);
  const rows = await db.list();
  assert.equal(rows[0].note, old.note);
  assert.deepEqual(parseBackup(await db.backup()), rows);
  for (const mutation of ["add", "remove", "clear", "restore"])
    await assert.rejects(db[mutation](), /read-only/);
});

test("legacy keys stay readable across reloads without any writes or shadow copies", () => {
  const records = new Map([
    [prefix + "a", JSON.stringify(old)],
    [prefix + "b", JSON.stringify({ ...old, location: null })],
    [prefix + "bad", "{"],
    ["unrelated", JSON.stringify(old)],
  ]);
  const storage = {
    get length() {
      return records.size;
    },
    key(i) {
      return [...records.keys()][i];
    },
    getItem(key) {
      return records.get(key);
    },
  };
  const original = new Map(records);
  const rows = legacyEntries(storage);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, "legacy:a");
  for (const key of Object.keys(old)) assert.deepEqual(rows[0][key], old[key]);
  assert.equal(rows[1].location, null);
  assert.deepEqual(legacyEntries(storage), rows);
  assert.deepEqual(parseBackup(backup(...rows)), rows);
  assert.deepEqual(records, original);
  records.delete(prefix + "a");
  assert.deepEqual(legacyEntries(storage), rows.slice(1));
});

test("identical backups are idempotent and a conflict rejects the entire merge", () => {
  const another = { ...entry, id: crypto.randomUUID() };
  const saved = [entry];
  const original = structuredClone(saved);
  assert.deepEqual(additions(saved, parseBackup(backup(entry))), []);
  assert.deepEqual(additions(saved, parseBackup(backup(entry, another))), [
    another,
  ]);
  assert.throws(
    () =>
      additions(
        saved,
        parseBackup(backup(another, { ...entry, note: "changed" })),
      ),
    { name: "JournalConflictError" },
  );
  assert.deepEqual(saved, original);
  assert.throws(() => parseBackup(backup(entry, entry)));
  assert.throws(() => parseBackup('{"version":3,"entries":[]}'));
});

test("reject remote images, SVG, invalid local data and extra properties before restore", () => {
  for (const invalid of [
    { photos: ["https://example.test/private.jpg"] },
    { photos: ["data:image/svg+xml;base64,PHN2Zy8+"] },
    { photos: ["data:image/jpeg;base64,PHN2Zy8+"] },
    { date: "2026-02-30" },
    { location: { ...old.location, longitude: -181 } },
    { note: "x".repeat(1201) },
    { stamp: "<img>" },
    { owner: "untrusted" },
  ])
    assert.throws(
      () =>
        parseBackup(
          backup(entry, { ...entry, id: crypto.randomUUID(), ...invalid }),
        ),
      { name: "JournalDataError" },
    );
});

test("check route coordinates, stop metadata and pause references", () => {
  const valid = structuredClone(entry);
  const d = valid.plan.days[0];
  d.geometry = {
    type: "LineString",
    coordinates: [
      [2, 1],
      [3, 1],
    ],
  };
  assert.deepEqual(parseBackup(backup(valid)), [valid]);
  for (const change of [
    (d) => (d.geometry.coordinates[0][1] = 99),
    (d) => (d.geometry.coordinates = Array(50001).fill([2, 1])),
    (d) => (d.breaks[0].after = 2),
    (d) => (d.stops = []),
    (d) => (d.stops[0].anchor = false),
    (d) => (d.stops[1].anchor = true),
    (d) => (d.stops[0].minutes = -1),
    (d) => (d.stops[0].anchor = "true"),
    (d) => (d.stops[0].start = 1440),
  ]) {
    const bad = structuredClone(valid);
    change(bad.plan.days[0]);
    assert.throws(() => parseBackup(backup(bad)), { name: "JournalDataError" });
  }
});
