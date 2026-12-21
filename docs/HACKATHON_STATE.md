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
| Chosen idea | **Keyholder** (gabung ide 1+2): siapa yang bisa mengubah kontrak Soroban + kesiapan terhadap perubahan protokol, dibaca dari ledger; mode diff sebelum upgrade |
| Current score | proyeksi 8.25 · win potential ≈3,5% (3–5%) top-10 / <1% juara 1 (self, −1.0) |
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
| P6 Backend | ⬜ | kontrak Soroban + indexer | |
| P7 Integration | ⬜ | evidence/ | |
| P8 Testing | ⬜ | verify, BUGS.md | |
| P9 Production deploy — G4 (if new platform) | ⬜ | full live URL | |
| P10 Score — G5 | ⬜ | SCORECARD.md | |
| P11 Submission — G6 | ⬜ | SUBMISSION.md, video (opsional di event ini) | |

Rencana waktu (10,2 hari): P0–P4 s/d Min 20 Des malam · P5 Sen 21–Rab 23 Des · P6–P8 Kam 24–Sab 26 Des · P9–P10 Min 27–Sen 28 Des · P11 Sen 28–Sel 29 Des 21:00 WIB. Pasang Rust + Stellar CLI di hari pertama build (spike kontrak paralel dengan frontend).

## Now

- Current phase: P5 — gate G3 (UI revisi #1 "dark on-chain explorer" selesai di lokal, belum di-deploy)
- Waiting on user: G3 — balas `revisi: ...` · `frontend ok + deploy vercel` · `frontend ok` (deploy ditunda ke P9)
- Catatan 21 Des: file .md proyek dipindah ke `docs/` (bukan oleh agen). `HACKATHON_STATE.md`/`AGENTS.md`/`CLAUDE.md` tidak lagi di root → agen baru tidak otomatis memuatnya; minta keputusan user.
- Next action: setelah G3 → (bila diizinkan) deploy Vercel + smoke test, lalu P6: deploy fixture ke testnet (vault-single-key, vault-timelock, fleet-owner CAP-85 + 3 instance, immutable) dengan `pnpm fixtures:deploy`, `pnpm demo:upgrade`, ganti `update_current_contract_wasm` yang deprecated, laporan mainnet ≥30 kontrak.

## Authorizations (catat kata-kata user dan cakupannya)

- Deploy: none
- Public repo / push: none
- Form submission: none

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

## Revision log

| # | Date | Request (user's words) | Change made | Files |
|---|---|---|---|---|
| 1 | 19 Des | "Apakah lo bisa gali lebih dalam lagi terkait idenya agar bisa memaksimalkan semua jenis bobot penilaiannya itu?" | Riset putaran 2 (3 subagent + verifikasi), peta 882 repo field, 3 ide baru + rencana per bobot | RESEARCH.md §8, IDEAS.md, research/ |
| 2 | 21 Des | "tapi ini masih belum terlihat seperti website web3" (pilih: Dark on-chain explorer, tanpa wallet) | Token gelap + aksen emas (kontras AA dicek), Geist display ganti Newsreader, pill ledger live + `GET /api/ledger`, orbit 4-of-7 di hero, custody line emas, tombol emas. Dicek: 5 layar di 1440 & 375 px, typecheck + test + build hijau, konsol bersih | apps/web/src/app/globals.css, layout.tsx, page.tsx, api/ledger/route.ts, components/{ledger-pulse,orbit-keys,site-chrome,nav-links,custody-line,contract-form,diff-tool,ui,report-view}.tsx, 4 page.tsx lain, docs/FRONTEND_PLAN.md |

## Score history

| Date | Weighted score | Win potential | Reviewer (self / fresh) | Main change since last |
|---|---|---|---|---|
| 19 Des | 8.1 proyeksi (Muxbox) | ≈3% (2–5%) | self, −1.0 diterapkan | ideasi |
| 19 Des | Muxbox dikoreksi → 7.4; Keyholder 8.1 proyeksi | ≈3% (2–5%) | self, −1.0 diterapkan | riset putaran 2: overlap field |
| 20 Des | 8.25 proyeksi (Keyholder gabungan) | ≈3,5% (3–5%) | self, −1.0 diterapkan | gabung dengan Upgrade Doctor (diff + readiness) |

## Blockers and open questions

- Selesai 20 Des: toolchain terpasang; parser meta/spec diperbaiki dengan `xdr.decodeStream` (SDK 17.4).
- `env.deployer().update_current_contract_wasm` deprecated di soroban-sdk 30 (masih mengimpor l.6) → ganti ke `update_current_contract` di P6.
- Report masih sampel pratinjau 7 kontrak (dilabel); fixture belum di-deploy (dilabel di UI).
- Field besar: 494 build per D-10 → peluang realistis rendah; user sudah diberi tahu di G1.
- User 18+ dan siap KYC Didit (ID + selfie) bila menang — asumsi ya.
