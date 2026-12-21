# PRD — Keyholder

> Event: Stellar Hacks: Full Orbit · Track: peringkat umum (top-10) · Deadline: Rab 30 Des 03:00 WIB (29 Des 20:00 UTC) · Submit by: Sel 29 Des 21:00 WIB · Status: **disetujui di G2 (20 Des 2026, "acc prd")** — Product Core dikunci
> §1 Product Core dikunci sejak G2. Polishing boleh memperbaiki; mengubahnya butuh OK eksplisit dari user.
> **Diubah 22 Des 2026 atas OK user ("Pertajam idenya"):** inti berpindah dari *membaca nama kunci di storage* ke *membuktikan penanda tangan lewat simulasi*; diff turun jadi fitur pendukung. User dan momen sakitnya tetap.

## 1. Product Core (dikunci sejak G2)

| Field | Value |
|---|---|
| One-line value statement | **"Who can change this Soroban contract? Proven by simulating the upgrade, not guessed from names."** |
| Target user | (1) **Integrator**: wallet, agregator, kurator vault yang menambahkan kontrak orang lain sebagai dependensi. (2) **Tim protokol** yang akan meng-upgrade kontraknya. (3) Depositor yang teliti dan tim ekosistem SDF. |
| Painful moment | Sebelum menaruh dana atau membangun di atas kontrak Soroban, tidak ada cara cepat untuk tahu apakah kodenya bisa diganti, oleh siapa, dengan berapa kunci, dan apakah ada jeda waktu. SDF sendiri menuntut: "Users and integrators should be able to see the full set of powers that exist over a protocol without reading the source or trusting a verbal assurance." (DeFi Security Standards, Jul 2026). Protokol DeFi Stellar "lock hundreds of millions of dollars". |
| Flagship loop | **Input:** contract ID (mainnet/testnet) → **Sistem:** panggil fungsi upgrade kontrak itu di `simulateTransaction` (tanpa tanda tangan, tanpa kirim) dan baca siapa yang diminta tanda tangan, apakah kodenya benar-benar terganti (event `executable_update`), dan berapa lama jedanya; ditambah ambil instance + WASM dari RPC, baca import host (`l.6` / `l.j`), tipe executable (WASM / SAC / external ref CAP-85), alamat kuasa di instance storage, signer & threshold akun admin, metadata versi protokol/SDK, dan spec fungsi → **Hasil terlihat:** *Powers card* + *Readiness card* + checklist standar SDF, setiap baris punya bukti yang bisa diklik. Pendukung: mode diff menampilkan kuasa apa yang **bertambah/hilang** bila WASM baru menggantikan yang live. |
| Sponsor role (kenapa tidak bisa dihapus) | Seluruh analisis spesifik model eksekusi Soroban: host function imports (env.json), `ContractExecutable` termasuk **external ref CAP-85 (Protocol 28)**, metadata `contractenvmetav0`/`contractmetav0`, tipe `MuxedAddress` **CAP-84 (Protocol 30)**, Soroban RPC, Horizon signers. Tanpa Stellar, produk ini tidak ada. |
| Track | Peringkat umum Full Orbit |
| Measured number | (a) **"State of Soroban upgrade powers — Dec 2026"**: % kontrak mainnet yang kodenya bisa diganti, % dikendalikan satu kunci, % dengan admin terkunci/multisig/timelock, % yang menerima alamat W. Sampel N ≥ 30 kontrak dari ≥ 6 protokol, diukur dari ledger dengan nomor ledger. (b) Waktu analisis satu kontrak < 3 dtk (cold) di live URL. (c) Diff menangkap 100% perubahan kuasa pada fixture uji. |

## 2. Masalah dan kenapa sekarang

Kontrak Soroban secara default bisa di-upgrade oleh dirinya sendiri, dan informasi siapa yang memegang kunci tersebar di storage, akun Horizon, dan source code. 2026 menambah dua lapis kerumitan. **CAP-85 (Protocol 28)** memungkinkan satu kontrak owner mengganti kode seluruh armada dalam satu panggilan, dan spesifikasinya mengakui masalah ini "may only be really solved at the level of documentation and education". Selain itu, `get_address_executable` justru menyembunyikan referensi owner tersebut. **Protocol 30** menambah alamat W yang ditolak fungsi ber-tipe `Address`. Pada Juli 2026 SDF menerbitkan standar keamanan DeFi yang meminta dokumentasi publik setiap peran istimewa, multisig, timelock, dan paritas audit-deploy. Di 882 repo hackathon dan 998 proyek ekosistem, tidak ditemukan alat yang membacanya langsung dari ledger (RESEARCH §8).

