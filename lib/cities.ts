/**
 * Israeli cities with approximate coordinates, for the From / To area filter.
 * Client-safe: used by the form (dropdowns, area preview) and the server (posting filter).
 */
export type City = { name: string; he: string; lat: number; lon: number; aliases?: string[] };

export const CITIES: City[] = [
  { name: 'Acre', he: 'עכו', lat: 32.9281, lon: 35.082, aliases: ['Akko', 'Acco'] },
  { name: 'Afula', he: 'עפולה', lat: 32.6078, lon: 35.2897 },
  { name: 'Airport City', he: 'איירפורט סיטי', lat: 31.992, lon: 34.88 },
  { name: 'Arad', he: 'ערד', lat: 31.2589, lon: 35.2128 },
  { name: 'Ariel', he: 'אריאל', lat: 32.106, lon: 35.187 },
  { name: 'Ashdod', he: 'אשדוד', lat: 31.8014, lon: 34.6435 },
  { name: 'Ashkelon', he: 'אשקלון', lat: 31.6688, lon: 34.5743 },
  { name: 'Bat Yam', he: 'בת ים', lat: 32.0171, lon: 34.7454 },
  { name: 'Beersheba', he: 'באר שבע', lat: 31.2518, lon: 34.7913, aliases: ["Be'er Sheva", 'Beer Sheva', 'Beersheva', 'Beer-Sheva'] },
  { name: 'Beit Shemesh', he: 'בית שמש', lat: 31.747, lon: 34.9881 },
  { name: 'Bnei Brak', he: 'בני ברק', lat: 32.0807, lon: 34.8338 },
  { name: 'Caesarea', he: 'קיסריה', lat: 32.5, lon: 34.9 },
  { name: 'Dimona', he: 'דימונה', lat: 31.07, lon: 35.0333 },
  { name: 'Eilat', he: 'אילת', lat: 29.5577, lon: 34.9519 },
  { name: 'Even Yehuda', he: 'אבן יהודה', lat: 32.27, lon: 34.8875 },
  { name: 'Gedera', he: 'גדרה', lat: 31.8146, lon: 34.7779 },
  { name: 'Givatayim', he: 'גבעתיים', lat: 32.0722, lon: 34.8125 },
  { name: 'Glilot', he: 'גלילות', lat: 32.146, lon: 34.804 },
  { name: 'Hadera', he: 'חדרה', lat: 32.434, lon: 34.9196 },
  { name: 'Haifa', he: 'חיפה', lat: 32.794, lon: 34.9896 },
  { name: 'Herzliya', he: 'הרצליה', lat: 32.1624, lon: 34.8447, aliases: ['Herzliya Pituach', 'Herzlia', 'Hertzliya'] },
  { name: 'Hod HaSharon', he: 'הוד השרון', lat: 32.15, lon: 34.8889, aliases: ['Hod Hasharon'] },
  { name: 'Holon', he: 'חולון', lat: 32.0158, lon: 34.7874 },
  { name: 'Jerusalem', he: 'ירושלים', lat: 31.7683, lon: 35.2137 },
  { name: 'Karmiel', he: 'כרמיאל', lat: 32.919, lon: 35.295, aliases: ['Carmiel'] },
  { name: 'Kfar Saba', he: 'כפר סבא', lat: 32.175, lon: 34.907, aliases: ['Kfar-Saba', 'Kfar Sava'] },
  { name: 'Kfar Yona', he: 'כפר יונה', lat: 32.3167, lon: 34.9333 },
  { name: 'Kiryat Ata', he: 'קריית אתא', lat: 32.8115, lon: 35.106 },
  { name: 'Kiryat Bialik', he: 'קריית ביאליק', lat: 32.8275, lon: 35.0858 },
  { name: 'Kiryat Gat', he: 'קריית גת', lat: 31.61, lon: 34.7642 },
  { name: 'Kiryat Motzkin', he: 'קריית מוצקין', lat: 32.837, lon: 35.0778 },
  { name: 'Kiryat Ono', he: 'קריית אונו', lat: 32.0636, lon: 34.8553 },
  { name: 'Kiryat Shmona', he: 'קריית שמונה', lat: 33.2073, lon: 35.5697 },
  { name: 'Lod', he: 'לוד', lat: 31.951, lon: 34.8881 },
  { name: "Ma'ale Adumim", he: 'מעלה אדומים', lat: 31.7774, lon: 35.2981, aliases: ['Maale Adumim'] },
  { name: 'Mevaseret Zion', he: 'מבשרת ציון', lat: 31.8016, lon: 35.1499 },
  { name: 'Migdal HaEmek', he: 'מגדל העמק', lat: 32.6759, lon: 35.2399 },
  { name: "Modi'in", he: 'מודיעין', lat: 31.898, lon: 35.0104, aliases: ['Modiin', "Modi'in-Maccabim-Re'ut"] },
  { name: 'Nahariya', he: 'נהריה', lat: 33.0058, lon: 35.0947 },
  { name: 'Nazareth', he: 'נצרת', lat: 32.6996, lon: 35.3035 },
  { name: 'Nesher', he: 'נשר', lat: 32.7669, lon: 35.0446 },
  { name: 'Ness Ziona', he: 'נס ציונה', lat: 31.9293, lon: 34.7987, aliases: ['Nes Ziona', 'Nes Tziona', 'Ness Tziona'] },
  { name: 'Netanya', he: 'נתניה', lat: 32.3215, lon: 34.8532 },
  { name: 'Nof HaGalil', he: 'נוף הגליל', lat: 32.7071, lon: 35.3245, aliases: ['Nazareth Illit', 'Nazareth Ilit'] },
  { name: 'Omer', he: 'עומר', lat: 31.265, lon: 34.8494 },
  { name: 'Or Akiva', he: 'אור עקיבא', lat: 32.5076, lon: 34.9183 },
  { name: 'Or Yehuda', he: 'אור יהודה', lat: 32.0298, lon: 34.8556 },
  { name: 'Petah Tikva', he: 'פתח תקווה', lat: 32.084, lon: 34.8878, aliases: ['Petach Tikva', 'Petah Tiqva', 'Petach Tikvah', 'Petah Tikvah', 'Petah-Tikva', 'Petach-Tikva'] },
  { name: "Ra'anana", he: 'רעננה', lat: 32.1848, lon: 34.8713, aliases: ['Raanana'] },
  { name: 'Ramat Gan', he: 'רמת גן', lat: 32.0684, lon: 34.8248, aliases: ['Ramat-Gan'] },
  { name: 'Ramat HaSharon', he: 'רמת השרון', lat: 32.1461, lon: 34.8394, aliases: ['Ramat Hasharon'] },
  { name: 'Ramla', he: 'רמלה', lat: 31.9293, lon: 34.8664, aliases: ['Ramle'] },
  { name: 'Rehovot', he: 'רחובות', lat: 31.8928, lon: 34.8113, aliases: ['Rehovoth'] },
  { name: 'Rishon LeZion', he: 'ראשון לציון', lat: 31.973, lon: 34.7925, aliases: ['Rishon Lezion', 'Rishon Le Zion', 'Rishon Letzion', 'Rishon'] },
  { name: 'Rosh HaAyin', he: 'ראש העין', lat: 32.0956, lon: 34.9566, aliases: ['Rosh Haayin', 'Rosh Ha’Ayin'] },
  { name: 'Safed', he: 'צפת', lat: 32.9646, lon: 35.496, aliases: ['Tzfat', 'Zefat'] },
  { name: 'Sderot', he: 'שדרות', lat: 31.525, lon: 34.5965 },
  { name: 'Shoham', he: 'שוהם', lat: 31.9987, lon: 34.9467 },
  { name: 'Tel Aviv-Yafo', he: 'תל אביב', lat: 32.0853, lon: 34.7818, aliases: ['Tel Aviv', 'Tel-Aviv', 'TLV', 'Jaffa', 'Yafo', 'תל אביב-יפו', 'תל-אביב'] },
  { name: 'Tiberias', he: 'טבריה', lat: 32.7922, lon: 35.5312 },
  { name: 'Tirat Carmel', he: 'טירת כרמל', lat: 32.76, lon: 34.9714 },
  { name: 'Yavne', he: 'יבנה', lat: 31.878, lon: 34.7383, aliases: ['Yavneh'] },
  { name: 'Yehud', he: 'יהוד', lat: 32.0333, lon: 34.8833, aliases: ['Yehud-Monosson'] },
  { name: 'Yokneam', he: 'יקנעם', lat: 32.659, lon: 35.105, aliases: ['Yokneam Illit', 'Yokneam Ilit', "Yoqne'am"] },
  { name: 'Zichron Yaakov', he: 'זכרון יעקב', lat: 32.5722, lon: 34.9519, aliases: ["Zikhron Ya'akov", 'Zichron Yakov'] },
];

