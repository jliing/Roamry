// Device-only storage. Never copy a legacy record into a second store on read.
// The v1 keys remain usable on rollback and deleting one cannot reveal a shadow copy.
const prefix = "roamry-preview.journal.v1:";
const legacy = "legacy:";
const maxEntries = 500;
export const JOURNAL_BACKUP_BYTES = 32 * 1024 * 1024;

function check(ok, name = "JournalDataError") {
  if (ok) return;
  const error = new Error("Journal operation rejected");
  error.name = name;
  throw error;
}

function fields(value, names) {
  check(value && typeof value === "object" && !Array.isArray(value));
  check(Object.keys(value).every((key) => names.includes(key)));
}

function text(value, max, required = false) {
  return (
    typeof value === "string" &&
    value.length <= max &&
    (!required || value.trim())
  );
}

function validDay(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return false;
  const time = Date.parse(date);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date
  );
}

function point(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function location(value) {
  return point(value?.latitude, value?.longitude) && text(value.label, 550);
}

function duration(value) {
  return (
    value === null || (Number.isFinite(value) && value >= 0 && value <= 10080)
  );
}

function start(value) {
  return (
    value === null || (Number.isInteger(value) && value >= 0 && value < 1440)
  );
}

function validateGeometry(geometry) {
  fields(geometry, ["type", "coordinates"]);
  const { type, coordinates } = geometry;
  check(type === "LineString" || type === "MultiLineString");
  const lines = type === "LineString" ? [coordinates] : coordinates;
  check(Array.isArray(lines) && lines.length);
  let total = 0;
  for (const line of lines) {
    check(Array.isArray(line) && line.length >= 2);
    total += line.length;
    check(total <= 50000);
    for (const pair of line)
      check(
        Array.isArray(pair) && pair.length === 2 && point(pair[1], pair[0]),
      );
  }
}

function validatePlan(plan) {
  fields(plan, ["mode", "destination", "days"]);
  check(["auto", "bicycle", "pedestrian", "transit"].includes(plan.mode));
  check(text(plan.destination, 550, true));
  check(
    Array.isArray(plan.days) && plan.days.length > 0 && plan.days.length <= 31,
  );
  let previous = "";
  for (const day of plan.days) {
    fields(day, ["date", "stops", "geometry", "breaks"]);
    check(validDay(day.date) && day.date > previous);
    previous = day.date;
    check(
      Array.isArray(day.stops) &&
        day.stops[0]?.anchor === true &&
        day.stops.length <= 32,
    );
    for (const stop of day.stops) {
      fields(stop, [
        "latitude",
        "longitude",
        "label",
        "anchor",
        "minutes",
        "stay",
        "start",
        "source",
      ]);
      check(
        location(stop) && stop.label.trim() && typeof stop.anchor === "boolean",
      );
      check(duration(stop.minutes) && duration(stop.stay));
      if (stop.start !== undefined) check(start(stop.start));
      if (stop.source !== undefined) check(text(stop.source, 100));
    }
    if (day.geometry != null) validateGeometry(day.geometry);
    if (day.breaks !== undefined) {
      check(Array.isArray(day.breaks) && day.breaks.length <= 32);
      for (const pause of day.breaks) {
        fields(pause, ["kind", "after", "minutes", "start"]);
        check(["meal", "rest"].includes(pause.kind) && start(pause.start));
        check(
          Number.isInteger(pause.after) &&
            pause.after >= 0 &&
            pause.after < day.stops.length,
        );
        check(duration(pause.minutes) && pause.minutes > 0);
      }
    }
  }
  check(plan.days.some((day) => day.stops.some((stop) => !stop.anchor)));
}

// Reject remote images, SVG, excessive pixel dimensions and non-JPEG payloads
// before a backup can supply an img src. Browser canvas writes baseline JPEG.
function validatePhoto(photo) {
  const header = "data:image/jpeg;base64,";
  check(text(photo, 1400000) && photo.startsWith(header));
  const encoded = photo.slice(header.length);
  check(/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded));
  const raw = atob(encoded);
  check(
    raw.length <= 1024 * 1024 &&
      raw.startsWith("\xff\xd8\xff") &&
      raw.endsWith("\xff\xd9"),
  );
  const word = (index) =>
    raw.charCodeAt(index) * 256 + raw.charCodeAt(index + 1);
  let dimensions = false;
  for (let i = 2; i < raw.length - 4;) {
    check(raw.charCodeAt(i) === 255);
    const marker = raw.charCodeAt(i + 1);
    const size = word(i + 2);
    check(size >= 2 && i + 2 + size <= raw.length - 2);
    if ([192, 193, 194].includes(marker)) {
      const height = word(i + 5),
        width = word(i + 7);
      check(
        !dimensions &&
          size >= 8 &&
          height &&
          width &&
          height <= 4096 &&
          width <= 4096,
      );
      dimensions = true;
    }
    if (marker === 218 && dimensions) return;
    i += 2 + size;
  }
  check(false);
}

