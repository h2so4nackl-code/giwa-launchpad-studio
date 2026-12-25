# GIWA Launchpad Studio v20.0.0

Independent read-only diagnostics and offline launchpad preflight for developers using Ammora on GIWA Sepolia. It is not a token issuance service or exchange, and is not affiliated with either project.

## Quick start (source-only distribution)

Install Node.js 24.24.0 and run in the repository directory:

    npm ci --ignore-scripts --no-audit --no-fund
    npm run verify

Then open `dist/GIWA-Launchpad-Studio.html` from your own local build. The generated browser bundle and installed dependencies are not redistributed here. It needs no wallet or RPC access during browser use. The refresh commands are separately invoked, bounded read-only testnet RPC calls. No signing, writes, transaction submission, token launch or production deployment is implemented by this tool.

## Capabilities

- Historical configuration comparison, differential local preflight and reproducible reviews.
- Historical lifecycle and separate graduation/migration checks.
- Receipt screening, LP/FeeVault payout reconciliation, and explicit evidence workbench.
- Canonical transaction/receipt/header matching, event catalog, historical bytecode observations and exact fee transfer cross-references.
- Import/export and local verification of JSON reports and timeline CSV. No consensus or receipt-trie proof; observed bytecode is not source authentication.

## Final release checks

Clean locked installation with scripts disabled; final installation includes 23 packages (including two browser-test-only packages); typecheck, deterministic HTML rebuild, 156 core tests and two simulated DOM tests: **158 passed, 0 failed, 0 skipped** on Linux, Node 24.24.0. Built HTML SHA-256: `3f79fa559c79572c33b6ffeb1f8da340c208590de0bdb1fb8328d4a63df38941`. See `evidence/PUBLICATION-QUALIFICATION.md`. The source publication includes a minimal `ws` 8.23.0 override for [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), preserving SDK and viem versions; Studio uses HTTP, not WebSocket. See the qualification record for before/after audit results. The [hosted CI run for the tested source revision 9f4bd2e](https://github.com/h2so4nackl-code/giwa-launchpad-studio/actions/runs/51830402022) passed on Linux and Windows: 158/158 on each OS, zero known npm audit findings, exact offline qualification replay, plus 40 real Chromium browser assertions on Windows with desktop/mobile viewport simulations, zero HTTP requests and page errors. This is not a physical mobile-device test. The initial local simulated DOM results are distinct from the hosted browser test. CI runs only local build/replay tests, no network refresh or transaction workloads. Historical reports are retained; raw development logs are not republished.

The 16 historical read-only RPC results in v20 refer to existing public operations from the same GIWA operator, not new activity or independent consensus. Six historical payout asset rows are corroborated; no revenue claim. SDK 0.4.3 is pinned: the 0.4.4 migration remains blocked in the prior tested consumer. No Mainnet, Builder-program acceptance, independent security audit or financial guarantees are claimed.

## Licensing and dependency boundaries

This is a source-only publication. Vendored example helper files retain the Ammora Labs MIT text in `src/vendor/LICENSE`; pinned package notices stay in `licenses/`. Both SDK and math notices expressly caution that underlying Meteora DBC/DAMM v2 material is subject to non-commercial licensing and that the package MIT metadata does not establish commercial rights to third-party material. Do not redistribute a generated SDK-containing bundle or deploy commercially without resolving the relevant rights. See [SDK notice](licenses/@ammora-protocol-sdk-THIRD_PARTY_NOTICES.md) and [math notice](licenses/@ammora-protocol-math-THIRD_PARTY_NOTICES.md). Publication of original project code for inspection is not an additional license grant for third-party material.

### Optional real browser test

Playwright 1.66.1 is pinned as a development-only dependency. After the clean installation, run:

    npx --no-install playwright install chromium
    npm run build
    npm run test:browser

You may point `CHROMIUM_PATH` to an independently installed compatible Chromium executable. The harness explicitly keeps Chromium sandbox enabled, simulates desktop and mobile viewports offline, verifies local export/import/negative controls, rejects unexpected HTTP and wallet requests, and captures two screenshots locally. It is not a security audit. It was not executable on the Linux publication validation computer; the hosted Windows Chromium smoke job subsequently passed as recorded above. These are viewport simulations, not physical mobile-device tests.

## Detailed historical development documentation

## v20 historical release notes

Ten new functional milestones; see [RELEASE-STAGES-11-20.md](RELEASE-STAGES-11-20.md). 16 new actual historical RPC reads; 8 transaction objects, 3 headers by hash, 4 emitter code observations and chain ID. 25 new focused core tests including refusal controls. No new transaction, wallet or real funds. Open dist/GIWA-Launchpad-Studio.html locally.

## Historical v10 documentation

# GIWA Launchpad Studio v10.0.0 — reconciled review dossier

Five new functional milestones build on v5:

- v6: fresh read-only capture of eight known historical receipts with per-block header recheck (26 RPC calls).
- v7: compare normalized receipt contents including parties, status, gas, full logs, header parent and transaction list across the selected observations. 22 observations, 13 unique receipts, nine repeated; zero content conflicts.
- v8: deduplicated event catalog; 172 log rows, 107 decoded with pinned addresses and SDK ABIs. The rest remain unclassified or explicitly unpinned. ABI decoding is not bytecode authentication.
- v9: narrow exact-block, emitter, topic log-index probes (4 RPC calls including chain ID). Three receipt log payloads matched; this is not a full index audit.
- v10: offline review dossier combines these evidence scopes, filters the event catalog, exports and checks exact reports. Contradictions or missing index scope suppress the combined ledger. Offline HTML retains all v5 workflows.

Local commands (Node, pinned package-lock, install with npm ci --ignore-scripts):

    npm run verify
    npm run dossier -- bundle dossier.json
    npm run dossier -- report dossier.json report.json
    npm run dossier -- verify dossier.json report.json
    npm run dossier -- create CASE.json FRESH.json PROBES.json NEW_DOSSIER.json

To refresh the index sample only, `npm run logs:probe -- NEW_PROBES.json` performs four bounded read-only RPC calls on the documented GIWA Sepolia operator. It uses the bundled known receipts and does not search arbitrary addresses. Outputs refuse overwrite. For new generic receipt captures use existing receipt:screen; the bundled dossier is an exact historical sample.

Evidence: 131 core + two simulated DOM tests passed (20 new core cases). Browser test source expanded for desktop/mobile, but system Chromium wrapper lacked the binary; the official browser download was denied by server (403), and environment disconnected during alternative provisioning, so no successful real-browser test is claimed. No new transaction, wallet, signing or production deployment. Same operator RPC, not independent consensus or receipt trie verification. v5 report intentionally retained verbatim for historical reproducibility.

## Historical v5 documentation (retained for reproducibility)

# GIWA Launchpad Studio v5.0.0

A private, independent **read-only diagnostic and offline preflight application** for future launchpad operators. It is not a deployed exchange or a working token issuance service and does not qualify as a verified Builder submission.

Open `dist/GIWA-Launchpad-Studio.html` in a browser. No installation or wallet needed. Choose a historic Config, enter raw integer amounts and public recipient addresses, then run differential preflight. Export a JSON review and import it to reproduce the entire review. Default addresses are fictional placeholders. Do not use any of them to create actual Configs.

## Why this, rather than another generic launchpad?

- [NORI](https://x.com/NORIGIWA) advertises token launches on Ammora bonding curves and subsequent trading.
- [Open-source GIWA launchpad](https://github.com/awanhita/giwa-launchpad) already supports template-based Config creation, listing and token issuance.
- [Official launch guide](https://docs.ammora.org/guides/launchpad) already offers planning, preflight, migration and fee claims, and [fee-sharing guide](https://docs.ammora.org/guides/fee-sharing) defines receipt verification.
- Studio brings a narrower developer workflow together: pinned evidence from real historical registry reads, unpatched vs proposed-patch planning, a human-readable economics and roles review, and machine-reproducible review export with SDK release gate. We did not find that exact combined workflow in the reviewed sources. This is not an exhaustive novelty claim.

## Evidence and limits

The captured GIWA Sepolia chain 91342 block 44825043 contains 16 historical Configs. The snapshot digest protects against corruption, not dishonest RPC data or stale state. It was captured from one public RPC, not independently authenticated. The browser does not perform RPC requests. The separate refresh CLI described below reads only public chain state. The existing official planning helper is MIT-licensed, pinned to example repository revision f3867bb41b34515b4b816641e19a657303497345. The candidate contains a proposed local fix for [issue #10](https://github.com/AmmoraLabs/ammora-examples/issues/10), not an upstream-accepted fix. See included vendor LICENSE and package notices.

The SDK gate is a prior local result with exact installed SDK and consumer source identities: 0.4.3 compiles; 0.4.4 introduces eight diagnostics and three observed missing runtime surfaces. It is not a verdict on every SDK feature. This app deliberately pins 0.4.3. The 43 prior replay rows are 16 unchanged accepted unsigned plans, 20 both rejected, 4 disabled and 3 other modes, not 43 transactions. The current tool reproduces those rows and permits different user inputs offline. A matched review proves local reproducibility only. Amounts are raw exact integers, token decimals from the historical template; quote amounts are shown in raw units. Fee percentages describe policy, not earned or received income.

Studio exports neither new transaction calldata nor wallet actions. No wallet connection, signing, key material, allowance, spending, token creation, migration, new fee claim, public deployment or Mainnet execution occurred. This is a preparatory step. A connected product requires fresh network validation, authorized testnet wallets, transaction/receipt verification, security review and documented eligibility for the [Builder program](https://ammora.org/builders).

## Rebuild and tests

Node 24.24.0 was used. Install pinned dependencies without scripts:
`npm ci --ignore-scripts --no-audit --no-fund`
`npm run typecheck`
`npm run build`
`npm test`
`node --test tests/bundle.test.cjs`

Tests include the historical 43-row evidence set, 14 lifecycle stage checks with corruption/refusal controls, and the built app's preview/export/verify event handlers in a simulated DOM (not a real browser). An optional browser-test script is included; it requires Playwright and a working Chromium executable supplied via CHROMIUM_PATH. Real browser testing was unavailable on the build computer: Chromium was missing, and official Playwright binary download returned HTTP 403. No desktop/mobile visual approval is claimed.

## v0.2 live registry refresh

The new bundled sample was obtained on 25 December at 04:17:52 UTC from the primary public RPC: block 44827131, hash 0x85bce6172f3d0c9b704f199f0677bded10e264da9521c0603652b57f869dd6c9, exclusive nextConfigId 222. The prior 16 records match exactly (excluding the asOfBlock field). This is one RPC with SDK's 12-confirmation policy, not independently finalized evidence.

Run from the project directory (Node 24):

npm ci --ignore-scripts --no-audit --no-fund

npm run refresh -- my-pilot.json --pilot

Or sample the original 16 and up to 8 most recent registry IDs:

npm run refresh -- my-full-capture.json

The new CLI uses the two official endpoints listed in [GIWA documentation](https://docs.giwa.io/giwa-chain/en/get-started/connect-to-giwa). Both belong to GIWA and are not independent consensus witnesses. It checks chain ID, selects the earlier of two RPC-reported finalized heads, compares block hash, checks the SDK core bindings on both endpoints, compares exclusive Config-ID bound and all sampled Config fields at the same block, then repeats the block hash read. Any inconsistent, missing, refused or rate-limited read aborts without writing a capture. Requests are serialized and paced, with no automatic retries. Only read RPC methods are allowed. The CLI writes a new local file; it never sends or signs a transaction. The first unpaced full run was refused by the primary RPC at its rate limit and produced no accepted capture. Use the paced pilot as default for quick qualification.

Open the HTML and use “New bundled capture” or import the JSON produced by the CLI. This compares exact observed immutable fields, enabled status and other policy metadata; unobserved IDs are explicitly NOT_RECHECKED. Immutable drift blocks planning for that capture. The report binds to the selected block and checksum. Switch to the matching capture to verify its review; previous Studio 0.1/0.2 reports must be recomputed in their original version. A locally recomputed digest is not a signature, blockchain proof or guarantee the Config is currently enabled. Imported files are untrusted evidence, not authenticated by the application.

No key, wallet, funds, Mainnet operation, token issuance, claims or public publication occurred.

### Actual two-RPC pilot result
25 December 2026 04:20:52 UTC: both GIWA endpoints reported finalized block **44826222** with block hash **0x71ea8aa3171b35341cd0b3f05e6d9de6a436842a57733bcadb098d15e3956f42**. The four Configs #12–#15 were equal field-for-field at that block, core bindings and the registry bound matched, and the block hash was unchanged after the read. Next Config ID: 222. Both endpoints are the same operator; this is not independently verified finality. The finalized block is lower than the single-RPC 12-confirmation capture, as expected for distinct confirmation policies. 84 read calls: 2 chainID, 6 block reads, 76 eth_call. The full 24-ID dual-endpoint run was rate-limited; no full capture is claimed. Use the "Two-RPC finalized pilot (4)" button to reproduce these results; 12 original IDs are explicitly not rechecked by the pilot.

## v1.0 historical lifecycle inspection

The browser contains an offline replay of **one documented existing GIWA Sepolia launch (KGPT / Config #25)**, using official SDK 0.4.3 read-only ABI and receipt parsers. The source manifest is derived from [Ammora's published qualification report](https://github.com/AmmoraLabs/ammora-examples/blob/f3867bb41b34515b4b816641e19a657303497345/docs/FRESH-PARTNER-GIWA-039.md) and its machine-readable snapshot. The upstream launch was executed with SDK 0.3.9 on November 5, not by Studio. New inspection evidence was captured December 25, 2026 04:39:37 UTC, from the official [GIWA RPC](https://docs.giwa.io/giwa-chain/en/get-started/connect-to-giwa); it is not merely the upstream report. The source document SHA-256 is `1ace68019db28322b22c4d711ed4e58514ee6fda6eb3b0db8b6de43839817113`; its machine-readable input SHA-256 is `446a53260f19a65f4e325b371d21291cbc6a67ae0a420a42120f3b381cb7648e`.

In the HTML, section 5 shows the replay, allows examining each stage, exporting raw capture and inspection report, importing a newly refreshed capture, and verifying a saved report against the selected capture. A report that differs from exact local recomputation is refused. No network request is made from the browser.

For live refresh of this same bounded fixture:

`npm run lifecycle:refresh -- new-capture.json`

For offline replay:

`npm run lifecycle:replay -- evidence/lifecycle-capture.json my-new-report.json`

Use new output filenames. CLI outputs use create-only file writes. Both operations are keyless; refresh only invokes chain ID, block-header, receipt and eth_call reads. The query set is fixed; no arbitrary wallet addresses, networks, calldata or transaction IDs are accepted. It uses paced sequential requests with no retries. A failed request ends capture; the partial prefix is preserved and replayed as incomplete, never padded from bundled evidence. Offline replay returns exit 2 for incomplete/refused evidence. Neither command can submit a transaction.

### Actual captured results
- 39/39 read-only RPC results at the documented transaction/parent blocks, reported finalized head 44827394; 10 historical receipt coordinates matched their documented hashes and block-header inclusion indices. The final block hash was checked again.
- Config #25, launch factory receipt, curve buy/sell, terminal partial fill; unused input **999854498650 raw WETH units**, not a refund payment.
- Terminal block 40471496 status 2 and zero canonical pool: **READY only**.
- Separate migration transaction at block 40471573; positive base/quote/liquidity event; status 3, matching pool address and adapter registration. Subsequent pool buy and sell event from that same pool.
- Two historical FeeVault claims: WETH gross/transfer **7232101895479 raw**, KGPT gross/transfer **20408163 raw**. Claimed event + exact asset/recipient Transfer + before/after entitlement and recipient block balance increase matched. WETH is aggregate beneficiary/token revenue, never per-launch revenue. Block-balance delta corroborates the receipt; it is not a transaction-state proof.
- 14/14 stage checks matched in this fixture. This is diagnostic evidence about **past public testnet activity**, not a user launch, independent proof of finality, receipt-trie inclusion or trusted archival state. The same operator provides all lifecycle data. It cannot certify different assets, beneficiaries, transaction histories, LP claims, arbitrary launches, mainnet, or reward eligibility.

### Acceptance criteria and validation

The release is v1.0 for the bounded read-only diagnostic scope. SDK0.4.3 remains pinned; SDK0.4.4 migration remains blocked in the prior tested consumer. The existing preflight workflow remains intact, including historic captures and the dual-endpoint 4-record pilot. Full dual scan had rate-limit refusal and remains unclaimed. `npm run verify` runs types, build, 61 local core tests, and two distributed HTML tests with simulated DOM; all 63 pass. Negative tests cover invalid chain, receipt/hash/index/log forgery, premature readiness, missing payout transfer, changed balances, partial coverage, query modification and report tampering. Chromium executable was unavailable; actual browser rendering remains unvalidated. No public release, mainnet or user transactions.

## v2 → v5 development and qualification

| Milestone | Functionality added | Tests passed |
| --- | --- | --- |
| 1.0 | KGPT historic lifecycle, distinct readiness and migration, two FeeVault payments | 63 (61 + 2 simulated DOM) |
| 2.0 | Separate tAMM compounding migration fixture: state-before/after, historical adapter, registered pool, equal asset pair, block recheck | 73 (71 + 2) |
| 3.0 | Generic bounded public receipt screen, distinct success/revert/refused/unknown, duplicate protection, isolated Transfer-shaped event discovery | 85 (83 + 2) |
| 4.0 | Two concentrated LP historical claim proofs, balance and sampled ownership/principal checks, deduplicated asset/source payment ledger | 101 (99 + 2) |
| 5.0 | Unified explicit evidence case, cross-capture canonical coordinate conflict detection, report export/recheck/compare, no automatic substitution | 113 (111 + 2) |

All stage logs are retained. The final v5.0 scope is a **read-only, offline-replay diagnostic**, never a token issuance service or a Builder-qualified deployed launchpad. Previous Studio versions' preflight reports must be verified by their original version.

### v2: separate compounding model

[Official validation report](https://docs.ammora.org/guides/validation) lists the historical tAMM compounding migration receipt **0xa7f4b82a46295808dfe8b00a9c394bafb8cd546ce8083bea89962ef13a5639ff**. Studio freshly read and captured 17/17 RPC results. Five stage checks matched: migration receipt + positive amounts, ReadyToMigrate status 2 and zero pool at parent block, Migrated status 3 at 36778823, distinct historical adapter binding and registered pool (0x1EF92A6a9BB4bBed2b385Dd5E688F88e7965BCf8), corresponding base and quote assets, and header recheck. This is not a full lifecycle report for tAMM. No fabricated prior issuance or trades. This older fixture uses a different adapter from KGPT.

`npm run compounding:refresh -- new-compounding.json`

### v3: bounded receipt screen

Prepare a read-only command using one to eight distinct public transaction hashes in the HTML. The CLI accepts only these hashes on fixed GIWA Sepolia; no arbitrary chain, URL, calldata, method or wallet. It reads chain ID, reported finalized header and per-hash receipt/header/recheck. A missing or malformed response never certifies success. A canonical-looking reverted receipt is explicitly classified reverted, not successful (synthetic negative control tests); a Transfer-shaped log is not proof of actual token value or payment. The bundled generic sample is a projection of actual v2 evidence, not a second RPC scan or transaction.

`npm run receipt:screen -- capture my-receipts.json 0xa7f4b82a46295808dfe8b00a9c394bafb8cd546ce8083bea89962ef13a5639ff`

`npm run receipt:screen -- replay my-receipts.json my-screen-report.json`

### v4: LP and observed fee ledger

Studio freshly read 26/26 RPC results for two documented KGPT concentrated LP claims, at blocks 40472147 and 40472461. 10/10 stage checks matched. LP NFTs #35 and #37: manager receipt event, exact recipient transfers, exact prior/current-block asset balance deltas, owner, position pool, position ID and unchanged sampled principal, plus block recheck. The stored fee fields are not necessarily full accrued entitlement. The LP rows are historical, not new payments. Two LP claims yielded four distinct asset rows: KGPT raw 49,999 and 29,999; WETH raw 4,999,999 and 2,999,999. Combined with v1 FeeVault sample, ledger has six asset payments and four subtotals by asset/recipient/source. Do not combine fee types or currencies into a fiat value. WETH FeeVault is aggregate beneficiary/token revenue, not per-launch income. Conflicting duplicate asset/recipient/transaction coordinates excluded; identical duplicates counted once; incomplete source excluded from subtotals. No claim that sample is all fees.

`npm run lp:refresh -- new-lp.json`

### v5: explicit evidence workbench

The bundled case has four capture slots (KGPT lifecycle, tAMM compounding, LP claims, projected generic receipt screen); 13 unique existing receipt coordinates (10 + 1 + 2; projected receipt not counted again). Clear or replace the selected slot with an imported capture. Invalid import clears the case, never silently restores bundled evidence. Missing sources remain missing. Conflicting canonical block hash or same transaction at differing coordinates refuses the case and suppresses combined fee totals. Save the case and report separately; verify a report by recomputing from matching case. Compare against bundled case by capture digest and classification; differing samples are not a chain regression.

`npm run workbench -- bundle my-case.json`

`npm run workbench -- report my-case.json my-report.json`

`npm run workbench -- verify my-case.json my-report.json`

`npm run workbench -- create partial-case.json lifecycle=evidence/lifecycle-capture.json`

`npm run workbench -- compare my-case.json partial-case.json diff.json`

Refresh scripts use fixed official primary GIWA Sepolia endpoint, allowlisted read methods, bounded request count and paced sequential traffic without retry. A failure stops and preserves explicit partial evidence (no blind retry). Registry two-endpoint pilot is unchanged from previous release and does not establish independent consensus. No actual user transaction, wallet access, key, signature, fund movement, approval, launch, deploy, publication or Mainnet support. All captures and checksums are bundled, not independently authenticated. Real browser binary unavailable; HTML interaction verification uses simulated DOM.

