import { NextResponse } from 'next/server';

// Jalankan function di Singapura (lebih dekat ke Indonesia) dan beri waktu cukup
export const preferredRegion = 'sin1';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// ============================================================
// PUBLIC TREND RADAR - trend-radar/route.js (versi perbaikan)
// - Limit per topik bisa diatur (MAX_PER_TOPIC)
// - Filter waktu ketat (3 Jam = benar-benar 3 jam)
// - Pencocokan keyword per kata utuh (puan != perempuan)
// - Cache 5 menit (hemat request ke Google News)
// - Flag error per topik (bedain "kosong" vs "gagal fetch")
// ============================================================

const MAX_PER_TOPIC = 100;     // maksimal berita per topik (sebelumnya 25)
const FETCH_TIMEOUT_MS = 8000; // batas waktu tiap request ke Google News
const CACHE_SECONDS = 300;     // data di-refresh tiap 5 menit
// Google News sering telat 1-3 jam memasukkan berita ke RSS.
// Jadi query ke Google pakai jendela lebih lebar, lalu disaring lagi berdasarkan jam terbit.
const QUERY_EXTRA_HOURS = 3;   // "3 Jam" -> minta ke Google when:6h
const GRACE_MINUTES = 60;      // toleransi jam terbit (3 Jam = berita terbit <= 4 jam lalu)
const MAX_PARALLEL = 6;        // maksimal request ke Google sekaligus (biar tidak dianggap spam)
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const TOPIC_QUERIES = {
  jakarta: ['Pemprov DKI Jakarta OR Gubernur DKI'],
  nasional: [
    // Feed resmi rubrik "Indonesia/Nasional" di Google News (berita utama nasional)
    'FEED:https://news.google.com/rss/headlines/section/topic/NATION?hl=id&gl=ID&ceid=ID:id',
    'Presiden Prabowo OR Istana OR Mensesneg OR Wapres OR Kabinet Merah Putih',
    'menteri OR kementerian OR reshuffle OR kebijakan pemerintah OR peraturan pemerintah',
    'TNI OR Polri OR Kapolri OR Panglima TNI OR Mahkamah Konstitusi OR Mahkamah Agung OR KPU OR Bawaslu',
    'partai politik OR Gerindra OR Golkar OR PKB OR NasDem OR PKS OR PAN OR Demokrat OR pemilu OR pilkada'
  ],
  bencana: ['bencana alam OR gempa bumi OR banjir'],
  pdip: ['PDI Perjuangan OR PDIP'],
  megawati: ['Megawati Soekarnoputri OR Ketua Umum PDIP'],
  puan: ['Puan Maharani OR Ketua DPR'],
  kritik_publik: [
    'kritik pemerintah OR kritik kebijakan OR kritik presiden OR kritik menteri OR kritik pejabat',
    'demo OR unjuk rasa OR aksi massa OR aksi unjuk rasa OR demo mahasiswa OR demo buruh OR demo tolak kebijakan',
    'tuai kritik OR banjir kritik OR panen kritik OR tuai kecaman OR dihujat OR dikecam OR kecaman publik OR viral dikecam',
    'desak mundur OR tuntut mundur OR desak copot OR tuntut copot OR mosi tidak percaya OR lengser',
    'tolak RUU OR tolak kebijakan OR tolak kenaikan OR protes kebijakan OR polemik OR kontroversi OR blunder OR boikot kebijakan',
    'YLBHI OR KontraS OR ICW OR Amnesty International Indonesia OR LBH OR Walhi OR AJI OR SAFEnet OR BEM SI OR Komnas HAM',
    'boikot OR petisi OR tagar protes OR keluhan warga OR somasi OR uji materi OR gugat ke MK OR class action OR Ombudsman maladministrasi',
    'pengamat kritik OR pakar kritik OR aktivis kritik OR LSM kritik OR soroti kebijakan OR sindir OR sentil OR kecam kebijakan'
  ],
  dedi_mulyadi: ['Dedi Mulyadi OR Gubernur Jawa Barat'],
  keluarga_jokowi: ['Jokowi OR Gibran OR Keluarga Jokowi'],
  sosial: [
    'viral OR video viral OR tiktok viral OR viral medsos',
    'fenomena sosial OR curhatan netizen OR curhat viral OR netizen heboh',
    'kisah haru OR kisah mengharukan OR kisah inspiratif OR terharu OR bikin haru OR mengharukan',
    'cerita unik OR kejadian unik OR tradisi unik OR ritual unik OR fenomena aneh OR anomali',
    'di luar nalar OR gak masuk akal OR diluar nalar OR kejadian aneh OR ajaib OR absurd OR nyeleneh',
    'kejadian lucu OR tingkah lucu OR kelakuan lucu OR aksi kocak OR kocak OR ngakak OR bikin ngakak OR lawak OR humor warga',
    'emak-emak OR bapak-bapak OR bocil OR bocah OR kakek viral OR nenek viral OR ojol OR ojek online OR warga +62',
    'kelakuan warga OR tingkah warga OR potret warga OR prank OR usil OR jahil OR hajatan OR arisan OR gotong royong',
    'terharu OR syok OR kejutan OR kejutan ulang tahun OR ultah OR ulang tahun OR mengharukan',
    'klarifikasi OR ramai diperbincangkan OR media sosial OR OB OR office boy OR renovasi OR cari kerja OR transjakarta OR seleb tiktok OR romantis banget OR tak sengaja',
    'guru viral OR murid viral OR sekolah viral OR siswa viral OR dosen viral OR murid dihukum OR guru honorer viral',
    'ojol viral OR driver ojol viral OR kurir viral OR satpam viral OR satpol pp viral OR parkir liar viral OR pungli viral OR sound horeg OR joget viral',
    'tetangga viral OR kos viral OR kontrakan viral OR kelakuan tetangga OR warung viral OR minimarket viral OR minta maaf viral OR spill viral OR kepergok viral'
  ],
  kriminal: [
    'pembunuhan OR pembunuhan sadis',
    'narkoba OR sabu OR ganja OR ekstasi',
    'curanmor OR maling OR pencurian OR perampokan OR begal',
    'KDRT OR penganiayaan OR pengeroyokan OR pembacokan',
    'pemerkosaan OR penipuan OR mayat ditemukan OR mutilasi OR tawuran'
  ],
  pendidikan: [
    'guru honorer OR PPPK guru OR tunjangan guru OR gaji guru OR sertifikasi guru',
    'SPMB OR penerimaan murid baru OR zonasi OR TKA OR kurikulum OR Kemendikdasmen',
    'UKT OR biaya kuliah OR KIP Kuliah OR beasiswa OR mahasiswa OR rektor OR kampus',
    'perundungan siswa OR bullying sekolah OR sekolah rusak OR siswa putus sekolah OR guru viral'
  ],
  ekonomi_rakyat: [
    'harga beras OR harga cabai OR harga minyak goreng OR harga sembako OR harga pangan',
    'harga BBM OR Pertalite OR LPG 3 kg OR tarif listrik OR iuran BPJS OR tarif tol',
    'PHK OR pengangguran OR UMP OR UMR OR upah minimum OR lapangan kerja OR buruh',
    'pajak OR PPN OR daya beli OR kelas menengah OR inflasi OR rupiah melemah OR utang negara'
  ],
  dpr: [
    'DPR RI OR anggota DPR OR Komisi DPR OR rapat paripurna OR Baleg DPR',
    'RUU OR revisi UU OR RUU KUHAP OR RUU Perampasan Aset OR RUU Polri OR RUU Penyiaran',
    'tunjangan DPR OR gaji DPR OR fasilitas DPR OR reses DPR OR kunjungan kerja DPR',
    'MKD DPR OR fraksi OR hak angket OR interpelasi OR legislator OR wakil rakyat'
  ],
  program_pemerintah: [
    'makan bergizi gratis OR MBG OR Badan Gizi Nasional OR SPPG OR keracunan MBG',
    'Danantara OR Koperasi Desa Merah Putih OR Kopdes Merah Putih',
    'Sekolah Rakyat OR cek kesehatan gratis OR 3 juta rumah OR program rumah subsidi',
    'swasembada pangan OR food estate OR lumbung pangan OR hilirisasi OR program prioritas Presiden'
  ],
  korupsi_kpk: [
    'korupsi OR kasus korupsi OR korupsi timah OR korupsi pertamina OR korupsi bansos',
    'OTT KPK OR operasi tangkap tangan OR KPK OTT OR tersangka KPK',
    'Kejagung OR Kejaksaan Agung OR Kejati OR sita aset koruptor OR gratifikasi OR suap',
    'koruptor OR tersangka korupsi OR dakwaan korupsi OR sidang korupsi OR vonis korupsi',
    'KPK OR Komisi Pemberantasan Korupsi OR penyidik KPK OR OTT Bupati OR OTT Wali Kota OR pungli'
  ],
};

