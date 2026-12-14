import { categoryLabel } from "./place-categories.mjs";

// Only contact Wikimedia on demand, using a mapped POI rather than device location.
const text = {
  en: {
    coordinates: "Coordinates",
    category: "Category",
    address: "Address",
    website: "Website",
    price: "Listed price",
    updated: "Source record updated",
    hours: "Opening hours",
    intro: "About",
    photo: "Photo",
    unavailable: "Unavailable",
    load: "Check Wikipedia & Commons",
    notice: "Checking sends the place coordinates to Wikipedia.",
    busy: "Checking sources…",
    wait: "Please wait a few seconds before retrying.",
    article: "Wikipedia contributors",
    source: "Map source",
  },
  zh: {
    coordinates: "坐标",
    category: "类别",
    address: "地址",
    website: "网站",
    price: "标明价格",
    updated: "来源记录更新时间",
    hours: "营业时间",
    intro: "简介",
    photo: "照片",
    unavailable: "暂无资料",
    load: "查询维基百科和维基共享资源",
    notice: "查询时会将该地点的坐标发送给维基百科。",
    busy: "正在核对来源…",
    wait: "请稍后重试。",
    article: "维基百科贡献者",
    source: "地图来源",
  },
  ms: {
    coordinates: "Koordinat",
    category: "Kategori",
    address: "Alamat",
    website: "Laman web",
    price: "Harga tertera",
    updated: "Rekod sumber dikemas kini",
    hours: "Waktu operasi",
    intro: "Pengenalan",
    photo: "Foto",
    unavailable: "Tidak tersedia",
    load: "Semak Wikipedia dan Commons",
    notice: "Semakan menghantar koordinat tempat ini kepada Wikipedia.",
    busy: "Menyemak sumber…",
    wait: "Tunggu beberapa saat sebelum mencuba semula.",
    article: "Penyumbang Wikipedia",
    source: "Sumber peta",
  },
};

function plain(value, limit) {
  if (typeof value !== "string" || value.length > limit) return "";
  return value.replace(/\s+/gu, " ").trim();
}

function address(tags) {
  const field = (key) => plain(tags["addr:" + key], 150);
  const full = plain(tags["addr:full"], 500);
  if (full) return full;
  const street = field("street") || field("place");
  // Do not present the city or postcode alone as the property's address.
  if (!street && !field("housename")) return "";
  return plain(
    [
      field("housename"),
      [field("housenumber"), street].filter(Boolean).join(" "),
      field("suburb"),
      field("city") || field("town") || field("village"),
      field("state"),
      field("postcode"),
      field("country"),
    ]
      .filter(Boolean)
      .join(", "),
    500,
  );
}

function website(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  const raw = value.trim();
  if (
    !/^https?:\/\/[^/]/i.test(raw) ||
    /[\s\\\p{Cc}\p{Bidi_Control}]/u.test(raw)
  )
    return "";
  const url = URL.parse(raw);
  if (
    !url ||
    url.username ||
    url.password ||
    url.port ||
    !url.hostname.includes(".") ||
    /(?:\.localhost\.?|\.local\.?|\.\d+)$/.test(url.hostname)
  )
    return "";
  return url.href;
}

// Keep an amount and its reported currency together. Fee and payment flags
// alone do not establish a price. Do not infer currency from the location.
function price(value) {
  const amount = plain(value, 100);
  return /^(?:[A-Z]{3}\s*|\p{Sc}\s*)\d+(?:[.,]\d+)?(?:\s*\/\s*[\p{L} ]+)?$|^\d+(?:[.,]\d+)?\s*(?:[A-Z]{3}|\p{Sc})(?:\s*\/\s*[\p{L} ]+)?$/u.test(
    amount,
  )
    ? amount
    : "";
}

function sourceDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d))?$/.test(
      value,
    )
  )
    return "";
  const day = value.slice(0, 10);
  const time = Date.parse(value);
  return Number.isFinite(time) &&
    time <= Date.now() &&
    new Date(day).toISOString().slice(0, 10) === day
    ? value
    : "";
}

