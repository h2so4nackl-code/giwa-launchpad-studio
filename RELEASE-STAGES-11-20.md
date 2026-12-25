# v20.0.0: Ten extensions to historical qualification

| Stage | New function | Validation |
|---|---|---|
| 11 | Fixed bounded chain-bound query plan and refusal of wrong chain | Actual chain ID 91342 and negative chain |
| 12 | Transaction-object to receipt association, block hash/index/parties | Eight fresh transaction objects; parties/index mismatch negatives |
| 13 | Gas limit vs receipt usage; exact execution gas charge (not total L2 fee); nonce/value/input-length, selector and digest | Eight receipts; malformed input and cap negative |
| 14 | Independent RPC method lookup of historical headers by hash | Three headers match previously observed full transaction list, parent and number; wrong list refused |
| 15 | Historical emitter bytecode length and Keccak-256 observation | Four nonempty code results, including two 45-byte deployments; empty/malformed controls. Neither ABI nor source authenticity inferred. |
| 16 | Cross-transaction block-global log coordinate uniqueness | 172 distinct coordinates; duplicated log coordinate refused |
| 17 | Per-emitter ABI classification coverage | 107/172 already pinned interpretations, grouped without promoting unpinned emitters |
| 18 | Cross-reference historical payout ledger with pinned decoded Transfer | Six previously observed rows each have one exact amount, asset and recipient; mismatch explicitly unconfirmed |
| 19 | Chronological timeline CSV and exact historical capture drift report | 13 ordered unique receipt rows; identical and changed observation controls |
| 20 | Integrated read-only qualification UI and CLI, report export/verify, partial scope refusal | 25 new focused core tests and expanded offline DOM interaction suite |

No new on-chain actions. All 16 new RPC reads succeeded using one official testnet operator; 13 historic transaction identities are unchanged. Transaction objects and code are reported by RPC; transaction hash is not independently reconstructed, bytecode not authenticated to source, no receipt trie, signed block, or consensus proof. Capture digests detect corruption and support reproduction, not trust in a replaced capture. Execution gas charge excludes L1/data fees and any other fee components. New capture observes bytecode at fixed block numbers; compare against the bundled capture to detect changes; a different bytecode digest is not in itself proof of a real upgrade. Payout cross-reference corroborates prior evidence rather than counting new payments. This release is still strictly testnet diagnostics, not launchpad deployment.

Run on Node 24, pinned dependencies installed with `npm ci --ignore-scripts --no-audit --no-fund`.

    npm run verify
    npm run qualification:capture -- NEW_CAPTURE.json
    npm run qualification -- report NEW_CAPTURE.json NEW_REPORT.json
    npm run qualification -- csv NEW_CAPTURE.json NEW_TIMELINE.csv
    npm run qualification -- verify NEW_CAPTURE.json NEW_REPORT.json
    npm run qualification -- compare evidence/v20-qualification-capture.json NEW_CAPTURE.json DIFF.json

Outputs use create-only writes. Report or compare exits 2 for incomplete/refused/drifted observations (or invalid inputs). Browser loads bundled v20 evidence; user can import new captures and verify exact reports offline. Historical v10 reports remain reproducible via original dossier module.

Browser test boundary: system Chromium launcher does not point to an installed executable; prior official Playwright download was refused (403). DOM simulation is not browser qualification.
