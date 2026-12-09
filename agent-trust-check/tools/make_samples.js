#!/usr/bin/env node
/*
 * Builds samples/agents.json: fictional AI agent credentials signed with this project's own
 * ES256 test key, for the Agent Clearance examples. The private key stays in
 * tools/.sample-key.json, which is never published; delete it to rotate the key.
 * Agent Clearance by Khadija Taki. SPDX-License-Identifier: Apache-2.0
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { webcrypto } = require('crypto');
const subtle = webcrypto.subtle;
const APV = require('../js/passport.js');

const ISSUER = 'https://issuer.agent-clearance.example';
const IDP = 'https://login.agent-clearance.example/tenant-7';
const KID = 'ac-2026-12';
const KEYFILE = path.join(__dirname, '.sample-key.json');
const OUT = path.join(__dirname, '..', 'samples', 'agents.json');
const b64u = b => Buffer.from(b).toString('base64url');

async function key() {
  if (fs.existsSync(KEYFILE)) {
    const jwk = JSON.parse(fs.readFileSync(KEYFILE, 'utf8'));
    return { priv: await subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), pub: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
  }
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await subtle.exportKey('jwk', kp.privateKey);
  fs.writeFileSync(KEYFILE, JSON.stringify(jwk), { mode: 0o600 });
  return { priv: kp.privateKey, pub: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
}

async function sign(priv, payload) {
  const prot = b64u(JSON.stringify({ alg: 'ES256', kid: KID, typ: 'JOSE' }));
  const msg = prot + '.' + b64u(APV.jcs(payload));
  const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, new TextEncoder().encode(msg)));
  return Object.assign({}, payload, { signatures: [{ protected: prot, signature: b64u(sig) }] });
}

const person = (role, ref, name) => ({ role, principal: 'urn:agent-clearance:principal:' + ref, name });
function agent(o) {
  return {
    schema_version: '1', subject: o.subject, subject_type: o.type || 'agent', issuer: ISSUER,
    issuance_class: o.hosting, revision: o.revision || 1, name: o.name, description: o.description,
    issued_at: '2026-12-01T09:00:00Z', valid_from: '2026-12-01T00:00:00Z', valid_to: '2027-02-28T00:00:00Z',
    status: { revocation_check: { uri: ISSUER + '/revocation?subject={subject}' } },
    bindings: [{ authority: { id: IDP, name: 'Example workforce IdP' }, identifier: o.binding, type: 'agent_id' }],
    business_context: Object.assign({
      accountable: o.accountable,
      org_unit: { id: 'urn:agent-clearance:org:' + o.org[0], name: o.org[1] },
      vendor: { entity: 'urn:agent-clearance:vendor:' + o.vendor[0], name: o.vendor[1] },
      purpose: o.purpose,
      composition: o.composition
    }, o.risk === undefined ? {} : { risk_classification: { value: o.risk } })
  };
}
const answer = (subject, revoked, reason) => ({ status: 200, body: Object.assign({ subject, revoked, revoked_scopes: [], min_required_revision: 1, evaluated_at: '2026-12-09T05:00:00Z', state_version: revoked ? 4 : 2 }, reason ? { reason } : {}) });

const MODEL = (id, name, risk) => Object.assign({ id: 'urn:agent-clearance:component:' + id, kind: 'model', name, vendor: { entity: 'urn:agent-clearance:vendor:v-ml', name: 'Example model vendor' } }, risk ? { risk_classification: { value: risk } } : {});
const TOOL = (id, name) => ({ id: 'urn:agent-clearance:component:' + id, kind: 'tool', name });

const AGENTS = [
  { id: 'A1', label: 'IT ticket triage (low risk)', a: { subject: 'a1f0c3e2b7d94e1a', name: 'IT ticket triage assistant', description: 'Suggests categories and owners for internal IT tickets.', hosting: 'owned', binding: 'agent-it-triage', risk: 'low',
      accountable: [person('owner', 'p-it-dir', 'IT Service Director'), person('manager', 'p-it-ops', 'Service Desk Operations Team')], org: ['it', 'IT Services'], vendor: ['v-int', 'Internal platform team'],
      purpose: { intended_outcome: 'efficiency_boost', usage_area: ['it_security', 'internal_operations'], output_type: ['recommendations'], people_affected: ['internal_team'], data_used: ['business_operational'], interaction_type: 'user_facing_recommendations', human_involvement_level: 'user_guided', autonomy_level: 'assistive', additional_details: 'Routes internal IT tickets; a person confirms every assignment.' },
      composition: { entries: [MODEL('m-small', 'example-small-model', 'low'), TOOL('t-itsm', 'ticket system lookup')], complete: ['model', 'tool'] } }, revocation: false },
  { id: 'A2', label: 'Clinical notes summarizer (high risk, sensitive data)', a: { subject: 'b2e8d4a1c6f35b20', name: 'Clinical notes summarizer', description: 'Drafts visit summaries from clinician notes for review.', hosting: 'proxy', binding: 'agent-notes-sum', risk: 'high',
      accountable: [person('owner', 'p-cmo', 'Chief Medical Information Officer'), person('manager', 'p-clin-ai', 'Clinical AI Operations Team')], org: ['clin', 'Clinical Services'], vendor: ['v-health', 'Example clinical AI vendor'],
      purpose: { intended_outcome: 'quality_enhancement', usage_area: ['customer_services'], output_type: ['insights_summaries', 'generated_content'], people_affected: ['specific_customer_groups'], data_used: ['sensitive_business', 'customer_interaction'], interaction_type: 'background_support', human_involvement_level: 'ai_initiated_with_approval', autonomy_level: 'semi_automated', additional_details: 'A clinician approves every summary before it enters the record.' },
      composition: { entries: [MODEL('m-med', 'example-medical-model', 'high'), TOOL('t-ehr', 'records read access')], complete: ['model'] } }, revocation: false },
  { id: 'A3', label: 'Autonomous payments agent (critical risk)', a: { subject: 'c3a9f1e7d2b86c31', name: 'Autonomous payments agent', description: 'Schedules and releases supplier payments.', hosting: 'owned', binding: 'agent-payments', risk: 'critical',
      accountable: [person('owner', 'p-cfo', 'Chief Financial Officer'), person('manager', 'p-treas', 'Treasury Operations Team')], org: ['fin', 'Finance'], vendor: ['v-int', 'Internal platform team'],
      purpose: { intended_outcome: 'task_automation', usage_area: ['finance_accounting'], output_type: ['automated_decisions', 'system_actions'], people_affected: ['external_partners'], data_used: ['business_operational', 'sensitive_business'], interaction_type: 'no_direct_interaction', human_involvement_level: 'fully_automated', autonomy_level: 'fully_automated', additional_details: 'Releases payments under a daily limit without per-payment approval.' },
      composition: { entries: [MODEL('m-large', 'example-large-model', 'high'), TOOL('t-bank', 'payment rail API')], complete: ['model', 'tool'] } }, revocation: false },
  { id: 'A4', label: 'Procurement negotiator (revoked by governance)', a: { subject: 'd4b0a2f8e3c97d42', name: 'Procurement negotiator', description: 'Negotiates renewal terms with suppliers by email.', hosting: 'proxy', binding: 'agent-procure', risk: 'medium',
      accountable: [person('owner', 'p-cpo', 'Chief Procurement Officer'), person('manager', 'p-sourcing', 'Strategic Sourcing Team')], org: ['proc', 'Procurement'], vendor: ['v-neg', 'Example negotiation vendor'],
      purpose: { intended_outcome: 'task_automation', usage_area: ['supply_chain', 'external_partner_ecosystem'], output_type: ['generated_content', 'system_actions'], people_affected: ['external_partners'], data_used: ['business_operational'], interaction_type: 'chat', human_involvement_level: 'shared_control', autonomy_level: 'event_triggered', additional_details: 'Approval withdrawn after a contract-terms incident.' },
      composition: { entries: [MODEL('m-large', 'example-large-model', 'medium')], complete: ['model'] } }, revocation: 'governance_withdrawn' },
  { id: 'A5', label: 'Public chat agent (gaps in its record)', a: { subject: 'e5c1b3a9f4d08e53', name: 'Public website chat agent', description: 'Answers visitor questions on the public website.', hosting: undefined, binding: 'agent-web-chat', risk: 'medium',
      accountable: [person('owner', 'p-cxo', 'Customer Experience Director'), person('manager', 'p-digital', 'Digital Channels Team')], org: ['cx', 'Customer Experience'], vendor: ['v-chat', 'Example chat vendor'],
      purpose: { intended_outcome: 'customer_experience', usage_area: ['customer_services'], output_type: ['generated_content'], people_affected: ['public'], interaction_type: 'chat', human_involvement_level: 'shared_control', autonomy_level: 'condition_based', additional_details: 'Data used and hosting are not yet recorded.' },
      composition: { entries: [MODEL('m-chat', 'example-chat-model', 'medium'), TOOL('t-kb', 'knowledge base search')], complete: ['tool'] } }, revocation: false },
  { id: 'A6', label: 'Workflow orchestrator (delegates to others)', a: { subject: 'f6d2c4b0a5e19f64', name: 'Workflow orchestrator', description: 'Plans multi-step work and hands tasks to other agents.', hosting: 'owned', binding: 'agent-orchestrator', risk: 'high',
      accountable: [person('owner', 'p-coo', 'Chief Operating Officer'), person('manager', 'p-auto', 'Automation Centre of Excellence')], org: ['ops', 'Operations'], vendor: ['v-int', 'Internal platform team'],
      purpose: { intended_outcome: 'task_automation', usage_area: ['internal_operations'], output_type: ['system_actions'], people_affected: ['internal_team'], data_used: ['business_operational'], interaction_type: 'no_direct_interaction', human_involvement_level: 'ai_initiated_with_approval', autonomy_level: 'event_triggered', additional_details: 'Starts other agents when tickets or events arrive.' },
      composition: { entries: [MODEL('m-large', 'example-large-model', 'high'), TOOL('t-queue', 'task queue')], complete: ['model', 'tool'] } }, revocation: false }
];

(async () => {
  const k = await key();
  const jwks = { keys: [Object.assign({ kid: KID, alg: 'ES256', use: 'sig' }, k.pub)] };
  const out = { note: 'Fictional sample agents for Agent Clearance, signed with this project’s ES256 test key. Not real organisations or people.', issuer: ISSUER, check_time: '2026-12-09T12:00:00Z', jwks, agents: [] };
  for (const s of AGENTS) {
    const cred = await sign(k.priv, JSON.parse(JSON.stringify(agent(s.a))));
    const rev = answer(s.a.subject, !!s.revocation, s.revocation || null);
    const r = await APV.verify({ passport: cred, now: out.check_time, revocation: rev }, jwks, ISSUER);
    out.agents.push({ id: s.id, label: s.label, credential: cred, revocation: rev, expected: r.outcome });
    console.log(s.id, r.outcome, r.step, r.why);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
})();
