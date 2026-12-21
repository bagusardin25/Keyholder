# IDEAS — Stellar Hacks: Full Orbit (putaran 2, 19 Des malam)

> Putaran 2 atas permintaan user: "gali lebih dalam agar semua bobot penilaian maksimal". Skor **proyeksi**, anchor ke `RESEARCH.md` §8 (batas pra-kode ≤ 9.0, Working product ≤ 8.5, tiap ide punya kelemahan jujur). Win potential: formula references/03, potongan self-assessment −1.0. Estimasi, bukan janji.

Asumsi: field valid ≈ 600 (400–800; 882 repo publik terkait Stellar sejak 14 Des) · 10 slot hadiah · rata-rata $1,000 · sisa ±10 hari · solo · ±70 jam · Rust + Stellar CLI dipasang di hari pertama build.

## Keputusan G1 (20 Des): `gabung ide 1 + 2` → Keyholder (satu Product Core)

Penggabungan bukan menumpuk fitur. Keduanya memakai **satu mesin analisis bytecode + ledger** untuk satu pertanyaan, "apa yang bisa mengubah kontrak ini":
- **Powers** (dari ide 1): siapa yang bisa mengganti kode/parameter. Dibaca dari import host function, tipe executable (WASM / SAC / external ref CAP-85), alamat admin di instance storage, dan signer/threshold akun admin.
- **Readiness** (dari ide 2): apa yang akan dilakukan perubahan jaringan berikutnya terhadap kontrak ini. Dibaca dari versi protokol interface (`contractenvmetav0`), versi SDK (`contractmetav0`), penerimaan alamat W pada fungsi transfer (tipe `Address` vs `MuxedAddress` di spec), dan rentang SDK yang punya masalah yang sudah diketahui.
- **Dua permukaan, satu laporan:**
  - explorer web untuk integrator/depositor, untuk kontrak yang sudah live.
  - CLI `keyholder diff` untuk tim protokol: sebelum upgrade, kuasa & kesiapan apa yang berubah bila WASM baru menggantikan yang live. Ini adalah sisi "doctor" dari ide 2.
- **Yang dibuang dari ide 2:** pemindaian kode aplikasi JS/Python/Go (validasi alamat, lebar kolom DB). Itu mesin yang berbeda dan menambah scope tanpa memperkuat inti.

Uji kelayakan 20 Des (mainnet, SDK 17.4.0, skrip spike):
- Kontrak Blend v2 (backstop `CAQQR5SW…`, pool factory `CDSYOAVX…`, pool Fixed `CAJJZSGM…`) terbaca executable WASM, instance storage, dan import section-nya. Tidak ada import `l.6`/`l.j`, jadi kodenya tidak bisa diganti. Ketiganya dibangun untuk protokol 22.
- Admin pool Fixed adalah akun G dengan master weight 0 dan tanpa signer lain, sehingga kuasa admin terkunci (Horizon). Inilah jenis fakta yang ingin ditampilkan Keyholder.

| Kriteria (bobot) | Skor gabungan | Perubahan vs ide 1 saja |
|---|---|---|
| Working product (30%) | 8.0 | sama. Scope bertambah tapi satu mesin; spike mainnet sudah jalan |
| Innovation (25%) | 8.5 | +0.5 dari mekanisme baru: diff kuasa sebelum upgrade + cek kesiapan W/CAP dari bytecode. −0.5 tetap karena analog L2Beat/linter |
| Market fit (25%) | 8.5 | sama. Audiens CI (tim protokol) menambah "would they use it", tapi belum ada pengguna |
| Code quality (20%) | 8.0 | sama. Permukaan lebih banyak = risiko dangkal |
| **Tertimbang** | **8.25** | ≈3,5% (3–5%) untuk 10 besar, <1% juara 1, EV ≈ $35 (self, −1.0) |

## Kenapa ide putaran 1 diganti

| Ide putaran 1 | Skor lama | Pesaing nyata di hackathon ini | Skor ulang | Alasan |
|---|---|---|---|---|
| Muxbox (W deposit) | 8.1 | ≥ 15 repo (4× muxpay, inlet, landfall, laci, wharf, …) | **7.4** | Innovation 8 → 5 |
| QuantumVault (ML-DSA) | 7.5 | ≥ 15 repo + Latch/Manatee/Nido di luar hackathon | **6.5** | Innovation 9 → 5 |
| AgentPay Scan (x402/MPP) | 7.6 | ≥ 4, satu sudah live dengan 4.387 pembayaran mainnet | **6.9** | Innovation 6.5 → 4.5, Market 7.5 → 7 |