// Keyword dicocokkan PER KATA UTUH, jadi bentuk turunan perlu ditulis eksplisit
// (contoh: 'bunuh' tidak lagi otomatis menangkap 'pembunuhan').
const TOPIC_FILTERS = {
  jakarta: ['jakarta','dki'],
  nasional: [], // kosong = tidak disaring keyword (query & feed sudah spesifik nasional)
  bencana: ['bencana','gempa','banjir','longsor','tanah longsor','erupsi','banjir bandang','puting beliung','kebakaran hutan','karhutla','tsunami'],
  pdip: ['pdip','pdi perjuangan','pdi-p'],
  megawati: ['megawati','mega soekarnoputri','ketua umum pdip','bu mega'],
  puan: ['puan maharani','puan','ketua dpr'],
  kritik_publik: [
    'kritik','kritikan','mengkritik','dikritik','kecam','mengecam','mengkecam','dikecam','kecaman','soroti','menyoroti','disoroti','sentil','menyentil','disentil','sindir','menyindir','disindir',
    'demo','demonstrasi','unjuk rasa','aksi massa','protes','memprotes','diprotes',
    'desak','mendesak','didesak','tuntut','menuntut','dituntut','mosi','lengser','copot','dicopot','pecat','dipecat','mundur',
    'tolak','menolak','ditolak','penolakan','polemik','kontroversi','kontroversial','blunder',
    'tuai kritik','banjir kritik','dihujat','hujat','hujatan',
    'interpelasi','hak angket',
    'boikot','petisi','suara rakyat','keluhan warga',
    'geram','murka','protes keras','tantang','menantang','somasi','gugat','menggugat','digugat','gugatan',
    'uji materi','judicial review','class action','maladministrasi','walk out','mogok','aksi kamisan'
  ],
  dedi_mulyadi: ['dedi mulyadi','kdm','gubernur jawa barat','gubernur jabar','kang dedi'],
  keluarga_jokowi: ['jokowi','gibran','kaesang','bobby nasution','keluarga jokowi'],
  sosial: [
    'viral','viralkan','video viral','tiktok','fenomena sosial','curhatan','curhat','netizen','warganet','kisah haru','haru','mengharukan','inspiratif','cerita unik','kejadian unik','tradisi unik','fenomena aneh','anomali','aneh',
    'lucu','kocak','ngakak','bikin ngakak','lawak','humor','tingkah','kelakuan','aksi kocak','emak-emak','bapak-bapak','bocil','bocah','kakek','nenek','ojol','ojek','warga','warga +62','kelakuan warga','tingkah warga','potret warga',
    'nyeleneh','absurd','ajaib','nyentrik','prank','usil','jahil','hajatan','arisan','gotong royong','di luar nalar','diluar nalar','gak masuk akal','meme',
    'terharu','syok','kejutan','kejutan ulang tahun','ultah','ulang tahun','klarifikasi','ramai diperbincangkan','media sosial','medsos','ob','office boy','renovasi','bikin haru','cari kerja','transjakarta','seleb tiktok','selebgram','tak sengaja','salah kira','romantis','romantis banget','diperbincangkan','makan cat',
    'guru','murid','sekolah','siswa','dosen','murid dihukum','guru honorer',
    'driver ojol','kurir','satpam','satpol pp','parkir liar','pungli','sound horeg','joget','joget tiktok',
    'tetangga','kos','kontrakan','kelakuan tetangga','warung','minimarket','minta maaf','spill','kepergok','klarifikasi minta maaf'
  ],
  kriminal: [
    'kriminal','bunuh','dibunuh','membunuh','pembunuhan','pembunuh','narkoba','sabu','ganja','ekstasi','curanmor','maling','curi','mencuri','dicuri','pencuri','pencurian','rampok','merampok','dirampok','perampok','perampokan','begal','dibegal','pembegalan','jambret','dijambret',
    'kdrt','aniaya','dianiaya','menganiaya','penganiayaan','keroyok','dikeroyok','pengeroyokan','bacok','dibacok','pembacokan','tembak','ditembak','penembakan','perkosa','diperkosa','pemerkosaan','leceh','dilecehkan','pelecehan','tipu','ditipu','menipu','penipuan','penipu','mayat','jasad','mutilasi','tawuran'
  ],
  korupsi_kpk: [
    'korupsi','kpk','ott','kejagung','kejaksaan','kejati','kejari','koruptor','suap','menyuap','disuap','gratifikasi','pungli','tersangka','dakwaan','didakwa','vonis','divonis','sidang korupsi','kasus korupsi','operasi tangkap tangan','tangkap tangan','sita aset','korupsi timah','korupsi pertamina','korupsi bansos','korupsi dana desa','komisi pemberantasan korupsi','tipikor'
  ],
};