## 3. Kriteria penilaian → fitur → bukti

| Kriteria (bobot) | Fitur / keputusan | Bukti yang bisa dicek juri | Target |
|---|---|---|---|
| Working product (30) | `pnpm i && pnpm demo` tanpa kunci rahasia (RPC publik, akun demo dari Friendbot); live URL; analisis kontrak mainnet nyata + fixture testnet milik kita; demo upgrade fixture yang langsung terdeteksi | live URL, `evidence/` (contract ID + tx hash), `pnpm verify` hijau, laporan yang memuat nomor ledger | 8.5 |
| Innovation (25) | **bukti siapa yang bisa meng-upgrade + jedanya lewat simulasi**; deteksi kemampuan upgrade dari bytecode; membuka owner external-ref CAP-85; diff kuasa sebelum upgrade; cek kesiapan CAP-84 dari spec + simulasi; laporan ekosistem pertama tentang kuasa upgrade Soroban | halaman Report + `keyholder diff` pada fixture | 8.5 |
| Market fit (25) | setiap baris checklist dipetakan ke kalimat standar SDF; API JSON + badge untuk integrator; mode CI untuk tim protokol | tabel standar ↔ bukti di README; contoh output diff di PR fixture | 8.5 |
| Code quality (20) | monorepo TS strict; analyzer = library murni terpisah dari UI; unit test pada WASM fixture nyata + snapshot mainnet yang direkam; kontrak fixture Rust dengan test; CI GitHub Actions; dokumen heuristik & batasan | badge CI, `pnpm verify`, `docs/how-it-works.md`, `docs/limits.md` | 8.5 |

## 4. Scope

**Must (dibutuhkan untuk demo)**
- [x] **Bukti lewat simulasi** (`packages/analyzer/src/proof.ts`, 22 Des). Acceptance: status "proven" hanya bila simulasi benar-benar mengganti kode atau menyimpan waktu jeda; pemanggil tanpa peran selalu dicoba sebagai pembanding; envelope tak bertanda tangan disertakan supaya bisa diulang. Hasil uji: 19 dari 19 kode aktif mainnet yang bisa diganti pada sampel 22 Des terbukti.
- [ ] **Analyzer** (`packages/analyzer`). Acceptance: untuk satu contract ID, mengembalikan `ContractReport` (§7). Isinya:
  - executable type (wasm / stellar_asset / external_ref + owner + tag).
  - hash & ukuran WASM.
  - import upgrade (`l.6`, `l.j`, `l.h`).
  - interface protocol + versi SDK.
  - daftar fungsi + fungsi yang ditandai istimewa beserta alasannya.
  - alamat kuasa dari instance storage.
  - kontrol akun G (single key / m-of-n / **locked**).
  - klasifikasi kontrak C (fixture timelock/multisig kita, owner CAP-85, SAC, atau "unknown").
  - `lastModifiedLedger` instance.
  - cek kesiapan (W acceptance, versi protokol).
- [ ] **Checklist standar SDF** (`packages/analyzer/standards.ts`). Acceptance: 6 baris (privileged roles documented-from-ledger, upgrade path, multisig threshold, timelock, scoped emergency powers, audit-deploy parity). Statusnya `met / not met / unknown` dengan bukti. Tidak ada skor tunggal "aman/tidak aman".
- [ ] **Diff, fitur pendukung** (`keyholder diff <contractId> <file.wasm>`). Acceptance: menampilkan fungsi istimewa baru/hilang, perubahan kemampuan upgrade, perubahan interface protocol, dan perubahan penerimaan W. Exit code ≠ 0 bila policy dilanggar.
- [ ] **CLI** `keyholder inspect <id> [--network mainnet|testnet] [--json]`.
- [ ] **Web app** (Next.js). Acceptance: halaman Inspect (tempel ID → kartu dalam < 3 dtk), halaman Fixtures (4 kontrak demo), halaman Report (laporan ekosistem bertanggal), halaman Diff (unggah WASM). Responsif 390 px.
- [x] **Fixture testnet (Rust, soroban-sdk 30)** (22 Des). Acceptance: ter-deploy dengan contract ID + tx hash di `evidence/fixtures.json`, bisa di-deploy ulang dengan `pnpm fixtures:deploy`.
  - `vault-single-key`: bisa upgrade, admin satu kunci G.
  - `vault-timelock`: upgrade lewat `propose → execute` setelah delay, admin = kontrak timelock.
  - `fleet-owner` + 3 instance `ExternalRef` (CAP-85).
  - `immutable-vault`: tidak mengimpor fungsi upgrade.
