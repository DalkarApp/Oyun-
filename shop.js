// DUYULAN SES — Mağaza ve kayıt.
// TEST_MODE açıkken her şey ücretsizdir ve altın paketleri anında hesaba eklenir.
// Ücretli sürüme geçerken TEST_MODE = false yapılır ve ödeme odemeBaslat() içine bağlanır.

const KEY = 'kafes_kayit_v1'; // eski kayıtlar kaybolmasın diye anahtar aynı kaldı

// tür: 'upgrade' kalıcı, 'weapon' kalıcı silah, 'consumable' her alışta adet ekler
export const CATALOG = [
  { id: 'ak47', cat: 'silah', type: 'weapon', name: 'AK-47', desc: 'Otomatik tüfek. Güçlü, gürültülü, çok teper.', price: 2500, icon: 'ak47', rarity: 'efsane', stats: { Hasar: 85, Hız: 70, İsabet: 55 } },
  { id: 'm416', cat: 'silah', type: 'weapon', name: 'M416', desc: 'Otomatik tüfek. Hızlı ateş, az tepme, isabetli.', price: 3000, icon: 'm416', rarity: 'efsane', stats: { Hasar: 75, Hız: 85, İsabet: 80 } },
  { id: 'drone', cat: 'ekipman', type: 'weapon', name: 'Keşif Drone\'u', desc: 'Eline alınca UÇUR düğmesi çıkar. Evi ve Davutlu köyünü havadan keşfet, açık kapılardan odalara gir. 150 sn pil, 80 m menzil.', price: 2000, icon: 'drone', rarity: 'efsane', stats: { Hız: 80, Menzil: 70, Pil: 60 } },
  { id: 'baslangic_mermi', cat: 'silah', type: 'upgrade', name: 'Cepte Mermi', desc: 'Her oyuna 10 mermiyle başla.', price: 600, icon: 'ammo', rarity: 'sıradan' },
  { id: 'can_paketi', cat: 'can', type: 'consumable', name: 'İlk Yardım x3', desc: '3 ilk yardım çantası. Her biri +50 can. Çantana eklenir.', price: 400, icon: 'med', rarity: 'sıradan', qty: 3 },
  { id: 'can_yenile', cat: 'can', type: 'consumable', name: 'Tam Can', desc: 'Oyundaysan canın hemen tamamen dolar.', price: 250, icon: 'heart', rarity: 'sıradan' },
  { id: 'dayaniklilik', cat: 'can', type: 'upgrade', name: 'Dayanıklılık', desc: 'En yüksek can 100 yerine 150 olur.', price: 1800, icon: 'heart', rarity: 'nadir' },
  { id: 'hizli_iyilesme', cat: 'can', type: 'upgrade', name: 'Hızlı İyileşme', desc: 'Vurulmadığın zaman canın 3 kat hızlı dolar.', price: 1200, icon: 'regen', rarity: 'nadir' },
  { id: 'buyuk_canta', cat: 'gelistirme', type: 'upgrade', name: 'Büyük Çanta', desc: 'Sırt çantası 10 yerine 20 bölmeli olur.', price: 1500, icon: 'bag', rarity: 'nadir' },
  { id: 'gun_isigi', cat: 'gelistirme', type: 'upgrade', name: 'Gün Işığı', desc: 'Her yer aydınlık olur, fenere gerek kalmaz.', price: 1500, icon: 'sun', rarity: 'nadir' },
  { id: 'sessiz_ayakkabi', cat: 'gelistirme', type: 'upgrade', name: 'Sessiz Ayakkabı', desc: 'Koşarken çıkardığın ses yarıya iner.', price: 800, icon: 'shoe', rarity: 'sıradan' },
  { id: 'guclu_fener', cat: 'gelistirme', type: 'upgrade', name: 'Güçlü Fener', desc: 'Fener daha uzağı ve geniş aydınlatır.', price: 500, icon: 'light', rarity: 'sıradan' },
  { id: 'hizli_tornavida', cat: 'gelistirme', type: 'upgrade', name: 'Elektrikli Tornavida', desc: 'Vidaları iki kat hızlı sökersin.', price: 700, icon: 'screw', rarity: 'sıradan' },
  { id: 'ekstra_gun', cat: 'gelistirme', type: 'upgrade', name: 'Ekstra Gün', desc: 'Kaçmak için 5 yerine 6 günün olur.', price: 1000, icon: 'day', rarity: 'nadir' },
];
export const UPGRADES = CATALOG; // eski adla uyum
export const CATEGORIES = [
  { id: 'silah', name: 'Silahlar' }, { id: 'ekipman', name: 'Ekipman' }, { id: 'can', name: 'Can' }, { id: 'gelistirme', name: 'Geliştirmeler' }, { id: 'altin', name: 'Altın' },
];
export const GOLD_PACKS = [
  { id: 'altin_1000', gold: 1000, price: '₺19,99', tag: '' },
  { id: 'altin_3000', gold: 3000, bonus: 300, price: '₺49,99', tag: 'Popüler' },
  { id: 'altin_8000', gold: 8000, bonus: 1500, price: '₺99,99', tag: 'En avantajlı' },
  { id: 'altin_20000', gold: 20000, bonus: 5000, price: '₺199,99', tag: 'Dev paket' },
];

