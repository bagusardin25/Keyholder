# FRONTEND_PLAN — Keyholder

> P5 · 20 Des 2026 · route ui-ux-promax: **Create** · stack: Next.js 16 App Router + Tailwind 4 (apps/web) · data: output analyzer nyata (rekaman + live API)

## 1. Kontrak antarmuka

| Item | Isi |
|---|---|
| Pengguna & situasi | Juri hackathon (kunjungan 2 menit, sering dari ponsel); integrator DeFi sebelum memakai kontrak orang lain; tim protokol sebelum upgrade. |
| Tugas utama | Tempel contract ID → tahu dalam satu kalimat: **bisakah kodenya berubah, oleh siapa, dengan berapa kunci, dan apakah ada jeda waktu.** |
| Aksi utama | Tombol **Inspect** (input contract ID). Aksi kedua: chip contoh "Try a real contract". |
| Sinyal kepercayaan | Nomor ledger di setiap laporan, tautan bukti di setiap baris (StellarExpert, Horizon, sumber host), label sumber data (Live / Recorded / Demo fixture), tidak ada skor tunggal. |
| Route | `/` Inspect · `/contract/[network]/[id]` detail · `/fixtures` · `/diff` · `/report` |
| State | empty (contoh), loading (skeleton per kartu), error (ID tidak valid / tidak ditemukan / RPC down + aksi pulih), success, recorded (banner), not-deployed-yet (fixture P6) |
| Viewport | 375–390 px s/d 1440 px; tabel jadi daftar bertumpuk di < 640 px |
| A11y | AA kontras (sudah dicek, §4), fokus terlihat, navigasi keyboard penuh, label input, `prefers-reduced-motion`, status tidak hanya warna (glyph + teks) |
| Bukti selesai | typecheck + build hijau, screenshot 1440 & 390 untuk tiap layar, konsol bersih |

## 2. Arah visual

> **Revisi G3 #1 (21 Des):** user: "tapi ini masih belum terlihat seperti website web3" → user memilih **Dark on-chain explorer**, tanpa wallet. Arah "dokumen registri" terang di bawah ini diganti; motif custody line, aturan bukti, dan larangan skor tetap.

**Tiga atribut (baru):** *precise · on-chain · calm.*

**Konsep (baru):** explorer on-chain gelap. Latar hampir hitam (`#0B0C0F`), kartu satu tingkat lebih terang, **satu aksen emas** (kunci), data mono yang menonjol, dan eyebrow mono huruf kapital. Satu-satunya gradien adalah cahaya hangat tipis di atas lipatan halaman. Tidak ada glassmorphism, grid latar, atau neon multi-warna.

**Elemen web3 yang ditambahkan (semuanya data nyata):**
- **Pill ledger live** di header (≥768 px): `● mainnet · ledger N · p30`, dibaca lewat `GET /api/ledger` (Soroban RPC publik dengan fallback, polling 8 detik saat tab terlihat) dan bertaut ke ledger itu di StellarExpert. Bila RPC gagal, nilai terakhir dipertahankan; tanpa nilai, pill menulis "RPC unreachable".
- **Orbit kunci** di hero (desktop ≥1024 px): kunci di tengah, para signer di orbit luar. Titik emas = jumlah signer yang dibutuhkan, diambil dari laporan contoh yang direkam (Reflector: 4 dari 7), dengan keterangan dan nomor ledger rekaman. Berputar pelan, dimatikan oleh `prefers-reduced-motion`.
- **Custody line berpendar**: penghubung emas dan node "who signs" dengan glow emas.
- Tombol utama emas dengan teks gelap; chip contoh berbentuk pill; batang Report berwarna emas; banner info netral (latar `raised`, ikon emas).

