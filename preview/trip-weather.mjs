import { addDays } from "./day-schedule.mjs";
import { samePlace } from "./route-order.mjs";

export const tripWeatherCopy = {
  en: {
    title: "Destination forecast",
    chance: "Peak precipitation chance",
    snow: "Snowfall",
    outside: "Outside the available forecast dates. Check closer to departure.",
    unavailable:
      "Forecast unavailable. Select the trip destination to check again.",
    caution: "Longer-range outlook · check again before leaving.",
    indoor: "Consider a museum. Verify indoor access and opening hours.",
    outdoor: "Consider a park walk. Check local conditions before going.",
    severe: "Check local warnings. Postpone exposed activities if needed.",
    alert:
      "NWS bulletin for this date. Review official guidance before changing plans.",
    preview: "Preview a weather alternative",
    replace: "Replace",
    with: "With",
    warning: "The visit order stays fixed. Recheck routes and opening times.",
    apply: "Confirm change",
    cancel: "Keep my plan",
    none: "No suitable nearby alternative found. Your plan is unchanged.",
    error: "Unable to verify an alternative. Your plan is unchanged.",
    refresh: "Refresh weather",
    updated: "Day updated. Review the new route.",
    stale: "Forecast or plan changed. Review a new suggestion.",
  },
  zh: {
    title: "目的地预报",
    chance: "最高降水概率",
    snow: "降雪量",
    outside: "不在可用预报日期内，请临近出发时再查。",
    unavailable: "预报暂不可用。请重新选择行程目的地查询。",
    caution: "较远期预报仅供参考，出发前请复查。",
    indoor: "可考虑参观博物馆，请核实室内开放区域及营业时间。",
    outdoor: "可考虑到公园散步，出发前请确认当地天气。",
    severe: "请查看当地预警，必要时推迟户外活动。",
    alert: "当天有 NWS 通告，请先查阅官方指引。",
    preview: "预览天气备选方案",
    replace: "原地点",
    with: "建议替换为",
    warning: "其他站点顺序不变。请重新核对路线和营业时间。",
    apply: "确认调整",
    cancel: "保留原行程",
    none: "未找到合适的附近备选，原行程不变。",
    error: "暂时无法核实备选地点，原行程不变。",
    refresh: "刷新天气",
    updated: "当天行程已更新，请核对新路线。",
    stale: "预报或行程已变化，请重新预览。",
  },
  ms: {
    title: "Ramalan destinasi",
    chance: "Kebarangkalian hujan atau salji tertinggi",
    snow: "Jumlah salji",
    outside: "Di luar tarikh ramalan. Semak lagi apabila hampir berlepas.",
    unavailable:
      "Ramalan tidak tersedia. Pilih destinasi perjalanan untuk menyemak semula.",
    caution: "Ramalan jangka panjang · semak lagi sebelum bertolak.",
    indoor: "Pertimbangkan muzium. Sahkan akses dalaman dan waktu operasi.",
    outdoor:
      "Pertimbangkan berjalan di taman. Semak cuaca setempat sebelum keluar.",
    severe: "Semak amaran tempatan dan tangguhkan kegiatan luar jika perlu.",
    alert: "Buletin NWS untuk tarikh ini. Semak panduan rasmi dahulu.",
    preview: "Pratonton pilihan mengikut cuaca",
    replace: "Ganti",
    with: "Dengan",
    warning: "Susunan lain dikekalkan. Semak semula laluan dan waktu operasi.",
    apply: "Sahkan perubahan",
    cancel: "Kekalkan jadual",
    none: "Tiada pilihan berdekatan yang sesuai. Jadual dikekalkan.",
    error: "Pilihan tidak dapat disahkan. Jadual dikekalkan.",
    refresh: "Muat semula cuaca",
    updated: "Jadual hari ini dikemas kini. Semak laluan baharu.",
    stale: "Ramalan atau jadual berubah. Semak cadangan baharu.",
  },
};

export const localDate = (timeZone, ms) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ms);

// The forecast is for the selected destination, never an inferred stop or hotel.
// Use exact calendar keys. A gap must not shift the following day's forecast.
export function dayForecast(
  snapshot,
  destination,
  date,
  alerts = [],
  now = Date.now(),
) {
  if (
    !snapshot ||
    !samePlace(snapshot.place, destination) ||
    snapshot.expires <= now ||
    !snapshot.weather?.daily.length
  )
    return { status: "unavailable" };
  const { timeZone, daily } = snapshot.weather;
  const today = localDate(timeZone, now);
  const record = daily.find((row) => row.date === date);
  if (!record || date < today || date >= addDays(today, 16))
    return {
      status:
        !record && date >= daily[0].date && date <= daily.at(-1).date
          ? "unavailable"
          : "outside",
    };
  const advisory = alerts.some(
    (a) =>
      a.expires > now &&
      localDate(timeZone, a.onset) <= date &&
      date <= localDate(timeZone, a.ends - 1),
  );
  const { condition, precipitation, snow } = record;
  let advice;
  if (advisory) advice = "alert";
  else if (
    date === today &&
    ["storm", "fog"].includes(snapshot.weather.current?.condition)
  )
    advice = "severe";
  else if (["storm", "fog"].includes(condition)) advice = "severe";
  else if (
    (date === today &&
      ["rain", "snow"].includes(snapshot.weather.current?.condition)) ||
    ["rain", "snow"].includes(condition) ||
    snow > 0 ||
    precipitation >= 60
  )
    advice = "indoor";
  else if (condition === "sun" && precipitation !== null && precipitation < 40)
    advice = "outdoor";
  const category =
    advice === "indoor" ? "museums" : advice === "outdoor" ? "parks" : null;
  return {
    status: "ok",
    record,
    advice,
    category,
    longRange: date >= addDays(today, 7),
  };
}

export function describeForecast(result, lang, labels) {
  const t = tripWeatherCopy[lang];
  if (result.status !== "ok") return t[result.status];
  const { condition, min, max, precipitation, snow } = result.record;
  const n = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const amount = (x, unit) =>
    x === null ? labels.unknown : n.format(x) + unit;
  return [
    t.title + " · Open-Meteo",
    labels.conditions[condition] ?? labels.unknown,
    amount(min, " °C") + " – " + amount(max, " °C"),
    t.chance + " " + amount(precipitation, "%"),
    t.snow + " " + amount(snow, " cm"),
    result.longRange ? t.caution : "",
    t[result.advice],
  ]
    .filter(Boolean)
    .join(" · ");
}