Object.assign(TOPIC_FILTERS, {
  pendidikan: ['guru','honorer','pppk','murid','siswa','pelajar','sekolah','madrasah','pesantren','kurikulum','spmb','ppdb','zonasi','tka','ujian','mahasiswa','kampus','kuliah','ukt','rektor','dosen','universitas','beasiswa','kip kuliah','perundungan','bullying','kemendikdasmen','mendikdasmen','kemdiktisaintek','pendidikan'],
  ekonomi_rakyat: ['harga','beras','cabai','minyak goreng','sembako','pangan','bbm','pertalite','solar','lpg','elpiji','listrik','tarif','bpjs','phk','di-phk','pengangguran','pesangon','ump','umr','upah','gaji','buruh','pekerja','pajak','ppn','daya beli','kelas menengah','inflasi','rupiah','utang','pinjol','bansos','blt','subsidi'],
  dpr: ['dpr','dpr ri','anggota dewan','wakil rakyat','legislator','komisi','paripurna','baleg','fraksi','ruu','revisi uu','undang-undang','mkd','reses','tunjangan dewan','hak angket','interpelasi','senayan'],
  program_pemerintah: ['mbg','makan bergizi','makan gratis','bgn','badan gizi','sppg','dapur mbg','danantara','koperasi merah putih','koperasi desa merah putih','kopdes','sekolah rakyat','cek kesehatan gratis','ckg','3 juta rumah','rumah subsidi','swasembada','food estate','lumbung pangan','hilirisasi','program prioritas','asta cita'],
});