- [x] **Momen demo live** `pnpm demo:upgrade` (22 Des; memakai vault baru dan akun sekali pakai, tanpa kunci). Acceptance: meng-upgrade `vault-single-key` di testnet ke v2 yang menambah fungsi `set_fee`. Keyholder lalu menampilkan hash baru, ledger perubahan, dan fungsi istimewa baru; diff v1→v2 menandai `set_fee`.
- [ ] **Laporan ekosistem** (`pnpm report:mainnet`). Acceptance: menganalisis ≥ 30 kontrak mainnet dari ≥ 6 protokol (daftar + sumber alamat di `data/protocols.json`), menyimpan JSON bertanggal (ledger), dan merender halaman Report.
- [ ] **`pnpm verify`**. Acceptance: vitest (analyzer pada WASM fixture + snapshot mainnet yang direkam), `cargo test` kontrak, satu e2e: inspect fixture testnet live, cek isi kartu.
- [ ] **Deploy web di Vercel** (izin di G3) + README "How to run" + `AGENTS.md` run section.

**Should (urutan prioritas)**
1. [ ] Simulasi bukti penerimaan W: `simulateTransaction` memanggil fungsi transfer dengan tujuan alamat W, tanpa tanda tangan dan tanpa biaya. Hasilnya bukti dinamis selain cek spec.
2. [ ] Paritas audit: cocokkan hash WASM dengan verified build Stellar Registry (SEP-55) atau daftar hash audit yang dikurasi dengan sumber.
3. [ ] GitHub Action `keyholder-action` (komentar PR berisi diff + SARIF) + contoh PR di repo fixture.
4. [ ] Badge SVG `/api/badge/:network/:id` + JSON API publik.
5. [ ] Tool MCP `check_contract_powers` untuk agen sebelum mengirim dana ke kontrak.
6. [ ] Alert perubahan kuasa (RSS/webhook) untuk kontrak yang di-watch.

**Won't (hackathon ini)**
- Skor numerik/vonis "safe/unsafe", ranking protokol.
- Analisis governance on-chain penuh (voting, quorum).
- Pemindaian kode aplikasi JS/Python/Go (validasi alamat, lebar kolom DB).
- Transaksi mainnet apa pun (read-only di mainnet).
- Akun/login pengguna.

## 5. User flows

1. **Flagship (jalur demo):** buka live URL → klik **"Try a demo contract"** (fixture `vault-single-key`, tanpa signup) → Powers card: "Code can be replaced: yes — by 1 key, no delay" + Readiness card → jalankan `pnpm demo:upgrade` (atau tombol "Replay the upgrade" yang menampilkan tx yang sudah terekam) → kartu memperbarui: hash baru, ledger perubahan, fungsi istimewa baru `set_fee` → buka tab Diff v1→v2.
2. **Integrator:** tempel contract ID mainnet (mis. pool Blend) → kartu + checklist standar SDF → salin badge/JSON.
3. **Tim protokol (CLI):** `keyholder diff <live-id> target/.../new.wasm` → ringkasan perubahan kuasa → exit code untuk CI.
4. **Ekosistem:** halaman Report → statistik agregat + tabel per kontrak (fakta bertanggal, tautan ledger, tautan hak jawab).

## 6. Screens

