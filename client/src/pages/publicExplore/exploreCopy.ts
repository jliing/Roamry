const english = {
  title: 'Explore the world',
  map: 'World map',
  directions: 'Pan and zoom to see streets, parks, and places around the world.',
  locate: 'Use my location',
  locating: 'Finding your location…',
  located: 'Your location is marked on the map.',
  privacy: 'Roamry uses your location to center the map. The tile provider receives requests for the area you view.',
  'permission-denied': 'Allow location access in your browser to center the map.',
  unavailable: 'Your device could not find its location.',
  timeout: 'Finding your location timed out. Try again.',
  unsupported: 'This browser does not support location access.',
  'insecure-context': 'Location access requires an HTTPS connection.',
  light: 'Switch to light mode',
  dark: 'Switch to dark mode',
  language: 'Language',
  signIn: 'Sign in',
  source: 'Source code',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  search: {
    label: 'Find a place',
    submit: 'Search',
    loading: 'Searching…',
    invalid: 'Enter a valid place name.',
    busy: 'Place search is busy. Try again shortly.',
    unavailable: 'Place search is unavailable.',
    empty: 'No places found.',
    found: 'Choose a place to show it on the map.',
    privacy: 'The place search provider receives your search text and language.',
    credit: '© OpenStreetMap contributors',
  },
};

type ExploreCopy = typeof english;

const chinese: ExploreCopy = {
  title: '探索世界',
  map: '世界地图',
  directions: '拖动和缩放地图，浏览世界各地的街道、公园和地点。',
  locate: '使用我的位置',
  locating: '正在定位…',
  located: '地图已标出你的位置。',
  privacy: 'Roamry 使用你的位置来居中显示地图。地图瓦片服务会接收你所浏览区域的请求。',
  'permission-denied': '请在浏览器中允许访问位置，以便居中显示地图。',
  unavailable: '设备无法获取你的位置。',
  timeout: '定位超时，请重试。',
  unsupported: '此浏览器不支持位置访问。',
  'insecure-context': '访问位置需要 HTTPS 连接。',
  light: '切换至浅色模式',
  dark: '切换至深色模式',
  language: '语言',
  signIn: '登录',
  source: '源代码',
  zoomIn: '放大',
  zoomOut: '缩小',
  search: {
    label: '查找地点',
    submit: '搜索',
    loading: '正在搜索…',
    invalid: '请输入有效的地名。',
    busy: '地点搜索繁忙，请稍后重试。',
    unavailable: '地点搜索暂不可用。',
    empty: '未找到地点。',
    found: '选择地点，在地图上查看。',
    privacy: '地点搜索服务商会收到你的搜索词和语言。',
    credit: '© OpenStreetMap 贡献者',
  },
};

const malay: ExploreCopy = {
  title: 'Terokai dunia',
  map: 'Peta dunia',
  directions: 'Gerakkan dan zum peta untuk melihat jalan, taman dan tempat di seluruh dunia.',
  locate: 'Gunakan lokasi saya',
  locating: 'Mengesan lokasi anda…',
  located: 'Lokasi anda ditanda pada peta.',
  privacy:
    'Roamry menggunakan lokasi anda untuk memusatkan peta. Penyedia jubin peta menerima permintaan bagi kawasan yang anda lihat.',
  'permission-denied': 'Benarkan akses lokasi dalam pelayar untuk memusatkan peta.',
  unavailable: 'Peranti anda tidak dapat mengesan lokasinya.',
  timeout: 'Pengesanan lokasi tamat masa. Cuba lagi.',
  unsupported: 'Pelayar ini tidak menyokong akses lokasi.',
  'insecure-context': 'Akses lokasi memerlukan sambungan HTTPS.',
  light: 'Tukar kepada mod cerah',
  dark: 'Tukar kepada mod gelap',
  language: 'Bahasa',
  signIn: 'Log masuk',
  source: 'Kod sumber',
  zoomIn: 'Zum masuk',
  zoomOut: 'Zum keluar',
  search: {
    label: 'Cari tempat',
    submit: 'Cari',
    loading: 'Sedang mencari…',
    invalid: 'Masukkan nama tempat yang sah.',
    busy: 'Carian tempat sedang sibuk. Cuba lagi sebentar lagi.',
    unavailable: 'Carian tempat tidak tersedia.',
    empty: 'Tiada tempat ditemui.',
    found: 'Pilih tempat untuk dipaparkan pada peta.',
    privacy: 'Penyedia carian tempat menerima teks dan bahasa carian anda.',
    credit: '© Penyumbang OpenStreetMap',
  },
};

export const EXPLORE_PATH = '/public/explore';
export const EXPLORE_COPY = { en: english, zh: chinese, ms: malay };
type ExploreLanguage = keyof typeof EXPLORE_COPY;

export function getExploreLanguage(language: string, requested?: string | null): ExploreLanguage {
  if (requested === 'en' || requested === 'zh' || requested === 'ms') return requested;

  const primary = language.toLowerCase().split('-')[0];
  if (primary === 'zh' || primary === 'ms') return primary;

  // The shared catalog does not yet include Malay.
  const browserLanguage = navigator.language?.toLowerCase().split('-')[0];
  return browserLanguage === 'ms' ? 'ms' : 'en';
}
