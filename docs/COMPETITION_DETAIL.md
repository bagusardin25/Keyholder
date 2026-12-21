# COMPETITION_DETAIL — Stellar Hacks: Full Orbit

> Sumber kebenaran aturan. Setiap baris yang mengikat dikutip verbatim (bahasa Inggris) beserta URL. Dibaca Sab 19 Des 2026 ±22:30 WIB lewat browser (halaman DoraHacks dirender JS). Cek ulang halaman resmi sebelum feature freeze dan sebelum submit.

## 1. Identitas

| Field | Value |
|---|---|
| Event | Stellar Hacks: Full Orbit — "The 2026 Year in Review Hackathon" |
| Sponsor / organizer | Sponsor: Stellar Development Foundation (SDF, mendanai hadiah). Organizer: tim Stellar Hacks (menjalankan judging, verifikasi, pembayaran). Platform: DoraHacks (bukan sponsor) |
| Platform & URL | https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail |
| Format | Virtual |
| Tema | Bebas: "No required theme, no required tech. Take what 2026 shipped and build whatever you want with it." |
| Status registrasi | Belum dicek (butuh login user). Tombol Register + Submit Build ada di halaman |
| Angka saat dibaca | **Builds 494–495** (daftar privat — "Submissions are set private by the hackathon organizer.") · Hackers 1356 · **dicek ulang 22 Des: Builds 685 · Hackers 1592** |

## 2. Timeline (UTC → WIB)

| Milestone | UTC | WIB | Sisa |
|---|---|---|---|
| Pre-registration | 10 Des 2026 16:00 | Kam 10 Des 23:00 | lewat |
| Submission dibuka | 14 Des 2026 16:00 | Sen 14 Des 23:00 | lewat |
| **Deadline submission** | **29 Des 2026 20:00** | **Rab 30 Des 03:00** | **D-10 (10 h 4 j per Sab 19 Des 22:21 WIB)** |
| Judging | belum diumumkan | | |
| Pengumuman pemenang | belum diumumkan | | |

- Halaman menampilkan jam dalam UTC+7. Rules: "The DoraHacks countdown is the official clock. Late submissions are not accepted." — /rules
- Commit setelah deadline: tidak dinilai — "Your repository as it stood at the deadline is what gets judged." — /rules

## 3. Eligibility dan tim

- Solo atau tim: "You can enter on your own or as part of a team" — /rules §3
- Syarat (saat daftar dan saat hadiah dibayar), verbatim:
  - "You are at least 18 years old and have reached the age of majority where you live."
  - Bukan warga/penduduk Kuba, Iran, Korea Utara, Suriah, wilayah Ukraina yang dikuasai Rusia, atau negara lain yang terkena sanksi komprehensif AS.
  - "You do not live where receiving or holding cryptocurrency is illegal, or requires a license you don't have."
  - Bukan karyawan SDF, tim Stellar Hacks, juri, atau keluarga mereka.
- **Indonesia (`ID`)**: bukan negara tersanksi → eligible. Kepemilikan aset kripto legal di Indonesia (diawasi OJK). Hadiah dibayar dalam **XLM** ke alamat Stellar milik payee.
- KYC pemenang: "The payee must pass identity verification through Didit … a government-issued photo ID, a live selfie" + form pajak (W-8BEN untuk non-AS), selesai dalam 14 hari sejak notifikasi — /rules §7
- "Each project can win only one prize." — /rules §4

## 4. Track dan hadiah

| Hadiah | Nilai (dibayar XLM) | Field | Syarat khusus |
|---|---|---|---|
| 1st | $3,000 | semua entri | — |
| 2nd | $2,000 | | |
| 3rd | $1,250 | | |
| 4th | $1,000 | | |
| 5th | $750 | | |
| 6th–10th | $400 masing-masing | | |

- Tidak ada track terpisah; satu peringkat top-10 umum. Total $10,000.
- "If fewer than ten eligible submissions meet the Submission Requirements, the remaining prizes are not awarded." — /rules §5
- Slot yang realistis dikejar satu entri: **10**. Rata-rata hadiah per slot: $1,000.
- Field: 494–495 build per D-10 (raw). Estimasi final raw 800–1,300; yang valid (repo publik + jalan di Stellar + bisa dijalankan) **±400–800** → dipakai di formula win potential.

## 5. Kriteria penilaian (skor /100)

