# RESEARCH — Stellar Hacks: Full Orbit

> Tujuan: tahu apa yang menang di event ini sebelum ideasi. Time box flagship ±1 jam (19 Des 2026). Label: **Observed** (terlihat di halaman resmi), **Inferred** (tafsiran kita), **Unknown**.

## 1. Ukuran field

- Build saat ini: **494–495 pada D-10** (Observed, halaman detail + org page). Daftar build privat, jadi klaster tidak bisa dihitung.
- Edisi sebelumnya (Observed): Stellar Hacks: Real-World ZK = 344 build (org page SDF). Stellar Hacks: Agents = "around 600 hackers submitting over 260 projects" (developers.stellar.org meeting notes, via pencarian).
- Laju: ±99 build/hari selama 5 hari pertama. Full Orbit bertema bebas → field terbesar dari seri ini. Estimasi raw final **800–1,300**; yang memenuhi syarat (repo publik + jalan di Stellar + run instructions) **±400–800** (Inferred: banyak entri DoraHacks tidak bisa dijalankan).
- Slot hadiah: 10 (top-10) → base rate ≈ 10/600 ≈ **1,7%**. Ini field yang **jauh lebih besar** dari zona menang di benchmark (35–70). Hub `PORTFOLIO.md` (11 & 15 Des) sempat men-skip event ini karena stack Soroban; sekarang diambil atas permintaan user.

## 2. Pemenang sebelumnya (sponsor & platform sama)

| Proyek | Event / label resmi | Apa yang dilakukan | Kemungkinan menang karena | Kedalaman Stellar | Link |
|---|---|---|---|---|---|
| Cards402.com | Agents — 1st Place | wallet OWS untuk agen + kartu Visa virtual nyata dalam ±60 dtk, spend limit, approval queue, kill switch | market fit + produk nyata (domain live, YouTube, GitHub) | x402 + kontrak invoice | https://dorahacks.io/build/42819 |
| clevercon | Agents — 2nd | marketplace agen; kontrak Soroban mengunci USDC & budget on-chain; x402/MPP streaming | inovasi + kedalaman Soroban | tinggi | winner page |
| RenderGate | Agents — 3rd | headless browser pay-per-render untuk agen via x402 | produk sempit yang jelas | x402 | winner page |
| x402-mcp-stellar-template | Agents — 4th | middleware Node/Python: SaaS terima pembayaran agen "with one line of code" | developer tooling | x402 | winner page |
| TollPay | Agents — 5th | "Stripe for MCP Servers": micropayment USDC per tool call | positioning tajam + angka ($0.001/call) | x402 | winner page |
| Wraith | Real-World ZK — 1st | ZK privacy on Stellar | tema ZK | ZK verifier | winner page |
| AnchorShield | Real-World ZK — 2nd | bukti KYC/sanctions zero-knowledge, paspor terikat wallet | compliance-friendly privacy | ZK | winner page |
| Umbra Wallet | Real-World ZK — 3rd | wallet konfidensial legal (auditor key), private swap/lending | privasi + kepatuhan | confidential tokens | winner page |
| zkProofofReserve | Real-World ZK — 4th | solvency issuer on-chain tanpa data nasabah | use case institusi | ZK | winner page |
| Tukar | Real-World ZK — 5th | remitansi privat; "Private in the middle, accountable at the edges" | market + compliance | ZK | winner page |
| xray.games | ZK Gaming — 2nd | arcade dengan skill dibuktikan on-chain via ZK | tema | ZK | winner page |
| Splicers / No Loss Lottery / Streamr | Scaffold Stellar — 1st/2nd/3rd | NFT battle oracle acak / lottery berbasis yield / payment stream langganan | Scaffold usage | menengah | winner page |
| xbid.ai / Stratum / Top Kale | KALE x Reflector — 1st / 7th / 6th | agen trading multi-LLM nyata / multisig sederhana / dashboard holder | integrasi Reflector/KALE | menengah | winner page |

Pola yang berulang:
- **Produk yang terasa nyata** dengan satu kalimat nilai + pasar ("Stripe for MCP Servers", "Reserves you can prove, not just promise") — 7 dari 10 pemenang Agents/ZK (Observed).
- **Developer infrastructure/tooling** konsisten masuk top-5/10 (x402 template, TollPay, Stratum, Top Kale) — juri adalah developer (Inferred).
- **Memakai fitur yang baru dirilis secara dalam**, bukan sekadar menyebut (ZK edition → verifier; Agents → x402/MPP + budget on-chain) (Observed).
- **Kepatuhan + privasi** (auditor key, "accountable at the edges") menang di ZK edition (Observed).
- Game menang di edisi 2025 (Scaffold, KALE), tapi SDF kini menulis "Battleship or poker clones" sebagai sudah terlalu banyak (Observed).