export function extractDetails(tags = {}) {
  if (!tags || typeof tags !== "object") tags = {};
  return {
    address: address(tags),
    website: website(tags.website) || website(tags["contact:website"]),
    price: price(tags.charge) || price(tags.price),
    hours: plain(tags.opening_hours, 500),
    intro: plain(tags.description, 800),
    qid: /^Q[1-9]\d{0,12}$/.test(plain(tags.wikidata, 14))
      ? tags.wikidata.trim()
      : "",
    names: ["name:en", "name:zh", "name:ms", "name_en", "name_zh", "name_ms"]
      .map((key) => plain(tags[key], 200))
      .filter(Boolean),
  };
}

function canonical(value) {
  return plain(value, 200).normalize("NFKC").toLowerCase();
}

export function matchArticle(data, place) {
  const pages = data?.query?.pages;
  if (
    !Array.isArray(pages) ||
    pages.length > 10 ||
    !Number.isFinite(place.latitude) ||
    Math.abs(place.latitude) > 90 ||
    !Number.isFinite(place.longitude) ||
    Math.abs(place.longitude) > 180
  )
    return;
  const { qid, names = [] } = place.details || {};
  const labels = [place.label, ...names].map(canonical).filter(Boolean);
  const found = pages.filter((page) => {
    const point = page?.coordinates?.[0];
    if (
      page?.ns !== 0 ||
      !Number.isSafeInteger(page.pageid) ||
      page.pageid <= 0 ||
      point?.globe !== "earth" ||
      !Number.isFinite(point.lat) ||
      Math.abs(point.lat) > 90 ||
      !Number.isFinite(point.lon) ||
      Math.abs(point.lon) > 180
    )
      return false;
    const r = Math.PI / 180;
    const hav =
      Math.sin(((point.lat - place.latitude) * r) / 2) ** 2 +
      Math.cos(place.latitude * r) *
        Math.cos(point.lat * r) *
        Math.sin(((point.lon - place.longitude) * r) / 2) ** 2;
    return (
      hav <= Math.sin(120 / 12_742_000) ** 2 &&
      (qid
        ? qid === page.pageprops?.wikibase_item
        : labels.includes(canonical(page.title)))
    );
  });
  if (found.length !== 1) return;
  const page = found[0];
  return {
    pageId: page.pageid,
    intro: plain(page.extract, 800),
    file: plain(page.pageimage, 240),
  };
}

// Never insert Commons HTML. Skip unsupported or incomplete license records.
function credit(value) {
  const stripped = plain(value, 1500)
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&");
  return plain(stripped, 240);
}

export function readPhoto(data, file) {
  const page = data?.query?.pages?.[0];
  if (
    page?.ns !== 6 ||
    page.title !== "File:" + file.replaceAll("_", " ") ||
    page.imagerepository !== "local" ||
    !Number.isSafeInteger(page.pageid) ||
    page.pageid <= 0
  )
    return;
  const image = page.imageinfo?.[0];
  const meta = image?.extmetadata;
  let url;
  try {
    url = new URL(image?.thumburl);
  } catch {
    return;
  }
  if (
    !["https://upload.wikimedia.org", "https://thumb.wikimedia.org"].includes(
      url.origin,
    ) ||
    url.username ||
    url.password ||
    !url.pathname.startsWith("/wikipedia/commons/thumb/") ||
    !meta ||
    meta.Restrictions?.value
  )
    return;
  const artist = credit(meta.Artist?.value);
  const attribution = credit(meta.Attribution?.value);
  const license = plain(meta.LicenseShortName?.value, 40);
  if (!artist || (meta.Attribution?.value && !attribution)) return;
  const match = /^CC (BY(?:-SA)?) ([1234]\.0|2\.5)$/.exec(license);
  let licenseUrl;
  if (match) {
    licenseUrl = `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/`;
    // Legacy Commons metadata may use HTTP. Never follow that URL. Require
    // an exact match to the expected CC license and emit our HTTPS URL.
    const reported = meta.LicenseUrl?.value;
    if (
      typeof reported !== "string" ||
      ![licenseUrl, licenseUrl.slice(0, -1)].includes(
        reported.replace(/^http:/, "https:"),
      )
    )
      return;
  } else if (license === "CC0" || license === "Public domain") {
    licenseUrl =
      license === "CC0"
        ? "https://creativecommons.org/publicdomain/zero/1.0/"
        : "https://creativecommons.org/publicdomain/mark/1.0/";
  } else return;
  return {
    url: url.href,
    artist: [...new Set([artist, attribution].filter(Boolean))].join(" · "),
    license,
    licenseUrl,
    file,
    source: "https://commons.wikimedia.org/?curid=" + page.pageid,
  };
}

