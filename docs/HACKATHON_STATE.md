# HACKATHON_STATE — Stellar Hacks: Full Orbit

> File memori untuk skill hackathon-win. Setiap agen membaca ini dulu dan memperbaruinya di akhir setiap fase dan di setiap gate. Detail ada di dokumen lain.

| Field | Value |
|---|---|
| Event | Stellar Hacks: Full Orbit — https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail |
| Platform | DoraHacks |
| Workspace | D:\Project\stellar-hacks-full-orbit |
| Portfolio member | tidak (single mode); dicatat di HUB\PORTFOLIO.md "Tambahan 19 Des" |
| Lane | flagship (10 hari) |
| Deadline | 2026-12-29 20:00 UTC = Rab 30 Des 03:00 WIB |
| Feature freeze | Sen 28 Des 03:00 WIB (D-2) |
| Submit by (D-6h) | Sel 29 Des 21:00 WIB |
| Host capabilities | web y · files y · shell y (PowerShell + Git Bash) · browser y (Claude in Chrome + built-in pane) · subagents y — Node 22.18, pnpm 10.21, gh, Docker, **Rust 1.100.1 + wasm32v1-none, Stellar CLI 30.0.1** (dipasang 20 Des) — last agent: Claude Code (Opus 5.5) |
| Chosen idea | **Keyholder**: siapa yang bisa mengubah kontrak Soroban, **dibuktikan dengan menyimulasikan upgrade** (penanda tangan + jeda waktu); pendukung: kesiapan protokol, diff sebelum upgrade |
| Current score | ide saja, tinjauan segar 22 Des: 7,65 → ±8,15 setelah dipertajam · win potential ±4–7% top-10 (field valid 500–900; build 685 per 22 Des) |
| Live URL | not deployed |

## Phase status

Legend: ⬜ todo · ⏳ in progress · 🛑 waiting on user · ✅ done · ⏭ skipped

| Phase | Status | Output | Updated (WIB) |
|---|---|---|---|
| P0 Workspace | ✅ | HACKATHON_STATE.md, AGENTS.md, CLAUDE.md, git init | 19 Des 22:25 |
| P1 Rules | ✅ | COMPETITION_DETAIL.md | 19 Des 23:00 |
| P2 Research | ✅ | RESEARCH.md | 19 Des 23:10 |
| P3 Ideas — G1 | ✅ | IDEAS.md (putaran 2 + keputusan gabung), RESEARCH.md §8, research/ | 20 Des |
| P4 PRD — G2 | ✅ | PRD.md, SUBMISSION.md v1, README.md skeleton, research/spike-analyzer.mjs | 20 Des |
| P5 Frontend & deploy — G3 | 🛑 | FRONTEND_PLAN.md, apps/web (5 layar + API), packages/analyzer, apps/cli, contracts/vault, data rekaman 7 kontrak mainnet | 20 Des |
| P6 Backend | ✅ | contracts/{vault,timelock,fleet-owner} di testnet, evidence/fixtures.json, scripts/, bukti armada CAP-85 di analyzer | 22 Des |
| P7 Integration | ⬜ | evidence/ | |
| P8 Testing | ⬜ | verify, BUGS.md | |
| P9 Production deploy — G4 (if new platform) | ⬜ | full live URL | |
| P10 Score — G5 | ⬜ | SCORECARD.md | |
| P11 Submission — G6 | ⬜ | SUBMISSION.md, video (opsional di event ini) | |

Rencana waktu (10,2 hari): P0–P4 s/d Min 20 Des malam · P5 Sen 21–Rab 23 Des · P6–P8 Kam 24–Sab 26 Des · P9–P10 Min 27–Sen 28 Des · P11 Sen 28–Sel 29 Des 21:00 WIB. Pasang Rust + Stellar CLI di hari pertama build (spike kontrak paralel dengan frontend).

## Now

