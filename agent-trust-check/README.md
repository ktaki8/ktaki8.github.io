# Agent Clearance

A browser tool that checks whether an AI agent is cleared to act. It verifies the agent's signed credential (an open draft standard for AI agent credentials), reads its revocation answer and business context, rates the cryptography the credential relies on, and turns the result into an advisory brief with a Now, Next, Later roadmap. An animated fountain shows requests rising through the six checkpoints.

- **Verifier and revocation caller** (`js/verifier.js`): an independent JavaScript implementation of the verifier and revocation-caller roles of that standard (draft 1.0). It passes the standard's own conformance suite: 81 of 81 verifier cases and 74 of 74 caller cases, run with the suite's own runner through `conformance/adapter.js`.
- **Cryptography outlook**: the credential's signature algorithm, the issuer's keys and the content hash are rated with the Algorithm Survival Tracker ratings in `data/algorithms.json`.
- **Inventory rating**: paste the agent's CycloneDX CBOM to rate the algorithms it uses at run time.
- **Policy gate**: limits on risk, autonomy, human involvement, model composition, hosting, read with the specification's least-favourable rule, data used and people affected, plus a generated Rego policy. The `policy/` folder holds the default and strict policies with OPA test files: 17 of 17 and 27 of 27 passing in OPA 1.23.0 on December 9, 2026.
- **Delegation chain**: check the agent that directs this one; the chain is judged by its weakest link.
- **Sample agents**: six fictional agents signed with this project's own ES256 test key (`samples/agents.json`, built by `tools/make_samples.js`; the private key is never published).
- **Decision log and revocation review**: each decision is chained to the previous one by a SHA-256 hash, so edits, removals and reordering are detected; each decision is recorded with the credential revision, content hash and the revocation answer's state version and evaluation time, and a review flags decisions that let an agent act at or after a revocation time. Stored only in the browser.

Run the conformance suite yourself:

```bash
# from the folder of the credential standard and its conformance suite
python3 conformance/run.py --role verifier --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
python3 conformance/run.py --role caller   --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
```

## Notices

Test vectors and the test key in `vectors/` come from the credential standard's conformance suite and are under the Apache License 2.0 (`vectors/LICENSE`). Agent Clearance is designed and built by Khadija Taki. The code in this folder is under the Apache License 2.0.