Pelajaran: setiap arah di tab Ideas resmi sudah diambil puluhan entri, dan pola paling umum adalah entri yang menumpuk semua CAP baru sekaligus. Inovasi harus datang dari luar daftar itu.

## Perbandingan ide baru

| Kriteria (bobot) | 🎯 1. Keyholder | 🛡️ 2. Upgrade Doctor | 🚀 3. Forkyard |
|---|---|---|---|
| Inti | Peta "siapa yang bisa mengubah kontrak ini", diturunkan dari ledger dan dicocokkan dengan standar keamanan DeFi SDF | Pemindai kesiapan protocol upgrade untuk codebase + probe live di testnet | Latihan stres & insiden di salinan state mainnet untuk protokol Soroban |
| Working product (30%) | 8.0 | 8.5 | 6.5 |
| Innovation (25%) | 8.0 | 7.0 | 8.5 |
| Market fit (25%) | 8.5 | 7.5 | 8.0 |
| Code quality (20%) | 8.0 | 8.5 | 7.5 |
| **Skor tertimbang (proyeksi)** | **8.1** | **7.9** | **7.6** |
| Pesaing yang ditemukan | 0 di hackathon; di luar: tidak ada dasbor sejenis (Alterscope = risiko likuiditas) | 0 untuk scanner; `readback` bersebelahan (uji pembaca ledger) | 0; `airlock` bersebelahan (latihan 1 upgrade) |
| Win potential — 10 besar | ≈3% (2–5%) | ≈3% (2–4%) | ≈2% (2–4%) |
| Win potential — juara 1 | <1% | <1% | <1% |
| Est. Cash EV | ≈$32 | ≈$28 | ≈$24 |
| Build fit (loop inti) | ±5–6 hari dari 10 | ±5 hari | ±7 hari (mepet) |
| Sponsor removal test | lulus (import host Soroban, CAP-85, Registry SEP-55) | lulus (aturan per CAP Stellar) | lulus (snapshot ledger Soroban) |
| Kelemahan jujur / risiko utama | pencarian admin untuk layout storage kustom bersifat heuristik; sensitif karena memuat fakta tentang protokol live | komponen on-chain tipis (hanya probe); false positive dari analisis statis | skenario per protokol berat; juri butuh toolchain Rust |

**Rekomendasi: Ide 1 — Keyholder.** Ini satu-satunya kandidat yang bersamaan (a) tidak punya pesaing di 882 repo, (b) menjawab kalimat SDF sendiri soal "who holds it, and how it's constrained … without reading the source", dan (c) bisa dibuktikan dengan data mainnet nyata, bukan demo testnet saja. Stack-nya TypeScript + kontrak fixture kecil, sehingga realistis jalan dari `git clone` di mesin juri.

Catatan jujur soal angka: win potential hampir tidak berubah dibanding putaran 1 karena didominasi ukuran field (10 slot dari ±600). Yang berubah adalah **risiko bahwa skor kita fiktif**: skor 8.1 Muxbox di putaran 1 sebenarnya ±7.4 setelah tahu ada 15 pesaing. Keyholder 8.1 bersandar pada bukti yang sudah dicek.

---

## 🎯 Ide 1 — Keyholder: siapa yang bisa mengubah kontrak ini — dibaca dari ledger, bukan dari dokumen

- **Archetype:** Judge-Sniper (paling pas dengan standar yang ditulis SDF sendiri)
- **User & momen sakit:**
  - **Integrator**, misalnya kurator vault DeFindex, wallet, atau agregator yang mau menambahkan pool Blend/AMM sebagai dependensi. SDF meminta "vendor and partner risk management policy", tapi hari ini mereka harus membaca source dan percaya pada dokumen.
  - **Depositor** sebelum menaruh dana ke kontrak.
  - **Tim protokol** yang ingin membuktikan kepatuhan pada standar SDF.
  - **SDF** yang ingin melihat adopsi standarnya di ekosistem.
- **Flagship loop:**
  - **Input:** contract ID atau nama protokol (mainnet/testnet).
  - **Sistem:** RPC `getLedgerEntries` mengambil instance + WASM, lalu:
    - parse import host. `l.6`/`l.j` berarti kontrak bisa mengganti kodenya sendiri. Ini sinyal objektif dari bytecode.
    - parse contract spec untuk fungsi istimewa (upgrade, set_admin, pause, set_*).
    - baca alamat admin di instance storage.
    - resolusi tipe admin: akun G (signer & threshold via Horizon: satu kunci vs m-of-n), kontrak C (fingerprint multisig/smart account/timelock OZ), atau **owner external ref CAP-85**. Owner ini bisa mengganti kode seluruh armada, dan informasinya disembunyikan oleh `get_address_executable`.
    - perubahan kode terakhir.
    - paritas audit: hash WASM dicocokkan dengan verified build Stellar Registry (SEP-55).
  - **Hasil terlihat:** "Powers card" berisi checklist standar SDF baris per baris. Setiap baris punya bukti yang bisa diklik (ledger entry, tx, signer). Ada alert saat kuasa berubah.
