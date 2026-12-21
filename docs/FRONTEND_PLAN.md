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
- Semua dimatikan di `prefers-reduced-motion: reduce`.

## 8. 10 detik pertama (juri)

Buka URL → tanpa scroll terlihat: kalimat tujuan, kotak input, dan **laporan nyata yang sudah terbuka**: *"Code can be replaced via update_contract() by 4 of 7 keys, with no timelock found."* + custody line + tag "Recorded · mainnet ledger 66,090,076". Satu klik chip lain (Blend pool, USDC, Soroswap) mengganti laporan. Tidak ada signup, wallet, atau API key.

## 9. Verifikasi yang direncanakan

`pnpm -r typecheck`, `pnpm build`, screenshot 1440×900 dan 390×844 untuk `/`, detail, `/diff`, `/report`, `/fixtures`; satu kasus ekstrem (laporan dengan banyak fungsi/storage + ID tidak valid); konsol tanpa error.