**Revisi G3 #2 (21 Des, "improve lagi"):**
- **Identicon** (`components/identicon.tsx`): pola 5×5 cermin yang deterministik dari strkey; kontrak (C…) = kotak membulat, akun (G…) = lingkaran. Dipakai di kepala laporan (46 px), chip contoh, tabel Report, node alamat di custody line, pemegang peran, daftar signer, dan alamat lain di storage. Kunci yang sama punya gambar yang sama di semua tempat. Dekoratif; alamat teks selalu ditampilkan.
- **Detak ledger**: nomor ledger di pill berkedip emas 1,4 detik setiap ledger baru.
- **Kartu CLI** di beranda: potongan asli `pnpm keyholder inspect` (mainnet ledger 66,112,767, dilabel "excerpt · lines shortened") + perintah `keyholder diff` untuk CI (exit 1 saat pelanggaran policy).
- **Favicon** `app/icon.svg` (kunci emas di latar gelap).
- **Header ponsel**: di bawah 430 px nama "Keyholder" hanya untuk screen reader dan padding menu dipersempit, sehingga keempat menu muat di 375 px.

**Revisi G3 #3 (22 Des, referensi 3D/scroll web3: Hatom, Totem, Daoism Systems, dll.):**
- **Pola yang diambil:** Hatom → satu objek bercahaya yang tetap di tengah cerita, chip fase ("READ 01 / 03") dan titik chapter; Totem → objek yang bisa di-drag di tengah kabut cahaya. **Tidak diambil:** layar "click to enter"/loader, audio, lanskap/karakter dekoratif. Juri tetap melihat judul, form Inspect, dan contoh nyata tanpa menunggu atau mengklik.
- **Stack:** Three.js 0.188 (dimuat lazy di chunk sendiri, ±146 KB gzip, setelah hydration) + GSAP 3.15 ScrollTrigger + Lenis 1.3 (hanya di beranda; halaman alat tetap scroll native).
- **Kunci 3D** (`components/scene/key-scene.ts`): kunci emas metalik dari gambar `KeyholderMark` (grid 24 unit), sangkar Wasm (ikosahedron wireframe), kabut emas, debu ledger. Satu kanvas WebGL `fixed` di belakang konten; objek mengikuti elemen "stage" di DOM (`SceneStage`), jadi tata letak tetap di CSS.
- **Semua node = fakta dari laporan rekaman Reflector** (`lib/scene-data.ts`): hero = 7 signer, 4 emas (dibutuhkan) + 3 cincin; Read 01 = 23 fungsi ekspor di satu kulit bola, 5 privileged (putih), `update_contract()` emas dengan label `→ update_current_contract_wasm`; Read 02 = pemegang `admin · GC2M…6RFA` → 7 signer, pulsa tanda tangan mengalir ke kunci; Read 03 = 6 garis standar SDF berwarna + glyph status (✓ ✗ ? –).
- **Bagian "How Keyholder reads a contract"** jadi scroll story (`components/scroll-story.tsx`): teks kiri, stage sticky kanan (desktop); di ponsel stage menempel di atas dan kartu Read lewat di atasnya (bg surface/85 + blur).
- **Interaksi:** drag horizontal memutar objek (touch-action pan-y, scroll vertikal tetap jalan), parallax kecil mengikuti pointer (hanya pointer halus), tombol titik chapter (24 px, bisa keyboard, fokus emas) melompat ke tiap Read.
- **Fallback & a11y:** kanvas `aria-hidden` (fakta yang sama ada di teks). Tanpa WebGL: SVG `OrbitKeys` tetap dan Three.js tidak diunduh. `prefers-reduced-motion`: tanpa Lenis, tanpa rotasi/pulsa, perpindahan chapter instan. Teks chapter tidak aktif diredupkan ke 75% (ink-2 → 5,50:1, lolos AA; 40% gagal 2,31:1). Label scene di atas node emas terburuk: semua ≥4,67:1.
- **Dicek (22 Des):** 1440×900, 768×1024, 375×812, reduced-motion, tanpa WebGL; HUD tiap Read benar; tidak ada overflow horizontal; navigasi ke detail dan kembali membuang/membuat ulang kanvas tanpa error; typecheck + test + build hijau.

