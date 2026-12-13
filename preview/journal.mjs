const entryPrefix = "roamry-preview.journal.v1:";
const titleLimit = 100;
const noteLimit = 1200;
const entryLimit = 100;

function normalizeLocation(value) {
  if (
    !value ||
    !Number.isFinite(value.latitude) ||
    !Number.isFinite(value.longitude)
  )
    return null;
  if (Math.abs(value.latitude) > 90 || Math.abs(value.longitude) > 180)
    return null;
  return {
    latitude: value.latitude,
    longitude: value.longitude,
    label:
      typeof value.label === "string" ? value.label.trim().slice(0, 160) : "",
  };
}

function readEntries(storage) {
  const entries = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(entryPrefix)) continue;

    let value;
    const saved = storage.getItem(key);
    if (saved === null) continue;
    try {
      value = JSON.parse(saved);
    } catch {
      continue;
    }
    if (
      !value ||
      typeof value.title !== "string" ||
      !value.title.trim() ||
      value.title.length > titleLimit ||
      typeof value.note !== "string" ||
      value.note.length > noteLimit ||
      !Number.isSafeInteger(value.createdAt) ||
      value.createdAt < 0 ||
      value.createdAt > 8.64e15
    )
      continue;

    entries.push({
      key,
      title: value.title,
      note: value.note,
      createdAt: value.createdAt,
      location: normalizeLocation(value.location),
    });
  }
  return entries.sort(
    (a, b) => b.createdAt - a.createdAt || a.key.localeCompare(b.key),
  );
}

export function mountJournal({
  form,
  titleInput,
  noteInput,
  list,
  status,
  getLocation,
  onVisit,
  messages,
}) {
  let feedback = "";
  const getMessages =
    typeof messages === "function" ? messages : () => messages;

  function makeEntry(entry, labels, formatDate) {
    const item = document.createElement("li");
    item.className = "journal-entry";

    const title = document.createElement("h3");
    title.textContent = entry.title;

    const time = document.createElement("time");
    time.dateTime = new Date(entry.createdAt).toISOString();
    time.textContent = formatDate.format(entry.createdAt);
    item.append(title, time);

    if (entry.note) {
      const note = document.createElement("p");
      note.className = "journal-note";
      note.textContent = entry.note;
      item.append(note);
    }

    const actions = document.createElement("div");
    actions.className = "journal-actions";
    if (entry.location) {
      const visit = document.createElement("button");
      visit.type = "button";
      visit.textContent = entry.location.label
        ? `${labels.visit} · ${entry.location.label}`
        : labels.visit;
      visit.addEventListener("click", () => onVisit(entry.location));
      actions.append(visit);
    }

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = labels.remove;
    remove.setAttribute("aria-label", `${labels.remove} · ${entry.title}`);
    remove.addEventListener("click", () => {
      if (!window.confirm(labels.confirmRemove)) return;
      try {
        window.localStorage.removeItem(entry.key);
        feedback = "deleted";
      } catch {
        feedback = "storageUnavailable";
      }
      render();
    });
    actions.append(remove);
    item.append(actions);
    return item;
  }

  function render() {
    const labels = getMessages();
    let entries;
    try {
      entries = readEntries(window.localStorage);
    } catch {
      list.replaceChildren();
      status.dataset.state = "error";
      status.textContent = labels.storageUnavailable;
      return;
    }

    status.dataset.state = !feedback
      ? ""
      : ["saved", "deleted"].includes(feedback)
        ? "success"
        : "error";
    status.textContent = feedback ? labels[feedback] : "";
    if (entries.length === 0) {
      const empty = document.createElement("li");
      empty.className = "journal-empty";
      empty.textContent = labels.empty;
      list.replaceChildren(empty);
      return;
    }

    const formatDate = new Intl.DateTimeFormat(labels.locale, {
      dateStyle: "medium",
    });
    list.replaceChildren(
      ...entries.map((entry) => makeEntry(entry, labels, formatDate)),
    );
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const note = noteInput.value.trim();
    if (!title) {
      feedback = "required";
      render();
      return;
    }
    if (title.length > titleLimit || note.length > noteLimit) {
      feedback = "tooLong";
      render();
      return;
    }

    try {
      const storage = window.localStorage;
      if (readEntries(storage).length >= entryLimit) {
        feedback = "limit";
      } else {
        const key = `${entryPrefix}${crypto.randomUUID()}`;
        const location = normalizeLocation(getLocation());
        storage.setItem(
          key,
          JSON.stringify({ title, note, createdAt: Date.now(), location }),
        );
        form.reset();
        feedback = "saved";
      }
    } catch {
      feedback = "storageUnavailable";
    }
    render();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key.startsWith(entryPrefix)) render();
  });
  render();
  return { render };
}
