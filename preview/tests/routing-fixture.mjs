// Deliberately synthetic distance, time, and shape for deterministic tests.
// The stop coordinates match real records in the GeoNames city index.
export const locations = [
  { lat: 3.1412, lon: 101.68653 }, // Kuala Lumpur
  { lat: 3.10726, lon: 101.60671 }, // Petaling Jaya
];
export const coordinates = [
  [locations[0].lon, locations[0].lat],
  [101.66201, 3.11101],
  [locations[1].lon, locations[1].lat],
];

export function encodeShape(points) {
  let previous = [0, 0];
  let shape = "";
  for (const [lon, lat] of points) {
    const next = [lat, lon].map((value) => Math.round(value * 1e6));
    for (const [index, value] of next.entries()) {
      const delta = value - previous[index];
      let encoded = delta < 0 ? ~(delta << 1) : delta << 1;
      while (encoded >= 32) {
        shape += String.fromCharCode((encoded & 31) + 95);
        encoded >>>= 5;
      }
      shape += String.fromCharCode(encoded + 63);
    }
    previous = next;
  }
  return shape;
}

export function fixtureTrip() {
  return {
    status: 0,
    units: "kilometers",
    locations: locations.map((location) => ({ ...location })),
    summary: { length: 11.752, time: 1686 },
    legs: [
      {
        shape: encodeShape(coordinates),
        maneuvers: [{ travel_mode: "drive" }],
      },
    ],
  };
}