## 3. Proyek yang sudah disubmit (edisi ini)

Daftar build privat → klaster tidak teramati. Pengganti yang resmi: daftar "Already built (a lot)" dari tab Ideas (Observed):

| Klaster jenuh | Sumber |
|---|---|
| shielded pools dan mixers | /ideas |
| x402 paywalls | /ideas |
| agent registries dan marketplaces | /ideas |
| ZK KYC gates | /ideas |
| proof-of-reserves demos | /ideas |
| Battleship / poker clones | /ideas |

- Inferred: ide "🟢 Mild" (price guard multi-oracle, CCTP deposit, passkey + sponsored fee, x402 dengan EURC/USDT0, Registry badge) akan dipilih banyak peserta karena ditandai "start here, very buildable".
- White space (Inferred): fitur Protocol 30 (W address CAP-84, ML-DSA CAP-87) baru live di mainnet 23 Nov 2026 → <4 minggu; sangat sedikit aplikasi yang memakainya. "Agent payments dashboard" disebut SDF sebagai celah nyata: "Public trackers don't cover x402 and MPP payments on Stellar yet."

## 4. Juri

| Juri | Peran | Sinyal publik | Kemungkinan menghargai | Kemungkinan tidak suka |
|---|---|---|---|---|
| Tidak diumumkan | "Judges chosen by the Organizer will clone, build and run submissions, check on-chain references" | Rules + bobot (Working product 30 + Code quality 20 = 50%) | repo yang benar-benar jalan dari clone, contract ID/tx hash yang bisa dicek, test, README jujur | klaim tanpa bukti ("count as not done"), mock tersembunyi, teks yang mencoba memengaruhi penilaian |

Inferred: juri adalah engineer/DevRel ekosistem Stellar; penyebutan "AGENTS.md" di syarat submission mengisyaratkan juri mungkin memakai coding agent untuk menjalankan repo → **one-command run yang deterministik di testnet** adalah keunggulan nyata.

## 5. Intent sponsor

- Yang didorong: "Take what 2026 shipped" — terutama Protocol 30 Bell (W address, ML-DSA), Protocol 28 (fleet upgrade, sparse maps), Protocol 27 (delegated auth smart account), x402 + MPP di mainnet, CLI untuk agen, CCTP/LayerZero/Axelar, 4 oracle, Confidential Tokens, Smart Account Kit, Stellar Registry, Raven MCP.
- Petunjuk eksplisit di Bell upgrade guide: "Exchanges and custodians: … If you use muxed Stellar accounts (the M address type) for deposits, consider whether muxed contract addresses can better suit your needs." (Observed) → SDF ingin melihat W address dipakai untuk deposit.
- Petunjuk di Ideas: "Agent wallet with real limits", "Agent payments dashboard", "One contract, a million deposit addresses", "Quantum-safe account", "Pay per token" (MPP session).
- "Deep usage" bagi mereka: memakai fitur baru secara native (Rust SDK 30, JS SDK 17.4), bisa diverifikasi on-chain, dan "A sharp, working "mild" project beats an unfinished moonshot." (Observed)

## 6. Benchmark priors yang berlaku

- **Field besar (400–800 valid) → tidak menguntungkan.** Di benchmark, field 200–345 memberi peringkat 5–6; field sangat besar kalah. Kompensasi: 10 slot hadiah (bukan 3) dan bobot 50% pada "jalan + kode", yang menyaring entri asal-asalan.
- **Day-one packaging**: README "How to run" + live link + contract ID sejak hari pertama build.
- **Proof surfaces**: perintah `verify`, folder `evidence/` berisi tx hash, bagian "honest limits" — cocok sekali dengan "Claims the judges can't confirm count as not done".
- **Agent/MCP surface** (7/16 pemenang benchmark) — tambahkan jika murah, tapi jangan masuk klaster "agent marketplace/registry".
- Live URL dan heading "for judges" = table stakes, bukan pembeda.

## 7. Sintesis

