import { openJournal, JOURNAL_BACKUP_BYTES } from "./journal-store.mjs";
import { totals, shareText, credit, mapLayout } from "./journal-plan.mjs";
import { bookCopy } from "./journal-copy.mjs";
import { tripDate } from "./planner-engine.mjs";

const get = (id) => document.getElementById(id);
function element(tag, text = "", className = "") {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
}
function button(text, action, cls) {
  const control = element("button", text, cls);
  control.type = "button";
  control.onclick = action;
  return control;
}

// Decode locally and re-encode pixels only. Don't retain filenames, EXIF/GPS,
// originals or remote URLs. Process images serially to bound peak memory.
async function compress(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12000000
  )
    throw Error();
  const photo = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1440 / Math.max(photo.width, photo.height));
    const canvas = element("canvas");
    canvas.width = Math.max(1, Math.round(photo.width * scale));
    canvas.height = Math.max(1, Math.round(photo.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.62, 0.45]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.startsWith("data:image/jpeg;base64,") && data.length < 1398100)
        return data;
    }
    throw Error();
  } finally {
    photo.close();
  }
}

function dayMap(day, t) {
  const { points, paths } = mapLayout(day);
  const caption = paths.length ? t.route : t.points;
  function svg(tag, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs))
      node.setAttribute(key, value);
    return node;
  }
  const figure = element("figure", "", "journal-map");
  const map = svg("svg", {
    viewBox: "0 0 360 164",
    role: "img",
    "aria-label": caption,
  });
  for (const path of paths)
    map.append(
      svg("polyline", {
        points: path.join(" "),
        fill: "none",
        stroke: "var(--route)",
        "stroke-width": 3,
      }),
    );
  // Paint the first stop last so a return to the same point keeps its number.
  for (let i = points.length - 1; i >= 0; i--) {
    const [x, y] = points[i];
    const pin = svg("circle", { cx: x, cy: y, r: 10, fill: "var(--action)" });
    const number = svg("text", {
      x,
      y: y + 4,
      fill: "var(--on-action)",
      "font-size": 12,
      "text-anchor": "middle",
    });
    number.textContent = i + 1;
    map.append(pin, number);
  }
  figure.append(map, element("figcaption", caption));
  return figure;
}

function itinerary(plan, t) {
  const section = element("section", "", "journal-itinerary");
  section.append(element("h3", plan.destination + " · " + t[plan.mode]));
  const clock = (n) =>
    n == null
      ? ""
      : String(Math.floor(n / 60)).padStart(2, "0") +
        ":" +
        String(n % 60).padStart(2, "0") +
        " · ";
  const duration = (n) => (n == null ? t.unknown : n + " " + t.min);
  for (const day of plan.days) {
    section.append(element("h4", day.date));
    if (day.stops.length < 2) {
      section.append(element("p", "—"));
      continue;
    }
    section.append(dayMap(day, t));
    const stops = element("ol");
    day.stops.forEach((stop, i) => {
      const item = element("li", clock(stop.start) + stop.label);
      if (i)
        item.append(
          element(
            "small",
            t.travel +
              " · " +
              duration(stop.minutes) +
              (stop.stay ? " · " + t.stay + " · " + duration(stop.stay) : ""),
          ),
        );
      for (const pause of day.breaks ?? []) {
        if (pause.after === i)
          item.append(
            element(
              "small",
              clock(pause.start) +
                t[pause.kind] +
                " · " +
                duration(pause.minutes),
            ),
          );
      }
      stops.append(item);
    });
    section.append(stops);
  }
  section.append(element("small", credit));
  return section;
}