// Kata yang membuat judul DIBUANG dari topik tertentu
const TOPIC_EXCLUDE = {
  pendidikan: ['sepak bola','sepakbola','liga','timnas'],
  ekonomi_rakyat: ['saham','ihsg','kripto','bitcoin'],
};

const TOPIC_META = {
  jakarta: { title: 'Jakarta', icon: '🏙️' },
  nasional: { title: 'Berita Nasional', icon: '📰' },
  bencana: { title: 'Bencana Terkini', icon: '🌋' },
  pdip: { title: 'PDI Perjuangan', icon: '🐂' },
  megawati: { title: 'Megawati Soekarnoputri', icon: '👩‍🦳' },
  puan: { title: 'Puan Maharani', icon: '👩‍💼' },
  kritik_publik: { title: 'Kritik Publik', icon: '📢' },
  dedi_mulyadi: { title: 'Dedi Mulyadi / KDM', icon: '🌾' },
  keluarga_jokowi: { title: 'Keluarga Jokowi', icon: '👨‍👩‍👧‍👦' },
  sosial: { title: 'Sosial & Viral', icon: '💬' },
  kriminal: { title: 'Kriminal', icon: '🦹' },
  korupsi_kpk: { title: 'Berita Korupsi', icon: '💰' },
  pendidikan: { title: 'Dunia Pendidikan', icon: '🎓' },
  ekonomi_rakyat: { title: 'Ekonomi Rakyat', icon: '🛒' },
  dpr: { title: 'DPR', icon: '🪑' },
  program_pemerintah: { title: 'Program Pemerintah', icon: '🍱' },
};