- **Angka yang bisa ditunjukkan:** "State of Soroban upgrade powers, Des 2026" untuk N kontrak mainnet dari protokol yang terdaftar. Isinya % yang bisa di-upgrade, % yang dikendalikan satu kunci, % yang punya timelock, dan % yang hash-nya cocok dengan build terverifikasi. Ini data baru yang belum pernah dipublikasikan.
- **Pemakaian sponsor:** Soroban RPC (ledger entries, events), Horizon (signer/threshold), import host functions (env.json), **CAP-85 external ref (Protocol 28)**, **Stellar Registry SEP-55**, fingerprint OZ Contracts v0.8, MCP untuk agen. Removal test lulus: produk ini spesifik ke model eksekusi Soroban.
- **Kecocokan juri:**
  - Working product dibuktikan dengan data mainnet asli plus fixture testnet milik kita.
  - Innovation: "L2Beat untuk Soroban", plus trik bytecode dan CAP-85 yang khas Stellar.
  - Market fit ditopang kutipan langsung standar SDF.
  - Code quality: library analisis yang teruji fixture.
- **Diferensiasi:** tidak ada di 882 repo. Tidak tumpang tindih dengan Soroban Security Portal (direktori audit). Keduanya justru saling melengkapi lewat tautan laporan audit.
- **Momen wow:** di demo kita meng-upgrade kontrak fixture "satu kunci, tanpa delay" di testnet. Dalam hitungan detik Keyholder menandai "code changed at ledger N — no timelock, single key", lengkap dengan tautan tx. Sementara fixture yang memakai timelock menampilkan countdown perubahan yang dijadwalkan.
- **Scope:**
  - **Wajib:**
    - library analisis (TS).
    - CLI `keyholder inspect <id>`.
    - web app (inspect + daftar protokol + laporan ekosistem).
    - 3 kontrak fixture di testnet: satu kunci; multisig 2-of-3; timelock + armada CAP-85.
    - API JSON + badge.
    - `verify` (laporan bisa direproduksi dari ledger).
    - deploy.
  - **Tambahan:**
    - tool MCP `check_contract_powers` agar agen mengecek sebelum mengirim dana ke kontrak.
    - webhook saat kuasa berubah.
  - **Dipotong:** analisis governance on-chain penuh, skor numerik "aman/tidak aman". Kita hanya menampilkan fakta per baris standar.
- **Build fit:** ±5–6 hari dari 10.
- **Risiko:**
  1. Layout storage admin berbeda-beda per protokol. Mitigasi: dahulukan sinyal objektif (import, tipe executable, threshold signer). Tampilkan "unknown" bila tidak pasti, jangan menebak. Tambah adapter per protokol dengan tautan sumber.
  2. Sensitivitas mempublikasikan fakta protokol live. Mitigasi: bahasa netral, cap "as of ledger N", tanpa vonis, tautan hak jawab. SDF sendiri meminta kuasa ini terlihat publik.

### Cara setiap bobot dimaksimalkan

| Bobot | Langkah konkret |
|---|---|
| Working product 30 | `git clone && pnpm i && pnpm demo` men-deploy/mengecek fixture testnet dan menganalisis kontrak mainnet, tanpa kunci rahasia (RPC publik). Ada live URL dan `evidence/` berisi contract ID + tx hash. Ada `pnpm verify` yang mereproduksi angka laporan dari ledger. README "What it cannot see" yang jujur. |
| Innovation 25 | Deteksi upgrade dari import bytecode (objektif, tanpa source). Membuka owner CAP-85 yang disembunyikan `get_address_executable`. Paritas audit lewat Registry SEP-55. Laporan ekosistem pertama tentang kuasa upgrade di Soroban. |
| Market fit 25 | Setiap baris checklist memetakan satu kalimat standar SDF. Integrator mendapat API, badge, dan alert. Agen mendapat tool MCP. Angka "hundreds of millions locked" dari SDF. |
| Code quality 20 | Monorepo TS bertipe ketat. Analyzer sebagai library terpisah dari UI. Unit test dengan fixture WASM nyata. Kontrak fixture Rust dengan test. CI GitHub Actions. Dokumen heuristik + batasan. |

### Skor (proyeksi)