const cache = new Map();
let nextRequest = 0;
async function query(host, params, signal) {
  const url = new URL("https://" + host + "/w/api.php");
  url.search = new URLSearchParams({
    origin: "*",
    action: "query",
    format: "json",
    formatversion: 2,
    ...params,
  });
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: {
      "Api-User-Agent": "Roamry/0.2 (https://github.com/jliing/Roamry)",
    },
  });
  if (!response.ok || !response.body) {
    if (response.status === 429 || response.status === 503) {
      const delay = Number(response.headers.get("Retry-After"));
      nextRequest =
        Date.now() + Math.max(Number.isFinite(delay) ? delay : 0, 60) * 1000;
    }
    await response.body?.cancel();
    throw new Error("Wikimedia unavailable");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let content = "",
    size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(content + decoder.decode());
    size += value.byteLength;
    if (size > 128_000) {
      await reader.cancel();
      throw new Error("Unexpected Wikimedia response size");
    }
    content += decoder.decode(value, { stream: true });
  }
}

async function checkDetails(place, lang, signal) {
  const data = await query(
    lang + ".wikipedia.org",
    {
      generator: "geosearch",
      ggscoord: `${place.latitude.toFixed(4)}|${place.longitude.toFixed(4)}`,
      ggsradius: 150,
      ggslimit: 10,
      prop: "coordinates|extracts|pageimages|pageprops",
      exintro: 1,
      explaintext: 1,
      exchars: 280,
      exlimit: 10,
      piprop: "name",
      pilicense: "free",
      pilimit: 10,
      ppprop: "wikibase_item",
    },
    signal,
  );
  if (signal.aborted) return {};
  const article = matchArticle(data, place);
  if (!article) return {};
  if (/^[^|\x00-\x1f]+\.(?:jpe?g|png|webp)$/i.test(article.file)) {
    try {
      const result = await query(
        "commons.wikimedia.org",
        {
          prop: "imageinfo",
          titles: "File:" + article.file,
          iiprop: "url|extmetadata",
          iiurlwidth: 500,
          iiextmetadatafilter:
            "Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions",
        },
        signal,
      );
      article.photo = readPhoto(result, article.file);
    } catch {
      // Keep a verified article if its image or attribution is unavailable.
    }
  }
  return article;
}