export type Area = { from?: string; to?: string };

const byName = new Map(CITIES.map((c) => [c.name, c]));
export const findCity = (name?: string) => (name ? byName.get(name) : undefined);

/** Distance in km on a flat projection; accurate enough at Israel's size. */
function toXY(c: { lat: number; lon: number }) {
  return { x: c.lon * 111.32 * Math.cos((31.5 * Math.PI) / 180), y: c.lat * 110.57 };
}

/** Radius around a single chosen city, in km. */
const SINGLE_CITY_KM = 15;
/** How far past the From / To city the area reaches, in km. */
const END_CAP_KM = 8;

/**
 * Is the city within the area? With both ends set, the area is a corridor around the straight
 * line from one city to the other (width grows with the distance: 8–20 km each side, and
 * 8 km past each end).
 * With one end set, it is a 15 km radius around that city. With none, everything is in.
 */
export function inArea(city: City, area: Area) {
  const a = findCity(area.from);
  const b = findCity(area.to);
  if (!a && !b) return true;
  const p = toXY(city);
  if (!a || !b || a === b) {
    const c = toXY((a ?? b)!);
    return Math.hypot(p.x - c.x, p.y - c.y) <= SINGLE_CITY_KM;
  }
  const s = toXY(a);
  const e = toXY(b);
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const length = Math.hypot(dx, dy);
  const along = ((p.x - s.x) * dx + (p.y - s.y) * dy) / (length * length);
  const t = Math.max(0, Math.min(1, along));
  const distance = Math.hypot(p.x - (s.x + t * dx), p.y - (s.y + t * dy));
  const width = Math.min(20, Math.max(8, length * 0.2));
  // Past either end, only the end city's close suburbs count (8 km), not the full width.
  return distance <= (along < 0 || along > 1 ? Math.min(width, END_CAP_KM) : width);
}