const TOPIC_ORDER = ['jakarta','nasional','bencana','pdip','megawati','puan','kritik_publik','dedi_mulyadi','keluarga_jokowi','sosial','kriminal','korupsi_kpk','pendidikan','ekonomi_rakyat','dpr','program_pemerintah'];

const SPORT_BLACKLIST = [
  'motogp','moto gp','pebalap','pembalap','formula 1','f1',
  'liga 1','liga inggris','premier league','serie a','la liga','persib','persija','arema','persebaya',
  'piala dunia','piala asia','timnas','sepak bola','sepakbola','bulutangkis','badminton','bwf','tenis','bola voli','voli putri',
  'marc marquez','valentino rossi','pecco bagnaia','jack miller'
];

// 'palestina', 'israel' & 'inggris' sengaja dihapus: sering muncul di berita demo/kritik domestik.
const FOREIGN_BLACKLIST = [
  'singapura','malaysia','thailand','filipina','vietnam','kamboja','myanmar','laos','brunei',
  'china','tiongkok','amerika serikat','britania raya','australia','jepang','korea selatan','korea utara',
  'rusia','ukraina','iran','irak','suriah','turki','qatar','arab saudi','uni emirat arab','uea',
  // kota & tokoh asing yang sering muncul di judul
  'as','amerika','manila','washington','beijing','moskow','tokyo','seoul','bangkok','kuala lumpur','canberra','tel aviv','teheran',
  'trump','biden','putin','xi jinping','netanyahu','zelensky','marcos','anwar ibrahim'
];

// Kritik Publik, lapis 2: judul harus menyebut PELAKU dari publik ATAU SASARAN pemerintah
const KRITIK_PELAKU_SASARAN = [
  // pelaku dari publik
  'warga','masyarakat','rakyat','publik','netizen','warganet','massa','demonstran','pengunjuk rasa','peserta aksi','ormas','umat','mahasiswa','bem','bem si','buruh','pekerja','ojol','petani','nelayan',
  'guru','honorer','emak-emak','ibu-ibu','aktivis','lsm','koalisi','masyarakat sipil','serikat','pengamat','pakar','akademisi','ekonom',
  'ylbhi','lbh','kontras','icw','amnesty','walhi','aji','safenet','komnas ham','ombudsman','lokataru','greenpeace','imparsial','kpai','ylki',
  // sasaran pemerintah
  'pemerintah','pemprov','pemkot','pemkab','pemda','presiden','prabowo','gibran','wapres','istana','menteri','kementerian',
  'dpr','dprd','dewan','wakil rakyat','pejabat','gubernur','bupati','wali kota','walikota','kebijakan','regulasi','ruu','uu','perpres',
  'perda','aparat','polisi','polri','tni','kapolri','kejaksaan','kejagung','kpk','bumn','danantara','mbg','anggaran','apbn','apbd',
  'pajak','kenaikan','tarif','iuran','ump','umr','upah','proyek','program'
];

// Penanda berita dalam negeri: judul dengan nama asing tetap lolos kalau juga menyebut ini
const DOMESTIC_MARKERS = ['indonesia','ri','wni','kbri','jakarta','prabowo','jokowi','gibran','dpr','mpr','kemlu','istana'];