- Current phase: P5 — gate G3 (UI revisi #5: audit ulang 11 referensi + upgrade 3D PBR/GLSL/koreografi kamera 5-pose, perbaikan scroll story & HUD taktis selesai di lokal; belum di-commit, belum di-deploy)
- Waiting on user: G3 — balas `revisi: ...` · `frontend ok + deploy vercel` · `frontend ok` (deploy ditunda ke P9)
- Catatan 21 Des: file .md proyek dipindah ke `docs/` (bukan oleh agen). `HACKATHON_STATE.md`/`AGENTS.md`/`CLAUDE.md` tidak lagi di root → agen baru tidak otomatis memuatnya; minta keputusan user.
- Next action: setelah G3 → (bila diizinkan) deploy Vercel + smoke test, P6 selesai 22 Des (fixture di testnet, `pnpm fixtures:check`, `pnpm demo:upgrade`). Sisa: laporan mainnet ≥30 kontrak (P7), `pnpm verify` + CI (P8), deploy web.

## Authorizations (catat kata-kata user dan cakupannya)

- Deploy web: none · Deploy kontrak demo ke testnet: ya ("Lanjut ke testnet", 22 Des)
- Public repo / push: push ke main diizinkan user 22 Des ("lu bisa push secara bertahap"); hanya atas nama bagusardin25, tanpa atribusi AI di commit
- Form submission: none
- **Biaya: nol rupiah sampai submission** (user, 22 Des). Hanya layanan gratis; tanya dulu sebelum langkah apa pun yang butuh kartu, paket berbayar, trial, atau XLM asli

## Decisions

| Date | Decision | By |
|---|---|---|
| 19 Des | Ikut Stellar Hacks: Full Orbit (sebelumnya di-skip di PORTFOLIO.md 11 & 15 Des) | user |
| 19 Des | Workspace D:\Project\stellar-hacks-full-orbit, lane flagship | agent |
| 19 Des | Ide putaran 1 (Muxbox/QuantumVault/AgentPay Scan) diganti: ≥15/≥15/≥4 repo pesaing di hackathon ini | agent, atas permintaan user menggali lebih dalam |
| 20 Des | G1: "gabung ide 1 + 2" → Keyholder (powers + readiness, satu mesin; pemindaian kode aplikasi JS/Python dibuang) | user |
| 20 Des | Stack: TS pnpm monorepo + Next.js di Vercel + fixture Rust di testnet, tanpa DB; mainnet read-only | agent, disetujui user di G2 |
| 20 Des | G2: "acc prd" → PRD.md disetujui, Product Core dikunci | user |
| 20 Des | Arah visual: "dokumen registri" terang (paper/ink/satu aksen biru) + motif custody line; rekomendasi korpus "dark DeFi glow" ditolak | agent (FRONTEND_PLAN.md) |
| 20 Des | API route live dibuat sekarang (analyzer sudah jalan); data rekaman hanya untuk contoh beranda, Report pratinjau, fallback RPC, semua berlabel | agent |
| 20 Des | soroban-sdk dipin =30.0.0 (versi yang diminta event; 30.1.0 ada); lisensi Apache-2.0 | agent |
| 21 Des | Arah visual diganti ke "Dark on-chain explorer" (hampir hitam + satu aksen emas, pill ledger live, orbit signer); tetap read-only tanpa wallet | user (G3 revisi #1) |
| 22 Des | Beranda pakai Three.js + GSAP ScrollTrigger + Lenis (referensi Hatom/Totem dari user); node 3D = fakta laporan nyata; tanpa loader/"click to enter"; Lenis hanya di beranda | agent, atas referensi user (G3 revisi #3) |
| 22 Des | Product Core dipertajam: bukti lewat simulasi menggantikan tebakan nama kunci; contoh pembuka = kontrak satu kunci; diff jadi fitur pendukung (navigasi terakhir) | user ("Pertajam idenya") |
| 23 Des | Dari 8 situs + 3 galeri: ambil pola yang membawa data nyata (orbit per kontrak, angka sampel, rail, scroll-fill, callout); tetap tolak loader, audio, karakter dekoratif, tema warna-warni | agent, atas permintaan user "cek semuanya" (G3 revisi #4) |

## Revision log

| # | Date | Request (user's words) | Change made | Files |
|---|---|---|---|---|
| 1 | 19 Des | "Apakah lo bisa gali lebih dalam lagi terkait idenya agar bisa memaksimalkan semua jenis bobot penilaiannya itu?" | Riset putaran 2 (3 subagent + verifikasi), peta 882 repo field, 3 ide baru + rencana per bobot | RESEARCH.md §8, IDEAS.md, research/ |
| 2 | 21 Des | "tapi ini masih belum terlihat seperti website web3" (pilih: Dark on-chain explorer, tanpa wallet) | Token gelap + aksen emas (kontras AA dicek), Geist display ganti Newsreader, pill ledger live + `GET /api/ledger`, orbit 4-of-7 di hero, custody line emas, tombol emas. Dicek: 5 layar di 1440 & 375 px, typecheck + test + build hijau, konsol bersih | apps/web/src/app/globals.css, layout.tsx, page.tsx, api/ledger/route.ts, components/{ledger-pulse,orbit-keys,site-chrome,nav-links,custody-line,contract-form,diff-tool,ui,report-view}.tsx, 4 page.tsx lain, docs/FRONTEND_PLAN.md |
| 3 | 21 Des | "improve lagi" | Identicon deterministik untuk kontrak/akun (chip, kepala laporan, custody line, signer, tabel Report), detak emas di pill ledger, kartu CLI berisi output asli `keyholder inspect` + perintah `diff` untuk CI, favicon, header ponsel muat 4 menu di 375 px. Dicek: 1440 & 375 px, test + typecheck + build hijau, log server bersih | apps/web/src/components/{identicon,cli-card,ledger-pulse,custody-line,report-view,ui,site-chrome,nav-links}.tsx, app/{page,report/page}.tsx, app/icon.svg, app/globals.css, docs/FRONTEND_PLAN.md |
| 4 | 22 Des | "gunakan referensi ini untuk improve halaman web nya" (8 situs web3 3D/scroll: Hatom, Daoism Systems, Totem, dll.) | Kunci emas 3D (Three.js) dengan orbit signer 4-of-7, 23 fungsi ekspor, pemegang admin dan 6 garis standar SDF, semuanya dari laporan Reflector; "How Keyholder reads a contract" jadi scroll story 3 Read (stage sticky, chip READ 01/03, titik chapter, drag untuk memutar); Lenis smooth scroll di beranda; fallback SVG tanpa WebGL; reduced-motion statis. Dicek: 1440/768/375 px, reduced-motion, tanpa WebGL, navigasi bolak-balik, kontras AA, typecheck + test + build hijau | apps/web/src/components/scene/{key-scene,scene-bus}.ts, scene/{scene-canvas,scene-stage}.tsx, components/{scroll-story,smooth-scroll,orbit-keys}.tsx, lib/scene-data.ts, app/page.tsx, apps/web/package.json (three, gsap, lenis, @types/three), pnpm-lock.yaml, docs/FRONTEND_PLAN.md |

| 5 | 23 Des | "gunakan referensi ini untuk improve halaman web nya … cek semuanya" (8 situs + 3 galeri) | Semua referensi dibuka (Fluffy HUGS dan ChainZoku offline; ChainZoku lewat arsip Awwwards). Chip contoh menggerakkan orbit hero (4 jenis pemegang + sangkar tersegel), band "Why" dengan kalimat scroll-fill dan 4 angka sampel, rail section + garis progress, bagian penutup dengan kunci 3D, garis callout, bingkai viewfinder, grain. Dicek: 1440/1280/768/375 px, reduced-motion, tanpa WebGL, typecheck + 14 test + build hijau | apps/web/src/components/{hero-examples,scroll-fill,page-rail,reveal,outro,scroll-story}.tsx, scene/{key-scene,scene-bus}.ts, scene/{scene-canvas,scene-stage}.tsx, lib/scene-data.ts, app/{page.tsx,globals.css}, docs/FRONTEND_PLAN.md |
| 6 | 22 Des | "gunakan referensi ini untuk improve halaman web nya … cek semuanya" (audit langsung 8 situs + 3 galeri + tampilan lokal) | Kunci 3D berbevel mesin + dark-studio PMREM & 3-point lighting, shader asap volumetrik GLSL, sangkar Wasm Fresnel ganda + cincin astrolabe, kurva 3D custody, halo kepatuhan SDF 6-segmen, koreografi kamera 5-pose, morph material & HUD viewfinder saat hover chip, rel progres vertikal Read 01–03, segmented toggle Mainnet/Testnet, fix label clipping/ghosting/sticky Read 03/overflow 375 px. Dicek: 1440/1280/768/375 px (0 overflow, 0 error konsol), navigasi bolak-balik, typecheck + 14 test + build hijau | apps/web/src/components/scene/{key-scene,scene-bus}.ts, scene/scene-stage.tsx, components/{scroll-story,hero-examples,contract-form,custody-line,outro,cli-card}.tsx, app/{page.tsx,globals.css}, docs/{FRONTEND_PLAN,HACKATHON_STATE}.md |
| 7 | 22 Des | "Pertajam idenya" (setelah penilaian ide independen) | `proof.ts`: simulasi fungsi upgrade di state live, "proven" hanya bila ada event `executable_update` atau waktu jeda tersimpan, pembanding pemanggil tanpa peran, jeda dibaca dari perubahan state. 19/19 kode mainnet yang bisa diganti pada sampel terbukti; dua jenis jawaban lama yang salah/kabur terkoreksi ("no timelock" padahal 48 jam; "2 of 3 or 1 key" → 2 of 3 + 3 hari). Baca paralel: ±2–2,7 dtk per kontrak dari lokal. UI: label cara tahu, kartu "What the simulation showed", XDR untuk diulang, catatan MPC. Contoh +5 kontrak (12 total). 31 test, typecheck, build hijau | packages/analyzer/src/{proof,analyze,summary,standards,types,powers,control,index}.ts, test/proof.test.ts + test/fixtures, apps/cli/src/main.ts, scripts/record-snapshots.ts, apps/web (page, report, report-view, cli-card, hero-examples, nav-links, copy-button, lib/{report,recorded,scene-data}, data/recorded), README, docs/{PRD,SUBMISSION,COMPETITION_DETAIL} |

## Score history

| Date | Weighted score | Win potential | Reviewer (self / fresh) | Main change since last |
|---|---|---|---|---|
| 19 Des | 8.1 proyeksi (Muxbox) | ≈3% (2–5%) | self, −1.0 diterapkan | ideasi |
| 19 Des | Muxbox dikoreksi → 7.4; Keyholder 8.1 proyeksi | ≈3% (2–5%) | self, −1.0 diterapkan | riset putaran 2: overlap field |
| 20 Des | 8.25 proyeksi (Keyholder gabungan) | ≈3,5% (3–5%) | self, −1.0 diterapkan | gabung dengan Upgrade Doctor (diff + readiness) |
| 22 Des | 7,65 → ±8,15 (ide saja, bukan eksekusi) | ±3–5% → ±4–7% | tinjauan segar tanpa membaca skor lama | bukti lewat simulasi; pesaing terdekat di event ini: Prova, Airlock, Soroban Shield |

## Blockers and open questions
- Pesaing dekat (22 Des): Prova (Caneryy/prova) menguji dampak upgrade, tidak menjawab siapa yang menandatangani; Soroban Shield berencana menambah cek admin/upgrade.
- Belum dibaca: siapa yang mengendalikan bila penanda tangannya kontrak lain.

- Selesai 20 Des: toolchain terpasang; parser meta/spec diperbaiki dengan `xdr.decodeStream` (SDK 17.4).
- Entri testnet baru hanya hidup ±7 hari; fixture sudah diperpanjang ±115 hari (2 juta ledger). Reset testnet terakhir 16 Des 2026.
- Kunci admin fixture ada di `.env` lokal (diabaikan git). Kalau hilang, jalankan `pnpm fixtures:deploy` lagi.
- Report masih sampel pratinjau 12 kontrak (dilabel).
- Field besar: 494 build per D-10 → peluang realistis rendah; user sudah diberi tahu di G1.
- User 18+ dan siap KYC Didit (ID + selfie) bila menang — asumsi ya.
