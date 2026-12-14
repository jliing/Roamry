import { validPoint } from "./route-geometry.mjs";
const STORAGE = "roamry.favorites.v1";
const LIMIT = 60;
export function validFavorite(place) {
  if (
    !validPoint(place?.latitude, place?.longitude) ||
    typeof place.label !== "string" ||
    !place.label.trim() ||
    place.label.length > 550 ||
    typeof place.id !== "string" ||
    typeof place.source !== "string" ||
    !place.details ||
    !Array.isArray(place.details.names) ||
    place.details.names.length > 6 ||
    !place.details.names.every((v) => typeof v === "string") ||
    typeof place.category !== "string"
  )
    return false;
  if (place.provider === "GeoNames")
    return (
      /^geonames:[1-9]\d*$/.test(place.id) &&
      place.source ===
        "https://www.geonames.org/" + place.id.split(":")[1] + "/"
    );
  if (place.provider === "OpenFreeMap")
    return (
      place.id.startsWith("ofm:") &&
      place.source ===
        "https://www.openstreetmap.org/?mlat=" +
          place.latitude +
          "&mlon=" +
          place.longitude +
          "#map=18/" +
          place.latitude +
          "/" +
          place.longitude
    );
  return (
    ["Overpass", "Photon"].includes(place.provider) &&
    /^osm:(node|way|relation):[1-9]\d*$/.test(place.id) &&
    place.source ===
      "https://www.openstreetmap.org/" + place.id.slice(4).replace(":", "/")
  );
}
export function mountFavorites({
  toggle,
  list,
  notice,
  onSelect,
  messages,
  onChange,
}) {
  let items = [],
    current,
    error = "";
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "[]");
    if (
      !Array.isArray(saved) ||
      saved.length > LIMIT ||
      !saved.every(validFavorite)
    )
      throw Error("Invalid saved places");
    items = saved;
  } catch {
    error = "storage";
  }
  function render(place = current) {
    current = place;
    const t = messages();
    toggle.hidden = !validFavorite(current);
    toggle.disabled = error === "storage";
    const saved = items.some((p) => p.id === current?.id);
    toggle.textContent = saved ? t.remove : t.save;
    toggle.setAttribute("aria-pressed", String(saved));
    notice.textContent = error ? t[error] : t.private;
    notice.dataset.state = error ? "error" : "";
    list.replaceChildren(
      ...items.map((item) => {
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = item.label;
        button.addEventListener("click", () => onSelect(item));
        li.append(button);
        return li;
      }),
    );
  }
  toggle.addEventListener("click", () => {
    if (!validFavorite(current) || error === "storage") return;
    const next = items.filter((p) => p.id !== current.id);
    if (next.length === items.length) next.unshift(current);
    if (next.length > LIMIT) {
      error = "full";
      render();
      return;
    }
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
      items = next;
      onChange?.();
      error = "";
    } catch {
      error = "storage";
    }
    render();
  });
  render();
  render.items = () => items.slice();
  return render;
}
