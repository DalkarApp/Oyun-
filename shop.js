// KAFES — Mağaza ve kayıt.
// Oyun içi altınla alınan geliştirmeler çalışır durumda.
// Gerçek parayla altın paketi satın alma kısmı HAZIR AMA BAĞLI DEĞİL:
// ödeme sağlayıcısı (Google Play Billing, App Store, iyzico, Stripe vb.) en sonda
// aşağıdaki odemeBaslat() fonksiyonuna bağlanacak.

const KEY = 'kafes_kayit_v1';

export const UPGRADES = [
  { id: 'baslangic_mermi', name: 'Cepte Mermi', desc: 'Her oyuna 5 mermiyle başla.', price: 600, icon: 'ammo' },
  { id: 'sessiz_ayakkabi', name: 'Sessiz Ayakkabı', desc: 'Koşarken çıkardığın ses yarıya iner.', price: 800, icon: 'shoe' },
  { id: 'guclu_fener', name: 'Güçlü Fener', desc: 'Fenerin daha uzağı ve daha geniş aydınlatır.', price: 500, icon: 'light' },
  { id: 'hizli_tornavida', name: 'Elektrikli Tornavida', desc: 'Vidaları iki kat hızlı sökersin.', price: 700, icon: 'screw' },
  { id: 'buyuk_canta', name: 'Büyük Çanta', desc: 'Sırt çantası 6 yerine 8 bölmeli olur.', price: 900, icon: 'bag' },
  { id: 'ekstra_gun', name: 'Ekstra Gün', desc: 'Kaçmak için 5 yerine 6 günün olur.', price: 1000, icon: 'day' },
];

export const GOLD_PACKS = [
  { id: 'altin_1000', gold: 1000, price: '₺19,99', tag: '' },
  { id: 'altin_3000', gold: 3000, price: '₺49,99', tag: 'Popüler' },
  { id: 'altin_8000', gold: 8000, price: '₺99,99', tag: 'En avantajlı' },
];

const DEFAULT = { gold: 0, owned: {}, difficulty: 'normal', escapes: 0, best: null };

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, owned: {} };
    const d = JSON.parse(raw);
    return { ...DEFAULT, ...d, owned: { ...(d.owned || {}) } };
  } catch { return { ...DEFAULT, owned: {} }; }
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* depolama yoksa sessizce geç */ } }

export function has(s, id) { return !!s.owned[id]; }

export function buyUpgrade(s, id) {
  const u = UPGRADES.find(x => x.id === id);
  if (!u) return { ok: false, msg: 'Ürün bulunamadı.' };
  if (s.owned[id]) return { ok: false, msg: 'Bu zaten sende var.' };
  if (s.gold < u.price) return { ok: false, msg: `Yetersiz altın. ${u.price - s.gold} altın daha lazım.` };
  s.gold -= u.price; s.owned[id] = true; save(s);
  return { ok: true, msg: `${u.name} satın alındı!` };
}

export function addGold(s, n) { s.gold += n; save(s); }

// ===================== ÖDEME — SONRA BAĞLANACAK =====================
// Bağlarken yapılacaklar:
//  1) Burada seçilen ödeme sağlayıcısının satın alma akışını başlat.
//  2) Ödeme sunucuda doğrulandıktan sonra addGold(s, pack.gold) çağır.
//  3) { ok: true } döndür. Arayüz geri kalanını halleder.
export const PAYMENT_CONNECTED = false;

export async function odemeBaslat(pack, s) {
  if (!PAYMENT_CONNECTED) {
    return { ok: false, msg: 'Ödeme sistemi henüz bağlanmadı. Bu bölüm hazır, en sonda bağlanacak.' };
  }
  // TODO: gerçek ödeme entegrasyonu
  return { ok: false, msg: 'Ödeme başlatılamadı.' };
}