**Winning thesis untuk event ini**
1. Bangun di atas fitur 2026 yang paling baru dan paling jarang dipakai (Protocol 30/28, MPP session), sehingga "new for Stellar" terjawab tanpa debat.
2. Satu pengguna nyata dengan rasa sakit yang SDF sendiri sebut (exchange/PSP, operator agen, custodian) → Market fit 25% terjawab dengan kutipan resmi.
3. `git clone` → satu perintah → demo jalan di testnet dalam <5 menit, plus live link; setiap klaim punya contract ID/tx hash di `evidence/`.
4. Kode yang dipercaya developer: kontrak kecil dengan unit test + fuzz/property test, TS bertipe, CI hijau, README jujur (bagian "What is mocked").
5. Cakupan sempit tapi selesai — "A sharp, working mild project beats an unfinished moonshot."

**Hindari**
- Klaster jenuh resmi: shielded pool/mixer, x402 paywall, agent registry/marketplace, ZK KYC gate, proof-of-reserves, Battleship/poker.
- Ide "Mild" yang kemungkinan dipilih ramai-ramai tanpa twist (price guard, x402 + stablecoin lain).
- Integrasi DeFi lintas protokol di testnet (aset testnet terfragmentasi — FAQ briwylde08) sebagai inti loop.
- Teks apa pun yang terlihat seperti instruksi ke juri/agent penilai (diskualifikasi).

**White space**
- W address (CAP-84) untuk deposit tanpa memo — SDF eksplisit meminta exchange mempertimbangkannya.
- Data/observability pembayaran agen (x402 + MPP) — SDF eksplisit menyebut tracker belum ada.
- Smart account post-quantum (ML-DSA, CAP-87) — host function baru, nyaris belum ada aplikasi.

## Sumber

- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail · /rules · /resources · /ideas · /build
- https://dorahacks.io/org/3096 — daftar hackathon SDF + jumlah build
- https://dorahacks.io/hackathon/stellar-agents-x402-stripe-mpp/winner · https://dorahacks.io/build/42819
- https://dorahacks.io/hackathon/stellar-hacks-zk/winner · /stellar-hacks-zk-gaming/winner · /scaffoldstellar/winner · /stellar-hacks-kale-reflector/winner
- https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide
- https://developers.stellar.org/docs/build/agentic-payments/x402/built-on-stellar · https://developers.stellar.org/docs/build/agentic-payments/mpp
- https://github.com/briwylde08/stellar-hackathon-faq

---

## 8. Deep-dive putaran 2 (19 Des malam) — permintaan user: "gali lebih dalam agar semua bobot maksimal"

Metode: 3 subagent riset paralel (teknis, karya yang sudah ada, bukti pasar) + verifikasi sendiri lewat `gh` dan browser. Data mentah: `research/gh_field.json` (repo publik GitHub yang dibuat ≥ 14 Des dan menyebut stellar/soroban).

### 8.1 Peta field publik (Observed, GitHub search, 19 Des)

- **882 repo publik terkait Stellar dibuat sejak 14 Des**; banyak yang menulis "Stellar Hacks: Full Orbit" di deskripsi. Cocok dengan 494 build DoraHacks + yang belum submit.
- Klaster (kata kunci, bisa tumpang tindih): agen AI 227 · pembayaran/invoice 220 · kata kunci devtool 228 · DeFi 107 · x402/MPP 93 · treasury/RWA ±88 · post-quantum 42 · oracle guard 42 · smart account 37 · **muxed/W deposit 35** · ZK 28 · CCTP 19 · game 19 · CAP-85 fleet 3 · **pemeta kuasa admin/upgrade: 0** · **pemindai kesiapan protocol upgrade: 0**.
- Pola dominan (Inferred): entri "kitchen-sink" yang menumpuk semua CAP baru sekaligus ("BellVault: ML-DSA + W address + x402 + agent treasury") — puluhan varian dengan nama mirip (orbitguard, bellvault, quantummux). Juri akan lelah dengan pola ini.
- Bar kualitas teratas tinggi (Observed): `DevofNemo/readback` (conformance kit pembaca ledger, 54 bentuk tx nyata, kontrak atestasi testnet, `npm run verify`), `Spagero763/letterbox` (alamat G tanpa kunci untuk passkey wallet, 13 skenario demo, tabel "property → enforced → test yang mencoba membobol").

### 8.2 Ide putaran 1 ternyata ramai (Observed)

