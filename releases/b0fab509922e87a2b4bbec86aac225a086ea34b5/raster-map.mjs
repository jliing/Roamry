import { circleMarker, map, polyline, tileLayer } from "./vendor/leaflet.mjs";

const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function mountRasterMap({ container, colors, onPick, onStatus }) {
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
  let halo;
  return {
    getBounds: () => view.getBounds(),
    drawRoute(line) {
      route?.remove();
      halo?.remove();
      route = undefined;
      halo = undefined;
      if (!line) return;
      const paths = (
        line.type === "MultiLineString" ? line.coordinates : [line.coordinates]
      ).map((path) =>
        path.map(([longitude, latitude]) => [latitude, longitude]),
      );
      const stroke = (color, weight) =>
        polyline(paths, { color, weight, interactive: false }).addTo(view);
      halo = stroke(colors.halo, 9);
      route = stroke(colors.route, 5);
      marker?.bringToFront();
      view.fitBounds(route.getBounds(), { padding: [34, 34], maxZoom: 15 });
    },
    select({ latitude, longitude }, recenter) {
      const center = [latitude, longitude];
      if (marker) marker.setLatLng(center);
      else {
        marker = circleMarker(center, {
          radius: 8,
          color: colors.halo,
          weight: 2,
          fillColor: colors.marker,
          fillOpacity: 1,
          interactive: false,
        }).addTo(view);
      }
      if (recenter) view.setView(center, Math.max(11, view.getZoom()));
    },
  };
}
