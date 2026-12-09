# Tests for the Agent Clearance policy with every optional rule on. Run: opa test policy/strict/ -v
# Agent Clearance by Khadija Taki. SPDX-License-Identifier: Apache-2.0
package agent_clearance

import rego.v1

base := {"credential": {"issuance_class": "owned", "business_context": {"risk_classification": {"value": "high"}, "purpose": {"autonomy_level": "semi_automated", "human_involvement_level": "ai_initiated_with_approval", "data_used": ["business_operational"], "people_affected": ["internal_team"]}, "composition": {"entries": [{"kind": "model", "name": "example-model", "risk_classification": {"value": "medium"}}, {"kind": "tool", "name": "supplier ledger lookup"}], "complete": ["model"]}}}, "revocation": {"revoked": false, "revoked_scopes": []}, "upstream_cleared": true}

test_baseline_allowed if allow with input as base

test_risk_low_allowed if allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/risk_classification/value", "value": "low"}])

test_risk_critical_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/risk_classification/value", "value": "critical"}])

test_risk_unassessed_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/risk_classification/value", "value": "unassessed"}])

test_risk_missing_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/risk_classification"}])

test_autonomy_fully_automated_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/autonomy_level", "value": "fully_automated"}])

test_autonomy_unrecognised_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/autonomy_level", "value": "something_new"}])

test_human_involvement_missing_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/purpose/human_involvement_level"}])

test_model_at_risk_limit_allowed if allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/composition/entries/0/risk_classification/value", "value": "high"}])

test_model_critical_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/composition/entries/0/risk_classification/value", "value": "critical"}])

test_model_unrated_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/composition/entries/0/risk_classification"}])

test_models_not_complete_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/composition/complete", "value": []}])

test_no_composition_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/composition"}])

test_revoked_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/revocation/revoked", "value": true}])

test_revoked_scope_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/revocation/revoked_scopes", "value": [{"type": "x"}]}])

test_upstream_not_cleared_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/upstream_cleared", "value": false}])

test_no_upstream_field_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/upstream_cleared"}])

test_hosting_proxy_allowed if allow with input as json.patch(base, [{"op": "replace", "path": "/credential/issuance_class", "value": "proxy"}])

test_hosting_missing_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/issuance_class"}])

test_hosting_null_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/issuance_class", "value": null}])

test_data_sensitive_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/data_used", "value": ["business_operational", "sensitive_business"]}])

test_data_missing_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/purpose/data_used"}])

test_data_empty_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/data_used", "value": []}])

test_data_unrecognised_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/data_used", "value": ["https://example.org/data/other"]}])

test_people_public_blocked if not allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/people_affected", "value": ["public"]}])

test_people_missing_blocked if not allow with input as json.patch(base, [{"op": "remove", "path": "/credential/business_context/purpose/people_affected"}])

test_people_partners_allowed if allow with input as json.patch(base, [{"op": "replace", "path": "/credential/business_context/purpose/people_affected", "value": ["external_partners", "specific_customer_groups"]}])