**Revisi G3 #4 (22–23 Des, user: "cek semuanya" untuk 8 situs + 3 galeri):**

Semua referensi dibuka di browser pada 22 Des. Dua situs sudah offline; itu dicatat, bukan ditebak.

| Referensi | Status saat dicek | Pola yang dilihat | Diambil di revisi ini | Tidak diambil |
|---|---|---|---|---|
| Hatom | live | objek di tengah sepanjang cerita, chip PHASE, titik chapter, kamera mengorbit | kunci 3D kembali di bagian penutup (stage `outro`), jadi objek menemani sampai akhir halaman | loader "click to enter", audio, lanskap |
| Daoism Systems | live | penggaris progress scroll di atas, chip section "02 • Services", tanda + di tepi, tipografi raksasa | garis progress emas di bawah header, rail section di tepi kanan + nama section vertikal di tepi kiri, bingkai viewfinder di stage | gerbang "enter with sound", aberasi kromatik, judul menimpa objek |
| Totem | live | grain film, satu objek gelap dengan satu cahaya, garis pandu tipis | grain statis di lapisan scene (di belakang kartu) | karakter, roadmap |
| American Bitcoin | live | judul yang terisi huruf demi huruf saat scroll, ticker live di header, tab LAYER 1/2/3 | `ScrollFill`: kalimat "Why" dan judul penutup terisi kata demi kata | tema terang, tur fasilitas 3D |
| Tenbin Labs | live | daftar aset yang menggerakkan visual + kartu data, angka besar dengan label mono | chip contoh menggerakkan orbit hero; band angka dari sampel rekaman | hero halftone yang mengecil |
| HAPE | live | karakter layar penuh, "press to switch" mengganti mode, HUD bawah | "switch" = orbit per kontrak, termasuk keadaan sangkar tersegel; petunjuk "drag to turn" di sudut stage | loader, pergantian warna tema |
| Fluffy HUGS | **offline** (`nft.fluffyhugs.io` tidak resolve, `fluffyhugs.io` 404) | tidak bisa dilihat | tidak ada | n/a |
| ChainZoku | **offline** (domain tidak resolve); dilihat dari arsip Awwwards SOTD 20 Feb 2023 | nav pill dengan item aktif, indeks section di sisi, palet 2 warna | indeks section di sisi (rail) | gaya anime, video |
| Awwwards Web3 | URL menampilkan daftar nominee umum | hero satu objek (kristal, partikel) | menguatkan arah satu objek, tidak ada pola baru | n/a |
| Lapa Ninja Web3 (hal. 2) | live | SEDA: baris angka di bawah hero; Fleek: diagram blueprint dengan callout mono | band angka; garis callout | ilustrasi berwarna, gradien |
| Lapa Ninja 3D | live | Sutéra: objek 3D dengan garis penunjuk ke label; Matteron: satu objek + teks | garis penunjuk dari node ke label di scene | n/a |

Yang berubah di beranda (semua angka dari laporan rekaman, tidak ada yang dikarang):
- **Orbit per kontrak** (`components/hero-examples.tsx`, `lib/scene-data.ts` → `heroExampleFrom`): menunjuk atau memfokus chip contoh mengubah orbit hero menjadi pemegang peran utama kontrak itu dan mengganti caption. `keys` = n signer, m emas (Reflector 4 dari 7, Soroswap factory 2 dari 3); `locked` = signer berongga (Blend pool); `contract` = satu node putih (USDC, KALE); `none` = orbit kosong (router, backstop). Bila `codeCanChange = no`, sangkar Wasm menutup dan pulsa tanda tangan berhenti. Chip tetap tautan biasa; tanpa WebGL chip tidak mengubah apa pun dan caption tetap contoh dasar.
- **Band "Why read the keys"** (`#why`): satu kalimat yang terisi saat scroll + 4 angka dari `buildEcosystemReport()` (7 dibaca, 1 kodenya bisa diganti, 2 dipegang beberapa kunci, 1 di akun terkunci), dilabel "preview sample", tautan ke Report.
- **Rail halaman** (`components/page-rail.tsx`, ≥1280 px): 6 tick section di tepi kanan (tautan, `aria-current="location"`, label saat hover/fokus), nama section vertikal di tepi kiri, garis progress emas di bawah header (semua lebar layar).
- **Bagian penutup** (`#start`, `components/outro.tsx`): stage `outro` + judul "Read the keys before you trust the code." + tombol "Inspect a contract" (kembali ke atas dan memfokus input) + tautan ke Report.
- **Scene** (`scene/key-scene.ts`, `scene-bus.ts`): 12 node signer dialokasikan sekali dan dianimasikan (ada/tidak, emas, solid); prioritas stage `outro` > `story` > `hero`; garis penunjuk pada label di samping node; label menjauh dari rail.
- **Lain-lain:** h1 hero 66 px di desktop, bingkai viewfinder (`@utility viewfinder`), `Reveal` untuk band angka dan bagian CLI, judul section 44 px.