| Screen | Tujuan | Komponen kunci | States |
|---|---|---|---|
| Home / Inspect | tempel ID, lihat kartu | input + pemilih network, Powers card, Readiness card, Standards checklist, Evidence drawer | empty (contoh ID), loading (skeleton per kartu), error (ID tidak valid / tidak ditemukan / RPC down → fallback RPC), success |
| Contract detail | laporan lengkap satu kontrak | header (ID, network, ledger), tabel fungsi istimewa, tabel kuasa (alamat → kontrol), timeline perubahan, JSON mentah | idem |
| Fixtures | 4 kontrak demo berdampingan | kartu ringkas per fixture + tautan tx deploy/upgrade | success; error bila testnet di-reset |
| Diff | bandingkan live vs WASM baru | dropzone WASM, ringkasan "+ powers / − powers", tabel perubahan | empty, parsing, error (bukan WASM Soroban), success |
| Report | State of Soroban upgrade powers | angka utama, grafik batang per kategori, tabel per protokol, metodologi & batasan | success (snapshot bertanggal) |

## 7. Data model (tipe bersama di `packages/analyzer/src/types.ts`)

| Entity | Field (type) | Catatan |
|---|---|---|
| `ContractReport` | `network: 'mainnet'\|'testnet'`, `contractId: string`, `asOfLedger: number`, `fetchedAt: string`, `executable: Executable`, `code?: CodeFacts`, `powers: Power[]`, `readiness: Check[]`, `standards: StandardLine[]`, `evidence: Evidence[]`, `analyzerVersion: string` | satu laporan = satu kontrak pada satu ledger |
| `Executable` | `kind: 'wasm'\|'stellar_asset'\|'external_ref'`, `wasmHash?`, `owner?: string`, `tag?: string`, `resolvedWasmHash?` | external_ref dari instance entry (bukan dari `get_address_executable`) |
| `CodeFacts` | `sizeBytes`, `interfaceProtocol: number`, `sdkVersion?: string`, `canReplaceOwnCode: boolean`, `canSwitchToExternalRef: boolean`, `managesExecutableTags: boolean`, `functions: Fn[]`, `instanceLastModifiedLedger: number` | import `l.6` / `l.j` / `l.h` |
| `Fn` | `name`, `inputs: {name, type}[]`, `privileged?: {reason: string}` | privileged = nama/pola (upgrade, set_admin, pause, set_*, transfer_ownership …) |
| `Power` | `address`, `foundAt: string` (kunci storage), `role: 'admin'\|'owner'\|'external_ref_owner'\|'unknown'`, `control: Control` | |
| `Control` | `type: 'single_key'\|'multisig'\|'locked'\|'contract'\|'unknown'`, `thresholds?`, `signers?: {key, weight}[]`, `contractKind?: 'timelock'\|'multisig'\|'fleet_owner'\|'stellar_asset'\|'unknown'`, `delaySeconds?` | locked = tidak ada signer yang bisa mencapai threshold |
| `Check` | `id`, `cap?: string`, `status: 'pass'\|'warn'\|'fail'\|'n/a'`, `detail`, `evidence: Evidence[]` | W acceptance, interface protocol, rentang SDK bermasalah |
| `StandardLine` | `id`, `quote: string` (kalimat SDF), `status: 'met'\|'not_met'\|'unknown'`, `because: string`, `evidence: Evidence[]` | |
| `DiffReport` | `base: ContractReport`, `candidate: CodeFacts`, `added: Change[]`, `removed: Change[]`, `policyViolations: string[]` | |
| `Evidence` | `label`, `url` (Stellar Lab / Horizon / StellarExpert / RPC request) | |

## 8. API contract (Next.js route handlers)

| Method & path | Request | Response | Errors | Dipakai oleh |
|---|---|---|---|---|
| `GET /api/contracts/:network/:id` | — | `ContractReport` (cache 60 dtk) | 400 ID tidak valid, 404 tidak ditemukan, 503 semua RPC gagal | Inspect, Detail, Fixtures |
| `POST /api/diff` | `{network, contractId, wasmBase64}` (≤ 256 KB) | `DiffReport` | 400 bukan WASM Soroban, 413 terlalu besar | Diff |
| `GET /api/fixtures` | — | `{fixtures: {name, contractId, txs[]}[]}` dari `evidence/fixtures.json` | — | Fixtures |
| `GET /api/report` | — | snapshot laporan ekosistem (JSON bertanggal) | — | Report |
| `GET /api/badge/:network/:id` (Should) | — | SVG | 404 | README pihak lain |
| `GET /api/health` | — | `{ok, rpc: {url, latencyMs}[]}` | — | smoke test |