function image(entry, index) {
  const img = element("img");
  img.loading = "lazy";
  img.src = entry.photos[index];
  img.alt = entry.title + " · " + (index + 1);
  return img;
}
function record(entry, t, print = false) {
  const item = element(print ? "article" : "li", "", "journal-entry");
  if (entry.stamp)
    item.append(
      element(
        "span",
        entry.stamp === "visit" ? t.visitStamp : t[entry.stamp],
        "journal-seal",
      ),
    );
  item.append(element("h3", entry.title));
  const time = element(
    "time",
    [entry.date, entry.city, entry.country].filter(Boolean).join(" · "),
  );
  time.dateTime = entry.date;
  item.append(time);
  if (entry.note) item.append(element("p", entry.note, "journal-note"));
  if (entry.location)
    item.append(
      element(
        "p",
        entry.location.label ||
          [entry.location.latitude, entry.location.longitude].join(", "),
      ),
    );
  if (entry.photos.length) {
    const gallery = element("div", "", "journal-photos");
    entry.photos.forEach((_, index) => {
      const img = image(entry, index);
      if (print) img.loading = "eager";
      gallery.append(img);
    });
    item.append(gallery);
  }
  if (entry.plan) {
    if (print) item.append(itinerary(entry.plan, t));
    else {
      const details = element("details");
      details.append(
        element("summary", t.itinerary + " · " + entry.plan.destination),
        itinerary(entry.plan, t),
      );
      item.append(details);
    }
  }
  return item;
}

const paper = () => get("journal-paper");
function finishPrint() {
  delete document.body.dataset.journalPrint;
  paper().replaceChildren();
}
async function printDocument(entries, plan, t) {
  paper().replaceChildren(
    element("h1", "Roamry · " + (plan ? t.itinerary : t.private)),
    ...(plan ? [itinerary(plan, t)] : entries.map((e) => record(e, t, true))),
  );
  try {
    await Promise.all(
      Array.from(paper().querySelectorAll("img"), (img) => img.decode()),
    );
    document.body.dataset.journalPrint = "true";
    window.print();
  } catch (err) {
    finishPrint();
    throw err;
  }
}