A11y dan fallback: teks `ScrollFill` adalah teks biasa, terang penuh tanpa JS dan dengan reduced-motion; nada redupnya `#636977` di `#0B0C0F` = 3,56:1 (lolos AA teks besar, hanya dipakai ≥28 px semibold). `Reveal` hanya menyembunyikan konten setelah hydration dan bila mulai di bawah lipatan. Reduced-motion: tanpa Lenis, tanpa transisi, orbit berpindah seketika.

Dicek (23 Des): 1440×900, 1280×800, 768×1024, 375×812 tanpa overflow horizontal; 4 jenis orbit lewat hover chip; reduced-motion dan tanpa-WebGL (lewat navigasi dalam aplikasi dengan `matchMedia`/`getContext` ditimpa); klik tick rail → `#reads`; tombol penutup memfokus input; typecheck + 14 test + build hijau.

**Revisi G3 #5 (22 Des, pendalaman kualitas 3D, shader, koreografi kamera & HUD dari audit langsung 8 situs + 3 galeri):**

Setelah mengaudit langsung ke-11 referensi (Hatom, Daoism Systems, Totem, American Bitcoin, Tenbin Labs, HAPE, Fluffy HUGS [offline], ChainZoku [offline], Awwwards Web3, Lapa Ninja Web3 hal. 2, Lapa Ninja 3D) dan membandingkannya dengan tampilan lokal Keyholder, ditemukan celah utama pada material 3D yang masih datar, kamera yang statis antar Read, label Read 01 yang menembus viewfinder serta ghosting saat transisi, jeda vertikal antar Read, dan kliping HUD Read 03 di bawah navbar. Perbaikan yang diterapkan (tetap tanpa loader/audio/skor/data fiktif):

