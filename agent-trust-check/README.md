# Agent Trust Check

A browser tool that verifies an AI agent's AI Passport and rates the cryptography it relies on.

- **Verifier and revocation caller** (`js/passport.js`): an independent JavaScript implementation of the verifier role of AI Passport v1 and the caller role of AI Passport Revocation Check v1 (ServiceNow, 1.0-draft.1). It passes that project's conformance suite: 81 of 81 verifier cases and 74 of 74 caller cases, run with the suite's own runner through `conformance/adapter.js`.
- **Cryptography outlook**: the Passport's signature algorithm, the issuer's keys and the content hash are rated with the Algorithm Survival Tracker ratings in `data/algorithms.json`.
- **Inventory rating**: paste the agent's CycloneDX CBOM to rate the algorithms it uses at run time.

Run the conformance suite yourself:

```bash
git clone https://github.com/ServiceNow/ai-passport
cd ai-passport
python3 conformance/run.py --role verifier --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
python3 conformance/run.py --role caller   --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
```

## Notices

Test vectors and the test key in `vectors/` come from the ServiceNow AI Passport conformance suite and are under the Apache License 2.0 (`vectors/LICENSE`). The code in this folder is under the Apache License 2.0. Built by Khadija Taki.