export function mountDetails(container, place, language) {
  const lang = Object.hasOwn(text, language) ? language : "en";
  const copy = text[lang];
  const key = JSON.stringify([
    place.id,
    place.latitude,
    place.longitude,
    place.label,
    place.details?.qid,
    lang,
  ]);
  const controller = new AbortController();
  const create = (tag, content, style = "fine-print") => {
    const item = container.ownerDocument.createElement(tag);
    item.className = style;
    item.textContent = content;
    return item;
  };
  const link = (name, url) => {
    const item = create("a", name, "credit");
    item.href = url;
    item.rel = "noopener noreferrer";
    item.target = "_blank";
    return item;
  };
  function field(key, value) {
    return create("p", copy[key] + " · " + (value || copy.unavailable));
  }
  function attribution() {
    const url = URL.parse(place.source);
    const geo = place.provider === "GeoNames";
    const source = field("source", "");
    if (!url || url.username || url.password) return source;
    const trusted = geo
      ? url.origin === "https://www.geonames.org" &&
        /^\/[1-9]\d*(?:\/|$)/.test(url.pathname)
      : url.origin === "https://www.openstreetmap.org" &&
        (url.pathname === "/" ||
          /^\/(node|way|relation)\/[1-9]\d*$/.test(url.pathname));
    if (!trusted) return source;
    source.replaceChildren(
      copy.source + " · ",
      link(geo ? "© GeoNames" : "© OpenStreetMap contributors", url.href),
      link(
        geo ? "CC BY 4.0" : "ODbL",
        geo
          ? "https://creativecommons.org/licenses/by/4.0/"
          : "https://www.openstreetmap.org/copyright",
      ),
    );
    if (place.provider === "OpenFreeMap")
      source.append(
        link("OpenFreeMap", "https://openfreemap.org/"),
        link("OpenMapTiles", "https://openmaptiles.org/"),
      );
    if (place.provider === "Photon")
      source.append(link("Photon", "https://photon.komoot.io/"));
    if (place.provider === "Overpass")
      source.append(
        link(
          "Overpass API",
          "https://wiki.openstreetmap.org/wiki/Overpass_API",
        ),
      );
    const qid = place.details?.qid;
    if (/^Q[1-9]\d{0,12}$/.test(qid))
      source.append(
        link(
          "Wikidata · " + qid + " (CC0)",
          "https://www.wikidata.org/wiki/" + qid,
        ),
      );
    return source;
  }
  const status = create("p", "");
  status.setAttribute("role", "status");
  const load = create("button", copy.load, "quiet-button");
  load.type = "button";
  function render(article = {}) {
    const { latitude, longitude, details = {} } = place;
    const title = create("strong", plain(place.label, 250) || copy.unavailable);
    const coordinates =
      Number.isFinite(latitude) &&
      Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) &&
      Math.abs(longitude) <= 180
        ? latitude.toFixed(5) + ", " + longitude.toFixed(5)
        : "";
    const site = field("website", "");
    const url = website(details.website);
    if (url)
      site.replaceChildren(
        copy.website + " · ",
        link(new URL(url).hostname, url),
      );
    const intro = field("intro", article.intro || plain(details.intro, 800));
    if (article.intro)
      intro.append(
        " ",
        link(
          copy.article,
          `https://${lang}.wikipedia.org/?curid=${article.pageId}`,
        ),
        " · ",
        link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
      );
    const photo = field("photo", "");
    const image = article.photo;
    if (image) {
      const img = create("img", "");
      img.alt = place.label;
      img.style.maxWidth = "100%";
      img.referrerPolicy = "no-referrer";
      img.addEventListener(
        "error",
        () => (photo.textContent = copy.photo + " · " + copy.unavailable),
        { once: true },
      );
      img.src = image.url;
      photo.replaceChildren(
        img,
        create("br", ""),
        link(image.file, image.source),
        " · " + image.artist + " · Wikimedia Commons · ",
        link(image.license, image.licenseUrl),
      );
    }
    container.style.overflowWrap = "anywhere";
    load.hidden = Boolean(article.pageId);
    container.replaceChildren(
      title,
      field(
        "category",
        categoryLabel(place.category, lang) || plain(place.sourceType, 100),
      ),
      field("coordinates", coordinates),
      field("address", plain(details.address, 500)),
      field("hours", plain(details.hours, 500)),
      site,
      field("price", price(details.price)),
      intro,
      photo,
      attribution(),
      field("updated", sourceDate(place.updatedAt)),
      ...(article.pageId ? [] : [create("p", copy.notice)]),
      load,
      status,
    );
  }
  render();
  load.addEventListener("click", async () => {
    const entry = cache.get(key);
    if (entry?.expiry > Date.now()) {
      status.dataset.state = entry.article.pageId ? "" : "warning";
      status.textContent = entry.article.pageId ? "" : copy.unavailable;
      render(entry.article);
      return;
    }
    if (nextRequest > Date.now()) {
      status.dataset.state = "warning";
      status.textContent = copy.wait;
      return;
    }
    nextRequest = Date.now() + 3_000;
    load.disabled = true;
    status.dataset.state = "loading";
    status.textContent = copy.busy;
    try {
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(10_000),
      ]);
      const article = await checkDetails(place, lang, signal);
      if (controller.signal.aborted) return;
      cache.set(key, { expiry: Date.now() + 300_000, article });
      if (cache.size > 24) cache.delete(cache.keys().next().value);
      status.dataset.state = article.pageId ? "" : "warning";
      status.textContent = article.pageId ? "" : copy.unavailable;
      render(article);
    } catch {
      status.dataset.state = "error";
      status.textContent = copy.unavailable;
    } finally {
      load.disabled = false;
    }
  });
  return () => controller.abort();
}