| Kriteria | Bobot | Deskripsi resmi (verbatim) | Bukti yang memenuhi |
|---|---|---|---|
| Working product | **30%** | "Does it build, run and do what your README says?" | `git clone` → satu perintah → jalan; live link; contract ID + tx hash testnet; test hijau |
| Innovation | **25%** | "Is this new for Stellar, or a real twist on a known idea?" | fitur 2026 yang belum banyak dipakai (Protocol 28/30, MPP session, dsb.); bukan klaster "already built" |
| Market fit | **25%** | "Who is it for, and would they actually use it?" | user spesifik, rasa sakit terukur, alasan mereka mau pakai |
| Code quality | **20%** | "Would another developer trust it and build on it?" | struktur bersih, test kontrak + e2e, CI, README jelas, lisensi |

Proses: "Judges chosen by the Organizer will clone, build and run submissions, check on-chain references, and score each eligible project out of 100" — /rules §5. "Claims the judges can't confirm count as not done. Ties go to the higher Working product score." Tidak ada community vote. Tidak ada pitch live.

## 6. Syarat submission

| Item | Syarat | Batas |
|---|---|---|
| Repository | "A public GitHub, GitLab or Bitbucket repository with your full source code and a clear README: what it does, who it is for, and how to run it. If something is unfinished or mocked, say so." | — |
| Jalan di Stellar | "Testnet or mainnet, your choice. Include your contract IDs or a few transaction hashes so judges can verify it." | — |
| Instruksi run | "put your setup steps, any environment variables (no secrets) and the one command that starts your demo in a "How to run" section of your README or an AGENTS.md file. A live link works too." | — |
| Demo video | "A demo video is optional." | — |
| Form BUIDL DoraHacks | nama, deskripsi, link repo (wajib), link lain — field persis dicek saat submit | belum diketahui |

Sumber: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail

## 7. Teknologi sponsor (Stellar/Soroban) — semua opsional, tapi harus jalan di Stellar

Versi wajib dipakai: "Mainnet and testnet both run Protocol 30 "Bell". Use Stellar CLI 30.0.1, Soroban Rust SDK 30.0.0 and JavaScript SDK 17.4.0 (Node 22.12 or later)." — /resources