- **Kunci 3D berbevel mesin + dark-studio PBR rig** (`components/scene/key-scene.ts`): lingkungan studio gelap kustom (PMREM dengan softbox sampanye-emas + rim slate dingin + kicker amber) + 3-point lighting nyata (`DirectionalLight` kunci & rim + `PointLight` bounce) menggantikan `RoomEnvironment` datar; bow berbevel dengan inner chamfer gunmetal, pin inti berpendar, kerah oktagonal, poros bersegi delapan, dan gigi kunci `ExtrudeGeometry` berbevel.
- **Shader volumetrik & sangkar Wasm Fresnel ganda**: kabut asap GLSL prosedural (FBM) menggantikan sprite gradien 2D; sangkar Wasm memadukan shader Fresnel rim + `EdgesGeometry` tipis dan cincin meridian astrolabe bergaris derajat (Daoism / Sentient Foundation).
- **Morph fisik saat hover chip** (`key-scene.ts`, `hero-examples.tsx`): menunjuk kontrak `fixed code` (Blend v2, USDC, KALE, Soroswap) kini mengubah material kunci ke perunggu-titanium gelap, merapatkan & mendinginkan sangkar Fresnel, memadamkan pulsa tanda tangan, menyalakan viewfinder menjadi emas, dan memperbarui HUD pojok (`4/7 KEYS · CAN CHANGE` / `LOCKED · SEALED · FIXED CODE` / `CONTRACT` / `NO HOLDER`).
- **Koreografi kamera 5-pose & kurva 3D custody**: tiap babak punya sudut dan jarak kamera sendiri (`Hero` 3/4 → `Read 01` low 3/4 ke sangkar Wasm yang melebar → `Read 02` elevated orbital 3/4 memperlihatkan rantai 2-hop signer → admin → kunci → `Read 03` pullback dengan halo kepatuhan SDF 6-segmen berwarna → `Outro` pullback astrolabe lebar). Semua garis custody digambar sebagai kurva Bézier 3D dengan pulsa cahaya meluncur di sepanjang busurnya; drag mendukung sumbu X + tilt Y pegas (mouse; sentuh tetap `pan-y`).
- **Perbaikan scroll story & HUD taktis** (`scroll-story.tsx`, `contract-form.tsx`, `custody-line.tsx`, `globals.css`, `page.tsx`): Read 01 langsung aktif saat `#reads` masuk (tanpa jeda kosong); rel progres emas vertikal di sisi kiri kartu Read; pemicu pindah chapter di garis baca tengah (`top 54%`) dan tinggi sticky disesuaikan (`min(560px, calc(100vh-124px))` + `lg:pb-14`) agar HUD Read 03 selalu bebas dari navbar; label 3D dibatasi dalam kotak viewfinder dengan garis penunjuk Sutéra + titik jangkar dan `smoothstep` ketat (nol ghosting); pemilih jaringan `Mainnet | Testnet` bergaya segmented monospace; panduan hairline 3 kolom + tanda `+` crosshair di pemisah section; glint halus di konektor `CustodyLine`.
- **Dicek (22 Des):** 1440×900, 1280×800, 768×1024, 375×812 (nol overflow horizontal, `main.x === 0` saat scroll horizontal); hover chip morph, drag 3D, Read 01–03 (nol ghosting, label di dalam viewfinder, HUD bebas navbar), navigasi `/` → detail live → `/` dengan 0 error konsol; `pnpm typecheck` + 14 unit test + `pnpm build` hijau.

