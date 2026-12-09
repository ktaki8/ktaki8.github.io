# Agent Clearance

A browser tool that checks whether an AI agent is cleared to act. It verifies the agent's signed credential (AI Passport v1 format), reads its revocation answer and business context, rates the cryptography the credential relies on, and turns the result into an advisory brief with a Now, Next, Later roadmap. An animated fountain shows requests rising through the six checkpoints.

- **Verifier and revocation caller** (`js/passport.js`): an independent JavaScript implementation of the verifier role of AI Passport v1 and the caller role of AI Passport Revocation Check v1 (ServiceNow, 1.0-draft.1). It passes that project's conformance suite: 81 of 81 verifier cases and 74 of 74 caller cases, run with the suite's own runner through `conformance/adapter.js`.
- **Cryptography outlook**: the credential's signature algorithm, the issuer's keys and the content hash are rated with the Algorithm Survival Tracker ratings in `data/algorithms.json`.
- **Inventory rating**: paste the agent's CycloneDX CBOM to rate the algorithms it uses at run time.
- **Policy gate**: limits on risk, autonomy, human involvement, model composition and hosting, read with the specification's least-favourable rule, plus a generated Rego policy (untested here: run it through OPA before use).
- **Delegation chain**: check the agent that directs this one; the chain is judged by its weakest link.
- **Decision log and revocation review**: each decision is recorded with the credential revision, content hash and the revocation answer's state version and evaluation time, and a review flags decisions that let an agent act at or after a revocation time. Stored only in the browser.

Run the conformance suite yourself:

```bash
git clone https://github.com/ServiceNow/ai-passport
cd ai-passport
python3 conformance/run.py --role verifier --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
python3 conformance/run.py --role caller   --adapter "node /path/to/agent-trust-check/conformance/adapter.js"
```

## Notices

Test vectors and the test key in `vectors/` come from the ServiceNow AI Passport conformance suite and are under the Apache License 2.0 (`vectors/LICENSE`). The code in this folder is under the Apache License 2.0. Built by Khadija Taki.