export function mountJournal({
  form,
  titleInput,
  noteInput,
  list,
  status,
  getLanguage,
  getLocation,
  getPlan,
  onVisit,
  messages,
}) {
  const db = openJournal();
  const labels = () => ({ ...messages(), ...bookCopy[getLanguage()] });
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("roamry-journal-refresh")
      : null;
  const dialog = get("journal-dialog");
  const viewer = get("journal-viewer");
  get("photo-close").onclick = () => viewer.close();
  viewer.onclose = () => get("journal-photo").replaceChildren();
  const photos = get("journal-photos");
  const restore = get("journal-restore");
  const date = get("journal-date");
  date.defaultValue = tripDate();
  let revision = 0,
    busy = false,
    feedback = "",
    entries = [];
  const success = ["saved", "deleted", "restored"];
  function notify(key) {
    feedback = key;
    status.dataset.state = success.includes(key)
      ? "success"
      : key && key !== "busy"
        ? "error"
        : "";
    status.textContent = labels()[key] || "";
  }

  function share(plan) {
    get("share-status").textContent = "";
    get("share-preview").textContent = shareText(plan, labels());
    dialog.showModal();
  }
  get("share-copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(get("share-preview").textContent);
      get("share-status").textContent = labels().copied;
    } catch {
      get("share-status").textContent = labels().copyError;
    }
  };
  get("share-close").onclick = () => dialog.close();
  dialog.onclose = () => get("share-preview").replaceChildren();

  async function mutate(work, ok, error = "failed") {
    if (busy) return;
    busy = true;
    const inputs = Array.from(form.elements).filter((input) => !input.disabled);
    inputs.forEach((input) => (input.disabled = true));
    try {
      notify("busy");
      await work(await db);
      notify(ok);
      channel?.postMessage("refresh");
    } catch (err) {
      notify(
        err.name === "JournalLimitError" || err.name === "QuotaExceededError"
          ? "tooLarge"
          : error,
      );
    } finally {
      busy = false;
      inputs.forEach((input) => (input.disabled = false));
      await render();
    }
  }

  function print(plan) {
    printDocument(entries, plan, labels()).catch(() => notify("pdfError"));
  }
  window.addEventListener("afterprint", finishPrint);
  get("journal-print").onclick = () => print(null);
  function card(entry, t, readOnly) {
    const item = record(entry, t);
    const actions = element("div", "", "journal-actions");
    if (entry.location)
      actions.append(button(t.visit, () => onVisit(entry.location)));
    if (entry.plan)
      actions.append(
        button(t.printPlan, () => print(entry.plan), "journal-print-plan"),
        button(t.share, () => share(entry.plan), "journal-share"),
      );
    const remove = button(t.remove, () => {
      if (window.confirm(t.confirmRemove))
        void mutate((store) => store.remove(entry.id), "deleted");
    });
    remove.disabled = readOnly;
    remove.setAttribute("aria-label", t.remove + " · " + entry.title);
    actions.append(remove);
    item.append(actions);
    return item;
  }

  async function render() {
    const current = ++revision;
    const t = labels();
    for (const node of document.querySelectorAll("[data-book]"))
      node.textContent = t[node.dataset.book];
    notify(feedback);
    try {
      const store = await db;
      const result = await store.list();
      if (current !== revision) return;
      entries = result.sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
      );
      if (store.readOnly) notify("readOnly");
      get("journal-stats").textContent = Object.entries(totals(entries))
        .map(([key, n]) => t[key] + " " + n)
        .join(" · ");
      list.replaceChildren(
        ...(entries.length
          ? entries.map((e) => card(e, t, !!store.readOnly))
          : [element("li", t.empty, "journal-empty")]),
      );
      const album = get("journal-album");
      album.replaceChildren();
      for (const entry of entries)
        entry.photos.forEach((_, i) => {
          const frame = element("figure");
          const view = button("", () => {
            get("journal-photo").replaceChildren(image(entry, i));
            viewer.showModal();
          });
          view.setAttribute(
            "aria-label",
            t.openPhoto + " · " + entry.title + " · " + (i + 1),
          );
          view.append(image(entry, i));
          frame.append(
            view,
            element("figcaption", entry.date + " · " + entry.title),
          );
          album.append(frame);
        });
      if (!album.childElementCount) album.append(element("p", t.noPhotos));
      get("journal-print").disabled = get("journal-backup").disabled =
        !entries.length;
      get("journal-clear").disabled = !entries.length || !!store.readOnly;
      get("journal-import").disabled = !!store.readOnly;
      form.querySelector("button[type=submit]").disabled =
        busy || !!store.readOnly;
    } catch {
      if (current !== revision) return;
      entries = [];
      list.replaceChildren();
      get("journal-album").replaceChildren();
      get("journal-stats").replaceChildren();
      notify("storageUnavailable");
    }
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    if (busy) return;
    if (!titleInput.value.trim()) return notify("required");
    const files = Array.from(photos.files);
    if (files.length > 4) return notify("photoError");
    const attachPlan = get("journal-plan").checked;
    const plan = attachPlan ? getPlan() : null;
    if (attachPlan && !plan) return notify("needPlan");
    const place = getLocation();
    const entry = {
      id: crypto.randomUUID(),
      title: titleInput.value.trim(),
      note: noteInput.value.trim(),
      createdAt: Date.now(),
      date: date.value,
      city: get("journal-city").value.trim(),
      country: get("journal-country").value.trim(),
      stamp: get("journal-stamp").value,
      photos: [],
      location: place
        ? {
            label: place.label,
            latitude: place.latitude,
            longitude: place.longitude,
          }
        : null,
      plan,
    };
    void mutate(
      async (store) => {
        for (const file of files) entry.photos.push(await compress(file));
        await store.add(entry);
        form.reset();
      },
      "saved",
      files.length ? "photoError" : "failed",
    );
  };

  get("journal-backup").onclick = async () => {
    try {
      const json = await (await db).backup();
      const a = element("a");
      a.href = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      a.download = "roamry-private-" + tripDate() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      notify("failed");
    }
  };
  get("journal-import").onclick = () => restore.click();
  restore.onchange = () => {
    const file = restore.files[0];
    restore.value = "";
    if (!file) return;
    if (file.size > JOURNAL_BACKUP_BYTES) return notify("tooLarge");
    if (window.confirm(labels().confirmRestore))
      void mutate(
        async (store) => store.restore(await file.text()),
        "restored",
        "badBackup",
      );
  };
  get("journal-clear").onclick = () => {
    if (window.confirm(labels().confirmClear))
      void mutate((store) => store.clear(), "deleted");
  };
  function sync() {
    dialog.close();
    viewer.close();
    void render();
  }
  channel?.addEventListener("message", sync);
  window.addEventListener("storage", (event) => {
    if (
      event.key === null ||
      event.key.startsWith("roamry-preview.journal.v1:")
    )
      sync();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) sync();
  });
  void render();
  return { render };
}