function validate(entry) {
  fields(entry, [
    "id",
    "title",
    "note",
    "createdAt",
    "location",
    "date",
    "city",
    "country",
    "stamp",
    "photos",
    "plan",
  ]);
  check(
    text(entry.id, 1024, true) &&
      (entry.id.startsWith(legacy) ||
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          entry.id,
        )),
  );
  check(text(entry.title, 100, true) && text(entry.note, 1200));
  check(
    Number.isSafeInteger(entry.createdAt) &&
      entry.createdAt >= 0 &&
      entry.createdAt <= 8.64e15,
  );
  check(
    validDay(entry.date) && text(entry.city, 100) && text(entry.country, 100),
  );
  if (entry.location !== null) {
    fields(entry.location, ["latitude", "longitude", "label"]);
    check(location(entry.location));
  }
  check(["", "visit", "food", "nature", "culture"].includes(entry.stamp));
  check(Array.isArray(entry.photos) && entry.photos.length <= 4);
  entry.photos.forEach(validatePhoto);
  if (entry.plan !== null) validatePlan(entry.plan);
  return entry;
}

function legacyKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys;
}

export function legacyEntries(storage) {
  const entries = [];
  for (const key of legacyKeys(storage)) {
    const raw = storage.getItem(key);
    try {
      const { title, note, createdAt, location: p } = JSON.parse(raw);
      const time = new Date(createdAt);
      const date = new Date(createdAt - time.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
      const place = point(p?.latitude, p?.longitude)
        ? {
            latitude: p.latitude,
            longitude: p.longitude,
            label:
              typeof p.label === "string" ? p.label.trim().slice(0, 160) : "",
          }
        : null;
      entries.push(
        validate({
          id: legacy + key.slice(prefix.length),
          title,
          note,
          createdAt,
          date,
          location: place,
          stamp: "",
          city: "",
          country: "",
          photos: [],
          plan: null,
        }),
      );
    } catch {
      // Match v1's handling of malformed rows. Leave the source untouched.
    }
  }
  return entries;
}

function withinLimit(serialized) {
  check(
    serialized.length <= JOURNAL_BACKUP_BYTES &&
      new Blob([serialized]).size <= JOURNAL_BACKUP_BYTES,
    "JournalLimitError",
  );
}

function serialize(entries) {
  check(entries.length <= maxEntries, "JournalLimitError");
  const json = JSON.stringify({ version: 2, entries });
  withinLimit(json);
  return json;
}

export function parseBackup(json) {
  check(typeof json === "string");
  withinLimit(json);
  const data = JSON.parse(json);
  fields(data, ["version", "entries"]);
  check(
    data.version === 2 &&
      Array.isArray(data.entries) &&
      data.entries.length <= maxEntries,
  );
  const ids = new Set();
  for (const entry of data.entries) {
    validate(entry);
    check(!ids.has(entry.id));
    ids.add(entry.id);
  }
  return data.entries;
}

export function additions(existing, incoming) {
  const byId = new Map(existing.map((entry) => [entry.id, entry]));
  const fresh = incoming.filter((entry) => {
    const saved = byId.get(entry.id);
    if (!saved) return true;
    check(
      JSON.stringify(saved) === JSON.stringify(entry),
      "JournalConflictError",
    );
    return false;
  });
  if (fresh.length) serialize([...existing, ...fresh]);
  return fresh;
}

export async function openJournal(storage = globalThis.localStorage) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open("roamry-preview.journal", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("entries", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  }).catch(() => null);
  if (!db) {
    // A browser can permit localStorage but block IndexedDB. Make the
    // incomplete view explicit. Never create a second writable offline fork.
    function unavailable() {
      return Promise.reject(new Error("Journal read-only"));
    }
    return {
      readOnly: true,
      list: async () =>
        legacyEntries(storage).sort((a, b) => b.createdAt - a.createdAt),
      backup: async () => serialize(legacyEntries(storage)),
      add: unavailable,
      restore: unavailable,
      remove: unavailable,
      clear: unavailable,
    };
  }
  db.onversionchange = () => db.close();

  // A single transaction covers conflict checks and every write. Never report
  // success from the individual requests: quota errors can abort on commit.
  function run(mode, action, read = true) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("entries", mode);
      const store = tx.objectStore("entries");
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(tx.error ?? new Error("Journal transaction aborted"));
      if (!read) {
        action(null, store);
        return;
      }
      const request = store.getAll();
      request.onsuccess = () => {
        try {
          const rows = [
            ...legacyEntries(storage),
            ...request.result.map(validate),
          ];
          result = action(rows, store);
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
    });
  }

  function merge(incoming) {
    return run("readwrite", (rows, store) => {
      const fresh = additions(rows, incoming);
      for (const entry of fresh) store.add(entry);
      return fresh.length;
    });
  }

  return {
    readOnly: false,
    list: () =>
      run("readonly", (rows) =>
        rows.sort(
          (a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id),
        ),
      ),
    async add(entry) {
      const snapshot = validate(structuredClone(entry));
      check(!snapshot.id.startsWith(legacy));
      await merge([snapshot]);
    },
    async remove(id) {
      check(typeof id === "string");
      await run(
        "readwrite",
        (_, store) => {
          store.delete(id);
        },
        false,
      );
      if (id.startsWith(legacy))
        storage.removeItem(prefix + id.slice(legacy.length));
    },
    async clear() {
      const keys = legacyKeys(storage);
      await run(
        "readwrite",
        (_, store) => {
          store.clear();
        },
        false,
      );
      for (const key of keys) storage.removeItem(key);
    },
    backup: () => run("readonly", serialize),
    async restore(json) {
      return merge(parseBackup(json));
    },
  };
}