| Ide lama | Repo sejenis di hackathon ini | Contoh |
|---|---|---|
| Muxbox (W deposit) | ≥ 15 | 4× muxpay, inlet, landfall (CCTP+W), laci (yield), wharf, counterfoil, muxvault, memoless, waypoint, doorbell, w-flow |
| QuantumVault (ML-DSA) | ≥ 15 | boveda, strongroom, bellwether (OZ signer), pq-ready, bellguard ×2, quasar; di luar hackathon: Latch (SCF $120k), Manatee, Nido, MoneyGram×Crossmint |
| AgentPay Scan (x402/MPP) | ≥ 4 | Charles98-deg/stellar-x402-tracker (live, 4.387 pembayaran mainnet), orbit-lens, vegaforge/tollway |
| (cadangan) CAP-85 fleet | 3 | Terrakin99/fleetsafe (canary gate + 1-tx rollback), mg-mg-mg/fleet, aegispq |
| (cadangan) RWA borrow/exit | ≥ 10 | navline, overdose, tenor (Blend + NAV), curb, exitdesk, sameday, nostro, tailz-rwa |

### 8.3 Fakta teknis yang terverifikasi (Observed)

- SAC `transfer(from, to: MuxedAddress, amount)`; event data `{amount, to_muxed_id}`; JS SDK ≥ 17.3 mem-parse W; Varial (eks-Freighter) 5.52.0 bisa kirim ke W; CLI 30.0.1 menerima W. Base reserve 0,5 XLM → akun + 1 trustline = 1,5 XLM.
- CCTP ke W kemungkinan gagal (forwarder SDK 23.5.2); MPP channel/charge menolak W.
- OZ stellar-contracts v0.8 masih soroban-sdk 28; main sudah 30 tapi belum rilis. Verifier ML-DSA sudah ada (perch, Crossmint, kalepail).
- **CAP-85 (Protocol 28)**: `ContractExecutable::ExternalRef{owner, tag}`; `env.executable_refs().set(tag, wasm_hash)` mengganti kode seluruh armada dalam satu panggilan. Spesifikasi mengakui sendiri: owner "can update the executable reference entry at any time and get arbitrary access to the contract… This concern may only be really solved at the level of documentation and education." Dan `get_address_executable` **menyembunyikan** referensi (mengembalikan hash yang sudah di-resolve).
- **Deteksi kemampuan upgrade dari bytecode**: import host `l.6` = `update_current_contract_wasm`, `l.j` = `update_current_contract_executable_ref` (env.json rs-soroban-env). Kontrak yang tidak mengimpor keduanya tidak bisa mengganti kodenya sendiri.
- Sejak Protocol 25 transaksi Soroban tidak bisa membawa memo → exchange harus membaca `to_muxed_id`/`destination_muxed_id` untuk deposit dari smart wallet (developers.stellar.org send-and-receive-c-accounts).

### 8.4 Bukti pasar (Observed)

- **SDF DeFi Security Standards (Jul 2026)**: "Public documentation of every privileged role —what it can do, who holds it, and how it's constrained. Users and integrators should be able to see the full set of powers that exist over a protocol without reading the source or trusting a verbal assurance." + multisig dengan threshold berarti, timelock untuk perubahan non-darurat, "Audit-to-deployment parity", "written vendor and partner risk management policy", "stress testing", "liquidation simulations". Konteks: protokol DeFi Stellar "lock hundreds of millions of dollars". https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices
- Tidak ditemukan dasbor ala L2Beat untuk kuasa admin/upgrade Soroban (pencarian web + ecosystem DB 998 proyek). Terdekat: Alterscope (risk monitoring likuiditas), Soroban Security Portal (direktori audit), DeRisk (lending early-warning, status unknown).
- Memo: SEP-29 "Users frequently forget to fill in a memo … may result in lost funds"; biaya pemulihan memo di exchange: Binance 1–20 USDT & 14–30 hari kerja, Bybit 5× fee, CoinZoom $250 (snippet). Stripe deposit-address tidak mendukung Stellar; Tempo membangun "virtual addresses".
- Volume stablecoin Stellar per kuartal 2026: $5,5B → $11,4B → $25,1B (laporan SDF Q1–Q3).
- x402/MPP: tidak ada angka resmi; agent spend nyata lintas chain hanya ±$5–11k/bulan (TRM Labs) → permintaan tipis.
- Post-quantum: Quantum Preparedness Plan SDF (Jun 2026) — permintaan berbasis roadmap/regulasi, belum rasa sakit hari ini.

### 8.5 Sintesis putaran 2

- Ide dari tab Ideas resmi = disalin ratusan entri. **Inovasi harus datang dari luar daftar itu.**
- Celah dengan pesaing 0 yang ditemukan dan bukti pasar terkuat: **peta kuasa admin/upgrade yang diturunkan dari ledger**, langsung menjawab standar keamanan SDF; dan **pemindai kesiapan protocol upgrade** untuk codebase.
- Bar eksekusi: bukti on-chain yang bisa dicek tanpa kunci, perintah `verify`, tabel batasan jujur — setara readback/letterbox.