**Konsep lama (sebelum revisi #1):** "akta kepemilikan kunci". Keyholder terasa seperti dokumen registri yang bisa diaudit, bukan dashboard kripto. Latar kertas hangat, tinta gelap, satu aksen biru tinta, garis rambut (hairline) sebagai pemisah, dan setiap fakta punya rujukan seperti catatan kaki.

**Motif / aturan komposisi: _custody line_.** Setiap jalur kuasa digambar sebagai satu garis tipis berhenti-henti dari kiri ke kanan: `fungsi → host call → pemegang → penanda tangan`. Contoh: `update_contract() → update_current_contract_wasm → GC2M…6RFA → 4 of 7 keys`. Motif ini menjelaskan cara kerja analisis dalam satu pandangan, dan dipakai ulang di Detail, Fixtures, dan Diff (garis baru = hijau/merah).

**Ditolak (dan alasannya):**
- Rekomendasi korpus "Bitcoin DeFi dark + glow + glassmorphism" → bertentangan dengan taste profile (hindari navy-neon) dan sama dengan puluhan entri web3 lain di field ini.
- Skor/rosette risiko ala dashboard rating → PRD Won't: tidak ada vonis safe/unsafe.
- Gradien, grid latar, emoji ikon, tiga kartu fitur identik.

**Tipografi**
| Peran | Font | Pakai untuk |
|---|---|---|
| Kalimat temuan (headline) | **Geist** display (600, tracking −0.02 s/d −0.035em; sejak revisi #1, menggantikan Newsreader) | judul halaman, satu kalimat ringkasan di atas Powers card |
| UI & teks | **Geist** (400/500/600) | navigasi, label, paragraf, tabel |
| Data | **Geist Mono** (400/500) | contract ID, alamat, hash, nama fungsi, nomor ledger |

Skala: 12 / 13 / 14 / 16 / 20 / 28 / 40 px. Line-height teks 1.55, data 1.4. Angka tabular (`tabular-nums`).

**Ikon:** lucide-react, stroke 1.5, 16 px. Tidak ada emoji.

**Densitas:** sedang; kartu tanpa bayangan berat (border hairline + radius 10 px). Lebar konten maks 1120 px.

## 3. Referensi (ambil apa, jangan ambil apa)

| Referensi | Ambil | Jangan ambil |
|---|---|---|
| [L2BEAT](https://l2beat.com/scaling/summary) (bagian *Permissions* tiap proyek) | pola daftar aktor → kuasa → threshold multisig → delay; fakta per proyek dengan sumber | risk rosette/skor berwarna, kepadatan halaman yang sangat panjang |
| [Stripe Docs](https://docs.stripe.com/api) | dua kolom fakta + kode, chip kode inline, tipografi tenang | sidebar navigasi berlapis |
| [Linear](https://linear.app) | presisi spasi, hairline, status kecil glyph+teks | gelap penuh, animasi hero besar |
| [GOV.UK Design System](https://design-system.service.gov.uk/components/tag/) | tag status yang jelas dengan teks, bahasa lugas, pola error summary | gaya visual pemerintah |
| [Our World in Data](https://ourworldindata.org) | grafik batang terkendali dengan sumber dan tanggal di setiap grafik (Report) | grafik interaktif berat |
| [Etherscan — Contract tab](https://etherscan.io) | arsitektur informasi "code / read / verified source" | kekacauan iklan, kepadatan tanpa hierarki |

## 4. Token

**Token aktif (revisi #1, gelap; contrast_check.py, run 21 Des, semua lolos AA):** `paper #0B0C0F` · `surface #121419` · `raised #181B21` · `ink #ECEDF0` (16.71:1 paper) · `ink-2 #A6ABB5` (8.00:1 surface) · `ink-3 #8B919C` (5.82:1 surface) · `line #23262D` (dekoratif) · `line-strong #636977` (≥3:1 ui-component) · `accent #F2C14E` (10.98:1 surface) · `on-accent #17130A` di accent (11.04:1) · `accent-soft #261F10` · `met #5FD48F` di `#0F2519` (8.70:1) · `fail #FF8A7F` di `#2C1513` (7.51:1) · `warn #FB9F4A` di `#2A1C0D` (8.00:1) · `unknown #B0B5BF` di `#1C1F26` (8.02:1). Radius kartu 12 px. Sumber kebenaran: `apps/web/src/app/globals.css`.

Token lama (terang, sebelum revisi #1):

| Token | Nilai | Catatan kontras (contrast_check.py, run 20 Des) |
|---|---|---|
| `paper` (latar) | `#F7F6F2` | — |
| `surface` (kartu) | `#FFFFFF` | — |
| `ink` | `#14161B` | 16.74:1 di paper |
| `ink-2` (teks sekunder) | `#545A66` | 6.41:1 paper · 6.93:1 surface |
| `ink-3` (meta kecil) | `#6B7080` | 4.94:1 surface (hanya di surface) |
| `line` (hairline dekoratif) | `#E3E0D8` | dekoratif saja |
| `line-strong` (border input) | `#8F897C` | 3.48:1 ui-component |
| `accent` (tautan, tombol utama, fokus) | `#2443B8` | 8.17:1 surface; putih di atasnya 8.17:1 |
| `met / pass` | `#17663F` di `#E9F4EE` | 6.20:1 |
| `not_met / fail` | `#A11D12` di `#FBECEA` | 6.77:1 |
| `warn` | `#8A4B06` di `#FBF1E1` | 6.08:1 |
| `unknown` | `#4B5160` di `#EEEEF0` | 6.85:1 |

Radius: 6 (chip), 10 (kartu). Spasi: kelipatan 4. Bayangan: tidak ada kecuali popover.

## 5. Layar dan state

| Layar | Isi | States |
|---|---|---|
| **Inspect `/`** | satu baris tujuan ("Who can change this Soroban contract?"), input ID + pilihan network + Inspect, chip contoh nyata; di bawahnya **laporan contoh sudah terbuka** (Reflector oracle, rekaman ledger N) | empty→contoh, validasi ID inline, loading skeleton, error dengan aksi "Try again / use an example" |
| **Detail `/contract/[network]/[id]`** | header (ID, network, ledger, sumber data), **Powers** (kalimat + custody line + tabel pemegang & signer), **Readiness**, **SDF standards** (6 baris, tanpa skor), **Code** (fungsi istimewa, host calls, metadata), storage & referensi, **Evidence**, JSON mentah (collapsible) | loading, not found, invalid, RPC down, recorded banner |
| **Fixtures `/fixtures`** | 4 kontrak demo milik kita di testnet (single key, timelock, fleet CAP-85, immutable) | **belum di-deploy (P6)** → kartu menjelaskan apa yang akan dibuktikan + Wasm lokal yang sudah dibangun |
| **Diff `/diff`** | pilih kontrak live + unggah `.wasm` → ringkasan **+ powers / − powers**, pelanggaran policy, tabel perubahan; contoh nyata vault v1 → v2 (Wasm hasil build lokal) | empty, parsing, error (bukan Wasm Soroban / terlalu besar), success |
| **Report `/report`** | "State of Soroban upgrade powers — Dec 2026": angka utama + batang per kategori + tabel per kontrak + metodologi | P5: **sampel pratinjau 7 kontrak** (dilabel jelas); laporan penuh ≥30 kontrak di P7 |

## 6. Komponen

`SiteHeader` · `ContractForm` (validasi strkey C…, network) · `ExampleChips` · `SourceBadge` (Live / Recorded / Demo fixture + ledger) · `ReportView` → `PowersCard` (`Headline`, `CustodyLine`, `HolderRow` + `SignerList`) · `ReadinessCard` · `StandardsCard` · `CodeCard` (`FunctionTable`) · `EvidenceList` · `RawJson` · `StatusTag` (glyph + teks) · `Mono` (`Address`/`Hash` dengan truncation + tombol salin + tautan) · `Skeleton` · `ErrorState` · `EmptyState` · `DiffView` · `StatBar`.

Lapisan data: `src/lib/api.ts` (fungsi = endpoint PRD §8), route handler memanggil `@keyholder/analyzer` langsung. Rekaman di `src/data/recorded/` dipakai untuk contoh di beranda, Report pratinjau, dan fallback bila RPC gagal (selalu dilabel "Recorded at ledger N").

## 7. Motion

- Hasil muncul: fade + naik 4 px, 160 ms ease-out.
- Custody line: garis "tergambar" kiri→kanan 420 ms sekali saat laporan pertama tampil (stroke-dashoffset).
- Skeleton shimmer pelan 1.2 s.
- Beranda (revisi #3): kunci 3D masuk dengan zoom 1,1 s; perpindahan chapter di-blend ~0,6 s; pulsa tanda tangan bergerak ke arah kunci; Lenis lerp 0,12.
- Semua dimatikan di `prefers-reduced-motion: reduce`.

## 8. 10 detik pertama (juri)

Buka URL → tanpa scroll terlihat: kalimat tujuan, kotak input, dan **laporan nyata yang sudah terbuka**: *"Code can be replaced via update_contract() by 4 of 7 keys, with no timelock found."* + custody line + tag "Recorded · mainnet ledger 66,090,076". Satu klik chip lain (Blend pool, USDC, Soroswap) mengganti laporan. Tidak ada signup, wallet, atau API key.

## 9. Verifikasi yang direncanakan

`pnpm -r typecheck`, `pnpm build`, screenshot 1440×900 dan 390×844 untuk `/`, detail, `/diff`, `/report`, `/fixtures`; satu kasus ekstrem (laporan dengan banyak fungsi/storage + ID tidak valid); konsol tanpa error.