Tipe bersama ada di `packages/analyzer/src/types.ts`, jadi mock frontend (dibuat dari output analyzer nyata yang direkam) dan backend selalu sepakat.

## 9. Arsitektur dan stack

- **Bahasa/stack:** TypeScript (strict), pnpm workspaces, Node ≥ 22.12, `@stellar/stellar-sdk` 17.4.0. Catatan: API XDR 17.x berbasis properti/`toJSON()`, sudah diuji di spike.
- `packages/analyzer`: library murni, berisi parser WASM (import + custom sections) dan klien RPC/Horizon dengan fallback 3 RPC mainnet publik yang sudah dicek (mainnet.sorobanrpc.com, gateway.fm, lightsail) + RPC testnet SDF.
- `apps/cli`: CLI `keyholder` (inspect, diff, report).
- `apps/web`: Next.js App Router + Tailwind. Route handler memanggil analyzer di server.
- `contracts/`: fixture Rust soroban-sdk 30 (`wasm32v1-none`) + `cargo test`.
- `scripts/`: deploy fixture (Stellar CLI 30.0.1 / JS SDK), demo upgrade, laporan mainnet.
- **DB:** tidak ada. Laporan dihitung langsung + cache; snapshot laporan ekosistem disimpan sebagai JSON bertanggal di repo.
- **Hosting:** Vercel (web + API routes), sesuai deploy matrix karena tidak ada kewajiban platform. Kontrak fixture di **Stellar testnet**; mainnet hanya dibaca.
- **CI:** GitHub Actions (node: lint + vitest; rust: cargo test + build wasm).

```mermaid
flowchart LR
  U[Judge / integrator] -->|contract ID or WASM| W[Next.js on Vercel]
  C[CLI / CI] --> A
  W --> A[analyzer lib]
  A -->|getLedgerEntries, getContractWasm| R[(Soroban RPC mainnet/testnet)]
  A -->|signers, thresholds| H[(Horizon)]
  A --> S[standards + readiness rules]
  F[Fixture contracts on testnet] --- R
```

## 10. Rencana integrasi sponsor

| Primitive | Di mana dalam loop | SDK / API | Bukti bahwa ia jalan |
|---|---|---|---|
| Soroban RPC `getLedgerEntries` / WASM | ambil instance + kode | JS SDK 17.4 `rpc.Server` | laporan memuat `asOfLedger` + tautan |
| Host function imports (env.json) | kemampuan ganti kode | parser WASM sendiri | test pada WASM fixture (punya/tidak punya `l.6`) |
| CAP-85 external ref (P28) | tipe executable + owner armada | instance entry `executable.external_ref` | fixture `fleet-owner` + 3 instance di testnet |
| CAP-84 `MuxedAddress` (P30) | cek penerimaan W | spec `ScSpecTypeMuxedAddress` + (Should) simulasi | fixture menerima/menolak W |
| `contractenvmetav0` / `contractmetav0` | kesiapan protokol/SDK | parser custom section | angka protokol di kartu (mis. Blend = 22) |
| Horizon accounts | kontrol admin G (single/multisig/locked) | REST | kartu admin + tautan Horizon |
| Soroban SDK 30 (Rust) + Stellar CLI 30.0.1 | fixture + demo upgrade | `cargo`, `stellar contract deploy/upload` | tx hash di `evidence/` |
| (Should) Stellar Registry SEP-55 | paritas audit | API Registry | baris standar "audit parity" |

## 11. Real vs mocked

| Bagian | Status | Dilabel di mana |
|---|---|---|
| Data kontrak mainnet | real (read-only, bertanggal ledger) | header kartu "as of ledger N" |
| Fixture testnet (4 kontrak) | real di testnet, tapi **kontrak demo buatan kita** | badge "Demo fixture" di UI + README |
| Klasifikasi kontrak C di luar fixture | heuristik; "unknown" bila tidak pasti | ikon "heuristic" + `docs/limits.md` |
| Data UI selama P5 | rekaman output analyzer nyata (bukan karangan) | banner "Recorded data" sampai P7 |
| Paritas audit | Should; bila belum ada data → "unknown" | baris standar |

## 12. Milestones (dihitung mundur dari deadline)