| Resource | Status | Apa | Docs |
|---|---|---|---|
| Stellar testnet/mainnet + Soroban | **wajib (jalan di Stellar)** | L1 + smart contract Rust/WASM | https://developers.stellar.org/ · versi: https://developers.stellar.org/docs/networks/software-versions |
| Protocol 30 "Bell" (Nov) | opsional, terbaru | muxed contract address (W strkey, CAP-84), verifikasi ML-DSA post-quantum (CAP-87), timestamp milidetik | https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide |
| Protocol 28 "Adapter" (Sep) | opsional | ledger lebih cepat, upgrade satu kali untuk armada kontrak (shared executables), sparse maps | https://stellar.org/blog/developers/adapter-protocol-28-upgrade-guide |
| Protocol 27 "Zipper" (Jul) | opsional | delegated auth untuk smart account | https://developers.stellar.org/docs/build/smart-contracts/example-contracts/delegate-auth |
| Protocol 26 / 25 | opsional | kontrak bisa buat trustline/akun; BN254 + Poseidon untuk ZK | https://stellar.org/protocol-upgrades |
| Smart Account Kit + OZ Relayer | opsional | passkey, multi-signer, spending-limit policy, fee sponsorship | https://github.com/stellar/smart-account-kit · https://developers.stellar.org/docs/tools/openzeppelin-relayer |
| x402 | opsional | HTTP 402 pay-per-request; facilitator publik OZ (testnet: https://channels.openzeppelin.com/x402/testnet) | https://developers.stellar.org/docs/build/agentic-payments/x402 |
| MPP (Machine Payments Protocol) | opsional | charge (per request) + session (payment channel off-chain, `one-way-channel` contract); SDK `@stellar/mpp` | https://developers.stellar.org/docs/build/agentic-payments/mpp |
| Stellar CLI for Agents | opsional | perintah token/skills untuk agen | https://developers.stellar.org/docs/tools/cli/agent-cli |
| Circle CCTP / LayerZero / Axelar | opsional | cross-chain (CCTP jalan di testnet; USDT0 mainnet saja) | https://developers.stellar.org/docs/tokens/cross-chain-transfers |
| Oracle: Reflector, RedStone, Chainlink, Pyth | opsional | alamat testnet + mainnet | https://developers.stellar.org/docs/data/oracles/oracle-providers |
| Confidential Tokens (OZ), Private Payments, verifier Noir/RISC Zero/Groth16 | opsional | privasi/ZK (sebagian besar preview testnet) | https://developers.stellar.org/docs/build/apps/zk |
| DeFi: Blend v2.1, Soroswap, DeFindex, Aquarius, Curve, AXIS, Zenex, Templar, XOXNO | opsional | integrasi DeFi | lihat /resources |
| Scaffold Stellar, OZ Contracts v0.8, Stellar Registry, RPC `queryEvents` (beta), fuzzing | opsional | tooling | https://developers.stellar.org/docs/tools/scaffold-stellar |
| Raven MCP, Stellar Skills, llms.txt | opsional | AI dev assistance | https://raven.stellar.org/mcp · https://skills.stellar.org/ |
| Stellar Wallets Kit, Varial (eks-Freighter) | opsional | koneksi wallet | https://stellarwalletskit.dev |

Peringatan resmi yang relevan: "The smart-account client kits have not completed a public audit yet. Keep demos on testnet or at small value." · "Never trust a single price feed for anything that moves money." · "Some assets are allowlisted or have clawback enabled."

Akses: testnet gratis (Friendbot / Stellar Lab). API key OZ Channels testnet tanpa auth: https://channels.openzeppelin.com/testnet/gen

## 8. Hosting dan deploy

- Wajib: "Something that runs on Stellar. Testnet or mainnet, your choice." Tidak ada kewajiban cloud tertentu.
- Live link boleh menggantikan instruksi run, tapi juri tetap "clone, build and run" → keduanya disiapkan.
- Harus tetap hidup sampai: tidak disebut; asumsi sampai pengumuman pemenang.

## 9. Boleh dan dilarang

| Topik | Kebijakan (verbatim) | Sumber |
|---|---|---|
| Karya sebelum window | "Only work done during the submission period is scored. Your repository as it stood at the deadline is what gets judged." | /rules §4 |
| Kode/aset pihak ketiga | "must be your own original work, or use third-party code, assets and services you have the right to use under their licenses" | /rules §4 |
| AI tools | Tidak diatur di rules. Halaman Resources justru mendorong Stellar Skills / Raven MCP | /resources |
| Mock data | Boleh asal jujur: "If something is unfinished or mocked, say so." | /detail |
| Secrets | dilarang "expose secrets or private keys" | /rules §4 |
| IP | Peserta tetap pemilik; SDF dapat lisensi non-eksklusif untuk menampilkan | /rules §9 |
| Conduct | DoraHacks Code of Conduct | /rules §10 |

## 10. Diskualifikasi

- "Any attempt to manipulate the judging disqualifies the project. This includes hidden or misleading content meant to influence how a submission is evaluated, fake or borrowed on-chain evidence, and using several accounts." — /rules §5 → **jangan ada teks "untuk juri/AI" yang mengarahkan penilaian di README/AGENTS.md**; semua tx hash harus milik kita sendiri.
- Plagiarisme, misrepresentasi, fraud — /rules §10
- Malware, membocorkan secret/private key — /rules §4

## 11. Juri dan mentor

| Nama | Peran | Catatan |
|---|---|---|
| Tidak diumumkan | "Judges chosen by the Organizer" | Inferred: engineer/DevRel ekosistem Stellar yang meng-clone dan menjalankan repo; penyebutan AGENTS.md mengisyaratkan mereka mungkin memakai coding agent untuk menjalankan proyek |

## 12. Komunitas dan support

- Telegram: https://t.me/+xbR70co9lYU1YmQx · Discord: https://discord.gg/stellardev
- "The team will never DM you first asking for keys, seed phrases, or payment."
- FAQ jebakan teknis: https://github.com/briwylde08/stellar-hackathon-faq · Ecosystem DB (cek karya yang sudah ada): https://github.com/lumenloop/stellar-ecosystem-db

## 13. Pertanyaan terbuka (tafsiran yang lebih ketat dipakai sampai dijawab)

| Pertanyaan | Kenapa penting | Blocking? | Asumsi |
|---|---|---|---|
| User sudah 18+ dan punya KTP/paspor untuk KYC Didit? | syarat bayar hadiah | tidak | ya |
| Apakah 494 build termasuk draft/spam? | ukuran field | tidak | field valid 400–800 |
| Field form BUIDL & batas karakter | SUBMISSION.md | tidak | dicek saat P11 |
| Kapan judging & pengumuman | menjaga deploy tetap hidup | tidak | live sampai pengumuman |

## 14. Sumber (diakses 19 Des 2026 WIB)

- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail — overview, syarat, judging, hadiah
- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules — Official Rules (last updated Dec 9, 2026)
- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/resources — resource & versi
- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/ideas — ide inspirasi + "Already built (a lot)"
- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/build — daftar build (privat)
- https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide — detail CAP-84/87/88
