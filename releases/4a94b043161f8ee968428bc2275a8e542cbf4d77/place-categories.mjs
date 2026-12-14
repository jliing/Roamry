// Keep filters and names aligned across OSM tags, vector tiles and all locales.
const labels = {
  attractions: ["Attractions", "景点", "Tarikan"],
  restaurants: ["Restaurants", "餐厅", "Restoran"],
  cafes: ["Cafés", "咖啡馆", "Kafe"],
  streetFood: ["Street food", "街头小吃", "Makanan jalanan"],
  nightMarkets: ["Night markets", "夜市", "Pasar malam"],
  bars: ["Bars", "酒吧", "Bar"],
  hotels: ["Hotels", "酒店", "Hotel"],
  lodging: ["Accommodation", "住宿", "Penginapan"],
  shopping: ["Shopping", "购物", "Beli-belah"],
  museums: ["Museums", "博物馆", "Muzium"],
  heritage: ["Cultural heritage", "文化遗址", "Warisan budaya"],
  parks: ["Parks", "公园", "Taman"],
  outdoors: ["Outdoors", "户外", "Aktiviti luar"],
  entertainment: ["Entertainment", "娱乐", "Hiburan"],
  transport: ["Transport stops", "交通站点", "Hentian pengangkutan"],
  all: ["All categories", "全部分类", "Semua kategori"],
  city: ["City", "城市", "Bandar"],
  address: ["Address", "地址", "Alamat"],
};
export function categoryLabel(key, lang) {
  if (!Object.hasOwn(labels, key)) return "";
  return labels[key][{ en: 0, zh: 1, ms: 2 }[lang] ?? 0];
}

// More specific evidence wins for records returned through an overlapping filter.
export const categories = {
  nightMarkets: [["amenity", /^marketplace$/]],
  streetFood: [
    ["amenity", /^(food_truck|food_stall|fast_food|street_food)$/],
    ["street_vendor", /^food$/],
  ],
  museums: [["tourism", /^museum$/]],
  heritage: [
    [
      "historic",
      /^(archaeological_site|castle|ruins|monument|fort|memorial|city_gate|heritage|tomb|temple|wayside_shrine|manor|palace)$/,
    ],
    ["heritage", /^[1-9][0-9]*$/],
  ],
  parks: [
    ["leisure", /^(park|garden|dog_park)$/],
    ["boundary", /^national_park$/],
  ],
  transport: [
    ["public_transport", /^(station|stop_position|platform)$/],
    ["highway", /^bus_stop$/],
    ["amenity", /^(bus_station|ferry_terminal|taxi)$/],
    ["railway", /^(station|halt|tram_stop|subway_entrance|platform)$/],
    ["aeroway", /^(aerodrome|terminal)$/],
  ],
  entertainment: [
    ["amenity", /^(cinema|theatre|nightclub|arts_centre|casino|events_venue)$/],
    [
      "leisure",
      /^(amusement_arcade|bowling_alley|water_park|dance|escape_game)$/,
    ],
    ["tourism", /^theme_park$/],
  ],
  restaurants: [["amenity", /^(restaurant|fast_food|food_court)$/]],
  cafes: [["amenity", /^cafe$/]],
  bars: [["amenity", /^(bar|pub|biergarten)$/]],
  hotels: [["tourism", /^hotel$/]],
  lodging: [
    [
      "tourism",
      /^(hotel|hostel|guest_house|motel|apartment|chalet|camp_site|caravan_site|alpine_hut|resort)$/,
    ],
  ],
  shopping: [
    ["shop", /^(no|vacant|yes|ticket|closed)$/, true],
    ["amenity", /^marketplace$/],
  ],
  outdoors: [
    [
      "leisure",
      /^(park|nature_reserve|garden|marina|pitch|sports_centre|swimming_pool)$/,
    ],
    ["natural", /^(peak|beach|cave_entrance|spring|volcano)$/],
    ["waterway", /^waterfall$/],
    ["tourism", /^viewpoint$/],
  ],
  attractions: [
    [
      "tourism",
      /^(attraction|museum|gallery|artwork|viewpoint|zoo|theme_park|aquarium)$/,
    ],
    ["historic", /^(castle|monument)$/],
  ],
};
export const filters = [
  ...Object.keys(labels).filter((k) => Object.hasOwn(categories, k)),
  "all",
];
categories.all = Object.values(categories)
  .flat()
  .filter(
    ([k, v], i, all) =>
      all.findIndex(([key, re]) => key === k && re.source === v.source) === i,
  );

function names(tags) {
  return Object.entries(tags)
    .filter(
      ([key, value]) =>
        /^name($|:|_)/.test(key) &&
        typeof value === "string" &&
        value.length <= 200,
    )
    .map(([, value]) => value);
}
function normalize(value) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
export function matchesKeyword(tags, keyword) {
  if (!keyword) return true;
  const target = normalize(keyword);
  return names(tags).some((name) => normalize(name).includes(target));
}
export function nightMarket(tags) {
  return names(tags).some((name) =>
    /\b(night[ -]?market|pasar malam|marché de nuit|mercado nocturno|chợ đêm)\b|夜市|야시장|ตลาดกลางคืน/iu.test(
      name,
    ),
  );
}
function streetFood(tags, values) {
  return (
    values.some((v) =>
      ["food_truck", "food_stall", "street_food"].includes(v),
    ) ||
    tags.street_vendor === "food" ||
    tags["food:street"] === "yes" ||
    (tags.cuisine || "").toString().split(";").includes("street_food") ||
    names(tags).some((name) =>
      /\b(street food|food truck|gerai makanan|makanan jalanan)\b|街头小吃|街頭小吃/iu.test(
        name,
      ),
    )
  );
}
const extraTiles = {
  attractions: ["art_gallery"],
  shopping: [
    "shop",
    "mall",
    "clothing_store",
    "grocery",
    "supermarket",
    "marketplace",
    "department_store",
  ],
  transport: [
    "railway",
    "bus",
    "tram",
    "subway",
    "airport",
    "railway_station",
    "bus_station",
    "ferry_terminal",
  ],
};
function matches(tags, category, tile) {
  const values = tile ? [tags.class, tags.subclass] : [tags.amenity];
  if (
    category === "shopping" &&
    tile &&
    ["ticket", "vacant", "no", "closed"].includes(tags.subclass)
  )
    return false;
  const base = categories[category].some(([key, re, exclude]) =>
    tile
      ? !exclude &&
        key !== "heritage" &&
        key !== "street_vendor" &&
        values.some((v) => typeof v === "string" && re.test(v))
      : typeof tags[key] === "string" &&
        !!tags[key] &&
        re.test(tags[key]) !== Boolean(exclude),
  );
  if (!base && !(tile && values.some((v) => extraTiles[category]?.includes(v))))
    return false;
  if (category === "nightMarkets") return nightMarket(tags);
  if (category === "streetFood") return streetFood(tags, values);
  return true;
}
export function classify(tags, filter = "all", tile = false) {
  if (
    !Object.hasOwn(categories, filter) ||
    !tags ||
    (filter !== "all" && !matches(tags, filter, tile))
  )
    return;
  return Object.keys(categories).find(
    (k) => k !== "all" && matches(tags, k, tile),
  );
}
export function matchesCategory(properties, category) {
  return Boolean(classify(properties, category, true));
}