const DEFAULT = { gold: 0, owned: {}, off: {}, medkits: 0, difficulty: 'normal', escapes: 0 };

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, owned: {}, off: {} };
    const d = JSON.parse(raw);
    return { ...DEFAULT, ...d, owned: { ...(d.owned || {}) }, off: { ...(d.off || {}) } };
  } catch { return { ...DEFAULT, owned: {}, off: {} }; }
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* depolama yoksa sessizce geç */ } }

// TEST MODU: her şey ücretsiz. Ücretli sürüme geçerken false yap.
export const TEST_MODE = true;

export function has(s, id) { return !!s.owned[id] && !s.off[id]; }
export function owns(s, id) { return !!s.owned[id]; }
export function toggle(s, id) { s.off[id] = !s.off[id]; save(s); return !s.off[id]; }

// Döndürür: { ok, msg, item }
export function buy(s, id) {
  const u = CATALOG.find(x => x.id === id);
  if (!u) return { ok: false, msg: 'Ürün bulunamadı.' };
  if (u.type !== 'consumable' && s.owned[id]) return { ok: false, msg: 'Bu zaten sende var.' };
  if (!TEST_MODE) {
    if (s.gold < u.price) return { ok: false, msg: `Yetersiz altın. ${u.price - s.gold} altın daha lazım.` };
    s.gold -= u.price;
  }
  if (u.type === 'consumable') { if (id === 'can_paketi') s.medkits = (s.medkits || 0) + (u.qty || 1); }
  else { s.owned[id] = true; delete s.off[id]; }
  save(s);
  return { ok: true, item: u, msg: `${u.name} alındı!${TEST_MODE ? ' (Test modu: ücretsiz)' : ''}` };
}
export const buyUpgrade = buy;
export function addGold(s, n) { s.gold += n; save(s); }

// ===================== ÖDEME — SONRA BAĞLANACAK =====================
export const PAYMENT_CONNECTED = false;
export async function odemeBaslat(pack, s) {
  const total = pack.gold + (pack.bonus || 0);
  if (TEST_MODE) { addGold(s, total); return { ok: true, msg: `Test modu: ${total.toLocaleString('tr-TR')} altın hesabına eklendi.` }; }
  if (!PAYMENT_CONNECTED) return { ok: false, msg: 'Ödeme sistemi henüz bağlanmadı.' };
  // TODO: gerçek ödeme entegrasyonu, doğrulamadan sonra addGold(s, total)
  return { ok: false, msg: 'Ödeme başlatılamadı.' };
}
