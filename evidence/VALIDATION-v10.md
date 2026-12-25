# v10 validation (2026-12-25)
- Existing v5 evidence preserved; 13 historical transactions, no new transactions.
- v6 capture: 26 new reads, eight receipts/header/recheck all match, no new unique transaction claims.
- v7 fingerprint replay: 22 observations, 13 unique, 9 repeated, no conflicts. Compares receipt parties/status/gas and full log payloads plus parent and transaction list, not all RPC fields.
- v8 catalog: 172 distinct log rows, 107 decoded with pinned SDK address/ABI, unknown emitters explicit.
- v9 capture: 4 new reads, three exact-block log queries matched corresponding receipt logs. Single official GIWA operator.
- v10 dossier: 20 new core test cases plus 111 existing, all 131 passed; 2 simulated DOM tests passed, including expanded new UI coverage. CLI bundle/report/verify completed. No wallet access, transaction, network spend or deployment.
- Actual headless browser unavailable: system wrapper missing executable, official Playwright binary download failed 403; environment disconnected during alternate provisioning. Simulated DOM tests not equivalent to physical browser/visual validation.
- No Mainnet, Builder eligibility, independent consensus/receipt-trie or full index-completeness claims.
