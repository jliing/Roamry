export function validPoint(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Math.abs(lat) <= 90 &&
    Number.isFinite(lon) &&
    Math.abs(lon) <= 180
  );
}

export function decodeShape(encoded) {
  if (typeof encoded !== "string" || encoded.length > 180_000)
    throw new Error("Invalid route shape");
  let index = 0;
  let lat = 0;
  let lon = 0;
  const coordinates = [];

  function delta() {
    let value = 0;
    for (let shift = 0; shift < 30 && index < encoded.length; shift += 5) {
      const byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) break;
      value += (byte & 31) * 2 ** shift;
      if (byte < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    throw new Error("Invalid route shape");
  }

  while (index < encoded.length) {
    lat += delta();
    lon += delta();
    if (!validPoint(lat / 1e6, lon / 1e6) || coordinates.length >= 24_000)
      throw new Error("Invalid route shape");
    coordinates.push([lon / 1e6, lat / 1e6]);
  }
  if (coordinates.length < 2) throw new Error("Invalid route shape");
  return coordinates;
}

export async function readRouteJson(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    size += value.byteLength;
    if (size > 2 * 1024 * 1024) {
      void reader.cancel().catch(() => {});
      throw new Error("Route response is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}
