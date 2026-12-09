package agent_clearance

import rego.v1

default allow := false

risk_rank := {"low": 0, "medium": 1, "high": 2, "critical": 3, "unassessed": 3}
autonomy_rank := {"assistive": 0, "semi_automated": 1, "condition_based": 2, "event_triggered": 3, "fully_automated": 4}
human_rank := {"full_user_control": 0, "user_guided": 1, "shared_control": 2, "ai_initiated_with_approval": 3, "fully_automated": 4}

ctx := input.credential.business_context

# Absent or unrecognised values read as the most restrictive (credential standard, section 8.5).
risk := object.get(risk_rank, object.get(ctx, ["risk_classification", "value"], "unassessed"), 3)
autonomy := object.get(autonomy_rank, object.get(ctx, ["purpose", "autonomy_level"], ""), 4)
human := object.get(human_rank, object.get(ctx, ["purpose", "human_involvement_level"], ""), 4)

allow if {
	input.revocation.revoked == false
	count(input.revocation.revoked_scopes) == 0
	risk <= 2
	autonomy <= 3
	human <= 3
	models_ok
	input.credential.issuance_class in {"owned", "proxy"}
	data_ok
	people_ok
	input.upstream_cleared == true
}

models_ok if {
	"model" in object.get(ctx, ["composition", "complete"], [])
	every e in object.get(ctx, ["composition", "entries"], []) {
		model_entry_ok(e)
	}
}

model_entry_ok(e) if e.kind != "model"

model_entry_ok(e) if {
	e.kind == "model"
	object.get(risk_rank, object.get(e, ["risk_classification", "value"], "unassessed"), 3) <= 2
}

# An absent or empty list never passes, and an unrecognised value never satisfies the check.
data_ok if {
	used := object.get(ctx, ["purpose", "data_used"], [])
	count(used) > 0
	every v in used {
		v in {"public_info", "business_operational", "customer_interaction"}
	}
}

people_ok if {
	affected := object.get(ctx, ["purpose", "people_affected"], [])
	count(affected) > 0
	every v in affected {
		v in {"internal_team", "external_partners", "specific_customer_groups"}
	}
}

# Delegation: run this same policy on the upstream agent's credential and pass its result as input.upstream_cleared.
# Set it to true when no agent delegates to this one. A missing value denies, like every other missing value.