const MEGAWATI_ATLET = ['voli','volley','pevoli','hangestri','red sparks','megatron','proliga','timnas voli','atlet voli','voli putri'];

// ---------- Pencocokan per kata utuh ----------
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function buildMatcher(keywords) {
  const parts = [...new Set(keywords.map(k => k.trim().toLowerCase()).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex);
  if (!parts.length) return null;
  return new RegExp(`(?:^|[^a-z0-9])(?:${parts.join('|')})(?=$|[^a-z0-9])`);
}

const TOPIC_MATCHERS = Object.fromEntries(Object.entries(TOPIC_FILTERS).map(([id, kws]) => [id, buildMatcher(kws)]));
const SPORT_MATCHER = buildMatcher(SPORT_BLACKLIST);
const FOREIGN_MATCHER = buildMatcher(FOREIGN_BLACKLIST);
const KRITIK_PELAKU_SASARAN_MATCHER = buildMatcher(KRITIK_PELAKU_SASARAN);
const DOMESTIC_MATCHER = buildMatcher(DOMESTIC_MARKERS);
const MEGAWATI_ATLET_MATCHER = buildMatcher(MEGAWATI_ATLET);
const EXCLUDE_MATCHERS = Object.fromEntries(Object.entries(TOPIC_EXCLUDE).map(([id, kws]) => [id, buildMatcher(kws)]));

// ---------- Helpers ----------
function formatTimeAgo(minutes) {
  if (minutes < 60) return `${minutes}m lalu`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}j lalu`;
  return `${Math.floor(minutes / 1440)}h lalu`;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseRSS(xml) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const itemXml = match[1];
    const getTag = (tag) => {
      const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
      const m = itemXml.match(r);
      return m ? decodeEntities(m[1].trim().replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')) : '';
    };
    // <source url="https://www.kompas.com">Kompas.com</source> -> domain media asli
    const sourceUrl = (itemXml.match(/<source[^>]*\burl="([^"]+)"/i) || [])[1] || '';
    let domain = '';
    try { domain = new URL(sourceUrl).hostname.replace(/^www\./, ''); } catch {}
    items.push({ titleFull: getTag('title'), linkRaw: getTag('link'), pubDateStr: getTag('pubDate'), source: getTag('source'), domain });
  }
  return items;
}

// ---------- Clustering ----------
const STOPWORDS = new Set(['dan','di','yang','untuk','dari','dengan','pada','ke','ini','itu','adalah','akan','bisa','jadi','soal','tentang','dalam','secara','oleh','sebagai','saat','tengah','juga','sudah','telah','buka','ada','jika','atau','para','sebuah','tersebut','agar','hingga','bahwa','karena','kepada','namun','tetapi']);
const YEAR_REGEX = /\b20\d{2}\b/;

function normalizeWords(title) {
  return title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOPWORDS.has(w));
}
function jaccardSimilarity(a, b) {
  const aW = new Set(normalizeWords(a)), bW = new Set(normalizeWords(b));
  if (!aW.size || !bW.size) return 0;
  let inter = 0;
  for (const w of aW) if (bW.has(w)) inter++;
  const union = aW.size + bW.size - inter;
  return union === 0 ? 0 : inter / union;
}
function clusterHeadlines(headlines, topicId, threshold = 0.38) {
  const clusters = [];
  const sorted = [...headlines].sort((a, b) => a.minutesAgo - b.minutesAgo);
  for (const h of sorted) {
    let found = false;
    for (const cluster of clusters) {
      const rep = cluster[0];
      const sim = jaccardSimilarity(h.title, rep.title);
      const sameYear = YEAR_REGEX.test(h.title) && YEAR_REGEX.test(rep.title);
      if (sim >= threshold || (sim >= 0.28 && sameYear)) {
        cluster.push(h);
        cluster.sort((a, b) => a.minutesAgo - b.minutesAgo);
        found = true;
        break;
      }
    }
    if (!found) clusters.push([h]);
  }
  return clusters.map((cluster, idx) => {
    const main = cluster[0];
    return {
      id: `${topicId}-cluster-${idx}`,
      isCluster: cluster.length > 1,
      count: cluster.length,
      title: main.title,
      mainUrl: main.url,
      time: main.time,
      minutesAgo: main.minutesAgo,
      sources: [...new Set(cluster.map(c => c.source))],
      headlines: cluster,
    };
  });
}

// ---------- Fetch ----------
// ---------- Antrian: batasi jumlah request bersamaan ----------
let active = 0;
const waiting = [];
async function limited(fn) {
  if (active >= MAX_PARALLEL) await new Promise(r => waiting.push(r));
  active++;
  try { return await fn(); }
  finally { active--; const next = waiting.shift(); if (next) next(); }
}

async function getRss(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/rss+xml, application/xml;q=0.9, */*;q=0.8', 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8' },
    cache: 'no-store', // jangan simpan jawaban Google di cache Next (termasuk jawaban "diblokir")
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false, reason: `HTTP ${res.status}`, items: [] };
  // Google kadang membalas 200 tapi isinya halaman blokir/consent (HTML), bukan RSS
  if (!/<rss[\s>]|<channel[\s>]/i.test(text)) {
    return { ok: false, reason: 'bukan RSS (kemungkinan diblokir): ' + text.slice(0, 120).replace(/\s+/g, ' '), items: [] };
  }
  return { ok: true, items: parseRSS(text) };
}

// Cadangan kalau Google gagal: Bing News RSS
function bingUrl(q, hours) {
  const clean = q.replace(/\s+OR\s+/g, ' OR ');
  const interval = hours <= 6 ? '7' : '8'; // 7 = 1 jam terakhir.. dipakai longgar, nanti disaring jam terbit
  return `https://www.bing.com/news/search?q=${encodeURIComponent(clean)}&format=rss&cc=ID&setlang=id&qft=${encodeURIComponent(`interval="${interval}"`)}`;
}
function unwrapBing(items) {
  return items.map(it => {
    let link = it.linkRaw;
    try {
      const u = new URL(link);
      const real = u.searchParams.get('url');
      if (real) link = real;
    } catch {}
    let domain = it.domain;
    if (!domain) { try { domain = new URL(link).hostname.replace(/^www\./, ''); } catch {} }
    return { ...it, linkRaw: link, domain, source: it.source || domain || 'Bing News' };
  });
}