| Kriteria | Bobot | Skor | Anchor & penalti jujur |
|---|---|---|---|
| Working product | 30% | 8.0 | Juri clone & run (RESEARCH §4). Data mainnet bisa dicek siapa pun. −0.5 karena heuristik admin bisa "unknown" pada sebagian kontrak. |
| Innovation | 25% | 8.0 | 0 pesaing di 882 repo (§8.1). Trik bytecode/CAP-85 khas Stellar (§8.3). −1 karena konsep "L2Beat/DeFiSafety" sudah ada di Ethereum. |
| Market fit | 25% | 8.5 | Kutipan standar SDF (§8.4). Pola pemenang = produk nyata (§2). −0.5 karena belum ada pengguna. |
| Code quality | 20% | 8.0 | Library + test fixture + CI (thesis #4). Batas pra-kode. |

## 🛡️ Ide 2 — Upgrade Doctor: apakah codebase kamu siap untuk vote protocol berikutnya?

- **Archetype:** Safe Bet (TS, deterministik, paling mudah dijalankan juri)
- **User & momen sakit:** tim dev wallet, exchange, anchor, dan dApp. 2026 punya **6 protocol upgrade**. Bell guide: "The SDK upgrade is not optional this cycle". "Older SDK releases reject [W]". Sejak P25, deposit dari smart wallet hanya bisa diatribusikan lewat `to_muxed_id`. Kalau terlewat, deposit pelanggan tidak terkredit (bandingkan biaya pemulihan memo di exchange).
- **Flagship loop:**
  - **Input:** `npx upgrade-doctor scan .`
  - **Sistem:** paket aturan per CAP diterapkan ke codebase:
    - versi SDK minimum per bahasa.
    - validasi alamat yang menolak W/M/C.
    - lebar kolom DB (56 vs 69 karakter).
    - pengkreditan deposit yang hanya membaca memo.
    - asumsi timestamp CAP-88.
    - credential V2 CAP-71.
    - kontrak ZK dengan SDK 25.0–25.2.
  - **Probe:** menjalankan SDK yang terpasang di proyek terhadap testnet live: decode ledger terbaru, round-trip transfer ke alamat W, decode event `to_muxed_id`.
  - **Hasil:** temuan dengan tautan CAP dan perbaikannya (autofix untuk bump SDK), SARIF/komentar PR, badge, GitHub Action, dan tool MCP untuk coding agent.
- **Angka:** laporan agregat kesiapan dari repo open-source di Stellar Ecosystem DB (998 proyek).
- **Kelemahan:** komponen on-chain tipis (hanya probe + tx hash). Analisis statis bisa false positive. Linter adalah konsep yang sudah dikenal.

| Kriteria | Bobot | Skor | Anchor & penalti |
|---|---|---|---|
| Working product | 30% | 8.5 | CLI deterministik, demo dengan fixture "aplikasi lama" vs "sudah diperbaiki" |
| Innovation | 25% | 7.0 | 0 scanner sejenis. −2 karena `readback` bersebelahan dan linter adalah konsep umum |
| Market fit | 25% | 7.5 | Kutipan Bell guide + 6 upgrade/tahun. −1 karena pengguna = developer saja, kebutuhannya musiman |
| Code quality | 20% | 8.5 | Setiap aturan diuji dengan fixture |

## 🚀 Ide 3 — Forkyard: latihan stres & insiden di salinan state mainnet

- **Archetype:** Moonshot
- **User & momen sakit:** tim risiko protokol, auditor, dan SDF. Standar SDF meminta "stress testing", "liquidation simulations that confirm positions can actually be unwound at scale", "oracle manipulation modeling", dan prosedur darurat yang "rehearsed". Hari ini tidak ada alat fork-testing untuk Soroban.
- **Flagship loop:** pilih protokol (mis. pool Blend) → `stellar snapshot create` mengambil ledger entry mainnet → skenario dijalankan di env Soroban lokal (harga −40%, kunci admin bocor → upgrade jahat, bank run) → laporan: bad debt, likuidasi yang tidak bisa dieksekusi, waktu sampai pause.
- **Kelemahan:** kode skenario spesifik per protokol (berat). Juri harus punya toolchain Rust. Paling berisiko tidak selesai.

| Kriteria | Bobot | Skor | Anchor & penalti |
|---|---|---|---|
| Working product | 30% | 6.5 | Pipeline snapshot → skenario rawan gagal di mesin juri (−2) |
| Innovation | 25% | 8.5 | Belum ada fork-testing Soroban di field |
| Market fit | 25% | 8.0 | Kutipan standar SDF. Penggunanya sempit (tim protokol besar) |
| Code quality | 20% | 7.5 | Rust testutils + snapshot. Kompleks |