/** Cities inside the area, ordered from the "from" city towards the "to" city. */
export function citiesInArea(area: Area): City[] {
  const start = findCity(area.from) ?? findCity(area.to);
  const inside = CITIES.filter((c) => inArea(c, area));
  if (!start) return inside;
  const s = toXY(start);
  return inside.sort((x, y) => {
    const px = toXY(x);
    const py = toXY(y);
    return Math.hypot(px.x - s.x, px.y - s.y) - Math.hypot(py.x - s.x, py.y - s.y);
  });
}

export const hasArea = (area: Area) => Boolean(findCity(area.from) || findCity(area.to));

export function describeArea(area: Area) {
  const a = findCity(area.from);
  const b = findCity(area.to);
  if (a && b && a !== b) return `between ${a.name} and ${b.name}`;
  const c = a ?? b;
  return c ? `within ${SINGLE_CITY_KM} km of ${c.name}` : 'anywhere in Israel';
}

const normalize = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

const matchers = CITIES.flatMap((city) =>
  [city.name, city.he, ...(city.aliases ?? [])].map((n) => ({ city, key: normalize(n) })),
).sort((a, b) => b.key.length - a.key.length);

/** Israeli cities named in a piece of text (e.g. a posting's location line). */
export function citiesIn(text: string): City[] {
  let rest = normalize(text);
  const found = new Set<City>();
  for (const { city, key } of matchers) {
    if (rest.includes(key)) {
      found.add(city);
      rest = rest.replaceAll(key, ' ');
    }
  }
  return [...found];
}

export type AreaCheck = { ok: true; city?: string } | { ok: false; reason: string };

/**
 * Decide whether a posting is inside the area. Looks at the location line first, then the
 * start of the posting text. Remote postings with no city pass only when remote is allowed.
 */
export function checkArea(area: Area, location: string, text: string, includeRemote: boolean): AreaCheck {
  if (!hasArea(area)) return { ok: true };
  const remote = /\bremote\b|מהבית/i.test(location);
  let cities = citiesIn(location);
  if (!cities.length && !remote) cities = citiesIn(text.slice(0, 1_500));
  const match = cities.find((c) => inArea(c, area));
  if (match) return { ok: true, city: match.name };
  if (remote && includeRemote) return { ok: true };
  if (cities.length) return { ok: false, reason: `${cities.map((c) => c.name).join(', ')} is outside the area (${describeArea(area)})` };
  return { ok: false, reason: `the posting names no city, so it can't be confirmed ${describeArea(area)}` };
}