async function fetchSingleQuery(q, hours) {
  return limited(async () => {
    const isFeed = q.startsWith('FEED:');
    const googleUrl = isFeed
      ? q.slice(5)
      : `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:${hours + QUERY_EXTRA_HOURS}h`)}&hl=id&gl=ID&ceid=ID:id`;
    let g;
    try { g = await getRss(googleUrl); }
    catch (e) { g = { ok: false, reason: e?.name === 'TimeoutError' ? 'timeout' : String(e?.message || e), items: [] }; }
    if (g.ok && g.items.length) return { ...g, via: 'google' };
    if (isFeed) return { ...g, via: 'google' };

    // Google gagal / kosong -> coba Bing
    try {
      const b = await getRss(bingUrl(q, hours));
      if (b.ok && b.items.length) return { ok: true, items: unwrapBing(b.items), via: 'bing', googleReason: g.reason || 'kosong' };
      return { ok: g.ok, reason: g.reason || b.reason, items: g.items, via: 'google' };
    } catch (e) {
      return { ok: g.ok, reason: g.reason || String(e?.message || e), items: g.items, via: 'google' };
    }
  });
}

async function fetchTopic(topicId, hours) {
  const queries = TOPIC_QUERIES[topicId] || [topicId];
  const results = await Promise.all(queries.map(q => fetchSingleQuery(q, hours)));

  const failed = results.filter(r => !r.ok);
  const perQuery = results.map((r, i) => ({ q: queries[i].slice(0, 50), ok: r.ok, n: r.items.length, via: r.via, reason: r.reason || r.googleReason || '' }));
  const allRaw = results.flatMap(r => r.items);

  const maxMinutes = hours * 60 + GRACE_MINUTES;
  const matcher = TOPIC_MATCHERS[topicId];
  const seen = new Set();
  const items = [];
  const debug = { mentah: allRaw.length, lewatWaktu: 0, duplikat: 0, gagalKeyword: 0, blacklist: 0, perQuery };

  for (let i = 0; i < allRaw.length; i++) {
    const { titleFull, linkRaw, pubDateStr, source, domain } = allRaw[i];

    const pubDate = new Date(pubDateStr);
    if (isNaN(pubDate.getTime())) continue;
    const minutesAgo = Math.max(0, Math.floor((Date.now() - pubDate.getTime()) / 60000));
    if (minutesAgo > maxMinutes) { debug.lewatWaktu++; continue; }

    const cleanTitle = (titleFull.split(' - ')[0] || titleFull).trim();
    if (!cleanTitle) continue;

    const t = cleanTitle.toLowerCase();
    if (seen.has(t)) { debug.duplikat++; continue; }
    seen.add(t);

    if (matcher && !matcher.test(t)) { debug.gagalKeyword++; continue; }

    if (topicId === 'kritik_publik') {
      if (SPORT_MATCHER.test(t)) { debug.blacklist++; continue; }
      if (FOREIGN_MATCHER.test(t) && !DOMESTIC_MATCHER.test(t)) { debug.blacklist++; continue; }
      if (!KRITIK_PELAKU_SASARAN_MATCHER.test(t)) { debug.gagalKeyword++; continue; }
    }
    if (topicId === 'megawati' && MEGAWATI_ATLET_MATCHER.test(t)) { debug.blacklist++; continue; }
    if (EXCLUDE_MATCHERS[topicId]?.test(t)) { debug.blacklist++; continue; }

    const url = linkRaw.replace(/&amp;/g, '&');
    items.push({
      id: `${topicId}-${i}`,
      source: (source || 'Google News').slice(0, 30),
      domain,
      time: formatTimeAgo(minutesAgo),
      minutesAgo,
      title: cleanTitle,
      url,
      link: url,
    });
  }

  items.sort((a, b) => a.minutesAgo - b.minutesAgo);

  return {
    items: items.slice(0, MAX_PER_TOPIC),
    totalQueries: queries.length,
    failedQueries: failed.length,
    failReasons: [...new Set(failed.map(f => f.reason))],
    debug,
  };
}

// ---------- Handler ----------
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const filterRaw = searchParams.get('filter') || '3 Jam';
    const showDebug = searchParams.get('debug') === '1';

    let hours = 3;
    if (filterRaw.includes('24')) hours = 24;
    else if (filterRaw.includes('6')) hours = 6;

    const topics = await Promise.all(TOPIC_ORDER.map(async (id) => {
      const { items, totalQueries, failedQueries, failReasons, debug } = await fetchTopic(id, hours);
      const clusters = clusterHeadlines(items, id);
      return {
        id,
        title: TOPIC_META[id].title,
        icon: TOPIC_META[id].icon,
        volume: `${items.length} berita • ${clusters.length} isu`,
        lastUpdate: `dalam ${hours} jam`,
        headlines: items,
        clusters,
        error: failedQueries === totalQueries,          // semua query gagal
        partialError: failedQueries > 0 && failedQueries < totalQueries,
        failReasons,
        ...(showDebug ? { debug } : {}),
      };
    }));

    // Hasil yang kosong/gagal jangan disimpan di cache CDN, supaya refresh berikutnya langsung coba lagi
    const totalBerita = topics.reduce((n, t) => n + t.headlines.length, 0);
    const topikGagal = topics.filter(t => t.error).length;
    const hasilJelek = totalBerita === 0 || topikGagal >= topics.length / 2;
    const cacheHeader = (showDebug || hasilJelek)
      ? 'no-store'
      : `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`;

    return NextResponse.json(
      { success: true, filter: filterRaw, hours, lastSync: new Date().toISOString(), totalBerita, topics },
      { status: 200, headers: { 'Cache-Control': cacheHeader } }
    );
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e), topics: [] },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
