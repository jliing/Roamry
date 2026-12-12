import { circleMarker, map, polyline, tileLayer } from "./vendor/leaflet.mjs";

const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function mountRasterMap({ container, onPick, onStatus }) {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("./vendor/leaflet.css", import.meta.url).href;
  document.head.append(css);

  const view = map(container, {
    zoomSnap: 1,
    preferCanvas: false,
    worldCopyJump: true,
  }).setView([19, 19], 2);
  const tiles = tileLayer(tileUrl, {
    maxZoom: 19,
    attribution:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  });
  let seenTile = false;
  let batchLoaded;
  tiles.on("loading", () => {
    batchLoaded = false;
  });
  tiles.on("tileload", () => {
    seenTile = true;
    batchLoaded = true;
    onStatus("");
  });
  tiles.on("load", () => {
    if (!batchLoaded && !seenTile) onStatus("noMap");
  });
  tiles.addTo(view);
  view.on("click", ({ latlng }) => {
    const { lat, lng } = latlng.wrap();
    onPick({ latitude: lat, longitude: lng });
  });
  const observer = new ResizeObserver(() =>
    view.invalidateSize({ pan: false }),
  );
  observer.observe(container);

  let marker;
  let route;
  return {
    getBounds: () => view.getBounds(),
    drawRoute(line) {
      route?.remove();
      route = undefined;
      if (!line) return;
      route = polyline(
        (line.type === "MultiLineString"
          ? line.coordinates
          : [line.coordinates]
        ).map((path) =>
          path.map(([longitude, latitude]) => [latitude, longitude]),
        ),
        { color: "#a65340", weight: 5, interactive: false },
      ).addTo(view);
      view.fitBounds(route.getBounds(), { padding: [34, 34], maxZoom: 15 });
    },
    select({ latitude, longitude }, recenter) {
      const center = [latitude, longitude];
      if (marker) marker.setLatLng(center);
      else {
        marker = circleMarker(center, {
          radius: 8,
          color: "#fff",
          weight: 2,
          fillColor: "#a65340",
          fillOpacity: 1,
          interactive: false,
        }).addTo(view);
      }
      if (recenter) view.setView(center, Math.max(11, view.getZoom()));
    },
  };
}
