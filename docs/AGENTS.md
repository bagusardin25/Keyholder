# Keyholder — Stellar Hacks: Full Orbit

This is a hackathon entry run with the **hackathon-win** skill. Before doing anything, read `HACKATHON_STATE.md` (phase, what is waiting, next action). If the skill is available, use it; if not, read `~/.claude/skills/hackathon-win/SKILL.md`.

## Event essentials

- Event: Stellar Hacks: Full Orbit — https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
- Deadline: 2026-12-29 20:00 UTC = Rab 30 Des 03:00 WIB · Submit by: Sel 29 Des 21:00 WIB · Feature freeze: Sen 28 Des 03:00 WIB
- Track: satu peringkat umum, top-10 dibayar dalam XLM ($3,000 / $2,000 / $1,250 / $1,000 / $750 / 5× $400)
- Video: opsional · Wajib: repo publik + jalan di Stellar (testnet/mainnet, contract ID atau tx hash) + "How to run"

## Binding rules (verbatim, with source)

1. "Only work done during the submission period is scored. Your repository as it stood at the deadline is what gets judged." — https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules
2. "Something that runs on Stellar. Testnet or mainnet, your choice. Include your contract IDs or a few transaction hashes so judges can verify it." — /detail
3. "put your setup steps, any environment variables (no secrets) and the one command that starts your demo in a "How to run" section of your README or an AGENTS.md file." — /detail
4. "Claims the judges can't confirm count as not done." / "If something is unfinished or mocked, say so." — /rules, /detail
5. "Any attempt to manipulate the judging disqualifies the project. This includes hidden or misleading content meant to influence how a submission is evaluated, fake or borrowed on-chain evidence, and using several accounts." — /rules

## Judging (official weights, /100)

- Working product 30 — "Does it build, run and do what your README says?"
- Innovation 25 — "Is this new for Stellar, or a real twist on a known idea?"
- Market fit 25 — "Who is it for, and would they actually use it?"
- Code quality 20 — "Would another developer trust it and build on it?"

## Sponsor technology

| Tech | Required? | Docs |
|---|---|---|
| Stellar testnet/mainnet (Protocol 30 "Bell") | required (harus jalan di Stellar) | https://developers.stellar.org/ |
| Stellar CLI 30.0.1 · Soroban Rust SDK 30.0.0 · JS SDK 17.4.0 (Node ≥ 22.12) | versi yang diminta | https://developers.stellar.org/docs/networks/software-versions |
| CAP-84 W address, CAP-87 ML-DSA, x402, MPP, Smart Account Kit, oracles, CCTP | optional | lihat COMPETITION_DETAIL.md §7 |

## Locked stack and Product Core (after PRD approval)

- Stack (dikunci di G2, 20 Des): TypeScript strict + pnpm workspaces (Node ≥ 22.12, `@stellar/stellar-sdk` 17.4.0) · `packages/analyzer` (library murni) · `apps/cli` · `apps/web` (Next.js App Router + Tailwind, Vercel) · `contracts/` (Rust soroban-sdk 30, `wasm32v1-none`, fixture di testnet) · tanpa DB · mainnet read-only
- Product Core: see PRD.md §1. Do not change it without the user's OK.

## Conventions

- Docs language: Bahasa Indonesia; judge-facing text (README, SUBMISSION, video): English.
- Secrets live in `.env` (never committed); keep `.env.example` current. Never commit testnet secret keys either.
- Mock or fixture data is labelled in the UI and README.
- Every claim in README/SUBMISSION points to evidence (file, test, URL, contract ID, tx hash). Unrun = "not yet".
- README/AGENTS.md hanya berisi instruksi menjalankan proyek — tidak ada teks yang ditujukan untuk memengaruhi penilai (aturan diskualifikasi #5).
- No commit, push, deploy, public repo or submission without the user's OK.
- After each phase, update HACKATHON_STATE.md.

## How to run

- Requirements: Node ≥ 22.12, pnpm 10. No environment variables, no API keys (public Soroban RPC with fallback).
- `pnpm install` → `pnpm dev` (web on http://localhost:3100) · CLI: `pnpm keyholder inspect <contractId> [--network testnet] [--json]`, `pnpm keyholder diff <contractId> new.wasm`.
- Checks: `pnpm typecheck`, `pnpm test`, `pnpm build`; contracts: `cd contracts && cargo test`, Wasm via `stellar contract build --package vault [--features v2|immutable]` (needs Rust + Stellar CLI 30.0.1).
- Recorded example data: `pnpm record` (writes `apps/web/src/data/recorded/`). Fixture Wasm for the Diff sample lives in `fixtures/wasm/` and `apps/web/public/fixtures/`.
- Layout: `packages/analyzer` (pure library, all Stellar reads) · `apps/cli` · `apps/web` (Next.js 16 + Tailwind 4) · `contracts/` (soroban-sdk =30.0.0) · `scripts/`.