| Tanggal (WIB) | Milestone | Fase | Selesai bila |
|---|---|---|---|
| Min 20 Des | PRD disetujui (G2); pasang Rust + target `wasm32v1-none` + Stellar CLI 30.0.1; scaffold monorepo; analyzer inti dari spike | P4 → P5 | `keyholder inspect` jalan untuk 1 kontrak mainnet |
| Sen 21 – Rab 23 Des | FRONTEND_PLAN + UI dengan data rekaman nyata; revisi | P5 | 🛑 G3 UI disetujui + deploy preview Vercel |
| Kam 24 Des | fixture Rust + deploy testnet + demo upgrade | P6 | `evidence/fixtures.json` berisi contract ID + tx |
| Jum 25 Des | analyzer lengkap (CAP-85, kontrol C/G, readiness, standar) + diff | P6–P7 | flagship loop jalan dengan data nyata |
| Sab 26 Des | laporan mainnet ≥ 30 kontrak; tests + `verify`; bug loop | P7–P8 | `pnpm verify` hijau 3× berturut-turut dari clone bersih |
| Min 27 Des | production deploy + smoke test; skor adversarial | P9–P10 | live URL lolos smoke test; 🛑 G5 |
| **Sen 28 Des 03:00** | **feature freeze** | P10 | hanya perbaikan bug & dokumen setelah ini |
| Sen 28 – Sel 29 Des | README juri, SUBMISSION, cover 16:9, video opsional | P11 | checklist pre-submit lolos |
| **Sel 29 Des 21:00** | **submit (D-6h)** | P11 | konfirmasi DoraHacks tersimpan |

## 13. Risiko

| Risiko | Kemungkinan | Dampak | Mitigasi / fallback |
|---|---|---|---|
| Toolchain Rust di Windows (linker MSVC) | sedang | fixture terlambat | coba rustup GNU (msys64 ada); fallback build di Docker (`rust:1.x` + wasm32v1-none) atau GitHub Actions; fixture kecil |
| Layout storage admin berbeda per protokol | tinggi | sebagian kontrak "unknown" | dahulukan sinyal objektif (import, executable, signer); adapter per protokol dengan tautan sumber; "unknown" lebih baik daripada menebak |
| Rate limit RPC publik saat banyak juri | sedang | 503 | cache server 60 dtk, 3 RPC fallback, snapshot laporan statis |
| Sensitivitas fakta protokol live | sedang | keluhan / salah tafsir | bahasa netral, tanpa vonis, "as of ledger N", tautan hak jawab, metodologi terbuka |
| Scope dua permukaan (web + CLI diff) | sedang | kualitas dangkal | satu analyzer; GitHub Action hanya Should |
| Testnet reset / fixture hilang | rendah | demo rusak | `pnpm fixtures:deploy` mendeploy ulang + data rekaman sebagai fallback (dilabel) |
| API XDR SDK 17 berbeda dari contoh docs | terjadi | waktu debug | pakai `toJSON()` + parser WASM sendiri (sudah terbukti di spike) |
| Pesaing serupa muncul di akhir | sedang | Innovation turun | pembeda: bytecode + CAP-85 + diff + laporan ekosistem bertanggal |

## 14. Metrik keberhasilan demo

- Inspect satu kontrak < 3 dtk (cold) di live URL; juri mencapai Powers card dalam < 30 dtk tanpa signup.
- `pnpm verify` hijau 3× berturut-turut dari clone bersih di mesin baru (Node 22.12+, Rust opsional untuk test kontrak).
- Demo upgrade: perubahan terdeteksi di UI ≤ 10 dtk setelah tx sukses.
- Laporan ekosistem: ≥ 30 kontrak, ≥ 6 protokol, setiap angka bisa ditelusuri ke ledger entry.

## 15. Karya sebelumnya dan disclosure

- Tidak ada kode sebelum 14 Des 2026. Repo baru dibuat 19 Des 2026. Skrip spike kelayakan ditulis 20 Des di folder sementara dan akan ditulis ulang di repo.
- Pustaka pihak ketiga: `@stellar/stellar-sdk` (Apache-2.0), `soroban-sdk` (Apache-2.0), Next.js (MIT), Tailwind (MIT). Data: Soroban RPC publik, Horizon, alamat kontrak dari dokumentasi resmi protokol (dicantumkan per baris).
- Pengembangan dibantu AI (Claude Code). Diungkapkan di README.
