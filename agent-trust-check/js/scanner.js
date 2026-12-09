/*
 * Algorithm Survival Tracker: scanner
 * Matches entries from a CycloneDX CBOM or a plain list of algorithm names
 * to the tracker's ratings. Works in the browser (window.AST) and in Node.
 * SPDX-License-Identifier: Apache-2.0
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AST = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Keys whose string values are worth matching in a CBOM. Matching every string
  // would pull in noise such as bom-refs, descriptions and file paths.
  const CBOM_KEYS = new Set(['name', 'algorithm', 'curve', 'parameterSetIdentifier', 'primitive', 'variant', 'algorithmName']);

  function collectCbom(node, out) {
    if (Array.isArray(node)) { node.forEach(n => collectCbom(n, out)); return out; }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === 'metadata') continue; // tool and author names, not algorithms
        if (typeof v === 'string' && CBOM_KEYS.has(k)) out.push(v);
        else if (v && typeof v === 'object') collectCbom(v, out);
      }
    }
    return out;
  }

  /** Turn pasted text into a list of candidate algorithm strings. */
  function extractEntries(text) {
    const t = String(text || '').trim();
    if (!t) return [];
    if (t[0] === '{' || t[0] === '[') {
      let j; try { j = JSON.parse(t); } catch (e) { j = undefined; /* fall through to plain text */ }
      if (j !== undefined) {
        // A bare list of names, or {"algorithms": [...]} (the Rego export's input), as well as a CycloneDX CBOM.
        const names = Array.isArray(j) ? j : (j && Array.isArray(j.algorithms) ? j.algorithms : []);
        return names.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()).concat(collectCbom(j, []));
      }
    }
    return t.split('\n')
      .filter(line => !line.trim().startsWith('#'))
      .join('\n')
      .split(/[\n,;\t]+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  function compile(data) {
    return data.matchers.map(m => ({ re: new RegExp(m.pattern, 'i'), id: m.id, note: m.note || '' }));
  }

  function worstRank(alg, data) {
    return Math.max(data.statuses[alg.classical.status].rank, data.statuses[alg.quantum.status].rank);
  }

  /**
   * Scan text against the tracker data.
   * Returns { hits: [{entry, algorithm, note, rank}], unmatched: [string] }, hits sorted worst first.
   */
  function scan(text, data) {
    const rules = compile(data);
    const byId = Object.fromEntries(data.algorithms.map(a => [a.id, a]));
    const seen = new Set();
    const hits = [];
    const unmatched = [];
    for (const raw of extractEntries(text)) {
      const entry = raw.trim();
      const key = entry.toLowerCase();
      if (!entry || seen.has(key)) continue;
      seen.add(key);
      const rule = rules.find(r => r.re.test(entry));
      if (!rule) { unmatched.push(entry); continue; }
      const algorithm = byId[rule.id];
      hits.push({ entry, algorithm, note: rule.note, rank: worstRank(algorithm, data) });
    }
    hits.sort((a, b) => b.rank - a.rank);
    return { hits, unmatched };
  }

  /** First sentence of an algorithm's action, for compact tables. */
  function shortAction(alg) {
    return alg.action.split('. ')[0].replace(/\.$/, '') + '.';
  }

  /*
   * Rego export. OPA evaluates regular expressions with RE2, which has no lookaround.
   * The two lookaheads in the matchers are rewritten as an equivalent consuming group:
   * (?![abc]) becomes ([^abc]|$) and (?=X) becomes (X). Whether a string matches is unchanged.
   */
  function toRE2(pattern) {
    const out = pattern
      .replace(/\(\?!\[([^\]]+)\]\)/g, '([^$1]|$)')
      .replace(/\(\?=/g, '(');
    if (/\(\?[!=<]/.test(out)) throw new Error('Unsupported lookaround in matcher: ' + pattern);
    return '(?i)' + out;
  }

  const AXES = ['classical', 'quantum'];
  const LEVELS = ['watch', 'weak', 'risk', 'broken'];

  function firstMatch(entry, rules) {
    const i = rules.findIndex(r => r.re.test(entry));
    return i < 0 ? null : rules[i];
  }

  function worstOn(alg, data, axes) {
    return Math.max(...axes.map(ax => data.statuses[alg[ax].status].rank));
  }

  // Fixed test inputs. Expected results are computed here by the JavaScript scanner,
  // so the generated OPA tests check that the policy and the scanner agree.
  const FIXTURE_LIST = ['RSA-2048', 'ECDSA-P256', 'X25519MLKEM768', 'AES-128-GCM', 'AES-256-GCM', 'SHA-256', 'SHA-1', 'ML-DSA-65',
    'secp384r1', 'Ed448', 'ES256', 'RS256', 'HAWK-512', 'SLH-DSA-SHA2-128s', 'TLS_AES_128_GCM_SHA256', 'DES-CBC',
    'sha1WithRSAEncryption', 'ffdh2048', 'md5', 'SHA-128x', 'rsassa-pss', 'Ed25519', 'not-a-real-algorithm'];
  const FIXTURE_CBOM = {
    bomFormat: 'CycloneDX', specVersion: '1.6',
    metadata: { tools: [{ name: 'rsa-inventory-tool' }] },
    components: [
      { type: 'cryptographic-asset', name: 'TLS server key', cryptoProperties: { algorithmProperties: { primitive: 'signature', curve: 'P-256' } } },
      { type: 'cryptographic-asset', name: 'AES-256-GCM' },
      { type: 'cryptographic-asset', name: 'ML-KEM-768' }
    ]
  };
  const FIXTURE_CLEAN = ['AES-256-GCM', 'SHA-384', 'ML-KEM-1024'];

  /**
   * Build an OPA/Rego v1 policy (and its tests) from the tracker data.
   * opts.threshold: 'watch' | 'weak' | 'risk' | 'broken' (deny at or above this rating)
   * opts.axes: ['classical'], ['quantum'] or both
   */
  function toRego(data, opts) {
    const o = Object.assign({ threshold: 'risk', axes: AXES.slice() }, opts || {});
    if (!LEVELS.includes(o.threshold)) throw new Error('threshold must be one of ' + LEVELS.join(', '));
    const axes = AXES.filter(a => o.axes.includes(a));
    if (!axes.length) throw new Error('choose at least one axis');
    const S = data.statuses, th = S[o.threshold].rank;
    const J = v => JSON.stringify(v);
    const ratings = {};
    for (const a of data.algorithms) ratings[a.id] = { name: a.name, classical: a.classical.status, quantum: a.quantum.status, evidence: { classical: a.classical.evidence, quantum: a.quantum.evidence }, action: shortAction(a) };
    const ranks = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.rank]));
    const labels = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.label]));
    const matchers = data.matchers.map(m => ({ re: toRE2(m.pattern), id: m.id, note: m.note || '' }));
    const ind = (s, n) => s.split('\n').map((l, i) => (i ? ' '.repeat(n) + l : l)).join('\n');

    const policy = `# Algorithm Survival Tracker policy, by Khadija Taki.
# Generated from the tracker's ratings as of ${data.asOf}. Regenerate when the ratings change.
# Denies any algorithm rated "${S[o.threshold].label}" or worse on ${axes.map(a => a === 'classical' ? 'classical and AI' : 'quantum').join(' or ')} attack.
#
# Input, either form (or both):
#   {"algorithms": ["RSA-2048", "ECDSA-P256", "AES-256-GCM"]}
#   a CycloneDX CBOM: name, algorithm, curve, parameterSetIdentifier, primitive,
#   variant and algorithmName values are read anywhere outside "metadata".
# Matching follows the tracker's scanner: the first matching rule wins, case-insensitive.
# The scanner also treats entries that differ only in letter case as one; this policy keeps both.
#
# Query: data.algorithm_survival.deny, .allow, .findings, .unmatched, .summary

package algorithm_survival

import rego.v1

as_of := ${J(data.asOf)}

threshold := ${J(o.threshold)}

axes := ${J(axes)}

ranks := ${ind(JSON.stringify(ranks, null, 2), 0)}

labels := ${ind(JSON.stringify(labels, null, 2), 0)}

ratings := ${ind(JSON.stringify(ratings, null, 2), 0)}

matchers := ${ind(JSON.stringify(matchers, null, 2), 0)}

cbom_keys := {"name", "algorithm", "curve", "parameterSetIdentifier", "primitive", "variant", "algorithmName"}

entries contains e if {
	some e in input.algorithms
	is_string(e)
	e != ""
}

entries contains v if {
	walk(input, [path, v])
	is_string(v)
	v != ""
	count(path) > 0
	path[count(path) - 1] in cbom_keys
	every p in path { p != "metadata" }
}

match_index(e) := min({i | some i, m in matchers; regex.match(m.re, e)})

worst(r) := max({ranks[r[ax]] | some ax in axes})

findings contains f if {
	some e in entries
	m := matchers[match_index(e)]
	r := ratings[m.id]
	f := {
		"entry": e,
		"id": m.id,
		"name": r.name,
		"classical": r.classical,
		"quantum": r.quantum,
		"evidence": r.evidence,
		"worst": worst(r),
		"note": m.note,
		"action": r.action,
	}
}

unmatched contains e if {
	some e in entries
	not match_index(e)
}

deny contains msg if {
	some f in findings
	f.worst >= ranks[threshold]
	msg := sprintf("%s matches %s: %s on classical and AI attack, %s on quantum attack. %s", [f.entry, f.name, labels[f.classical], labels[f.quantum], f.action])
}

default allow := false

allow if count(deny) == 0

summary := {
	"as_of": as_of,
	"checked": count(entries),
	"matched": count(findings),
	"denied": count(deny),
	"unmatched": count(unmatched),
}
`;

    // Expected results from the JavaScript scanner.
    const rules = data.matchers.map(m => ({ re: new RegExp(m.pattern, 'i'), id: m.id }));
    const byId = Object.fromEntries(data.algorithms.map(a => [a.id, a]));
    const expect = list => {
      const ids = {}, un = [];
      let denied = 0;
      for (const e of list) {
        const r = firstMatch(e, rules);
        if (!r) { un.push(e); continue; }
        ids[e] = r.id;
        if (worstOn(byId[r.id], data, axes) >= th) denied++;
      }
      return { ids, un, denied };
    };
    const L = expect(FIXTURE_LIST);
    const cbomEntries = collectCbom(FIXTURE_CBOM, []);
    const C = expect(cbomEntries);
    const K = expect(FIXTURE_CLEAN);

    const tests = `# Tests for the Algorithm Survival Tracker policy. Run: opa test . -v
# Expected values were computed by the tracker's JavaScript scanner (js/scanner.js),
# so passing tests mean the policy and the scanner agree on these inputs.

package algorithm_survival_test

import rego.v1

import data.algorithm_survival

fixture_list := {"algorithms": ${J(FIXTURE_LIST)}}

fixture_cbom := ${ind(JSON.stringify(FIXTURE_CBOM, null, 2), 0)}

test_list_matches_like_the_scanner if {
	fs := algorithm_survival.findings with input as fixture_list
	{f.entry: f.id | some f in fs} == ${J(L.ids)}
}

test_list_unmatched_like_the_scanner if {
	u := algorithm_survival.unmatched with input as fixture_list
	u == ${L.un.length ? `{${L.un.map(J).join(', ')}}` : 'set()'}
}

test_list_deny_count if {
	d := algorithm_survival.deny with input as fixture_list
	count(d) == ${L.denied}
}

test_cbom_reads_components_and_skips_metadata if {
	e := algorithm_survival.entries with input as fixture_cbom
	e == {${cbomEntries.map(J).join(', ')}}
}

test_cbom_deny_count if {
	d := algorithm_survival.deny with input as fixture_cbom
	count(d) == ${C.denied}
}

test_clean_inventory_${K.denied ? 'is_denied' : 'is_allowed'} if {
	${K.denied ? 'not ' : ''}algorithm_survival.allow with input as {"algorithms": ${J(FIXTURE_CLEAN)}}
}

test_empty_input_is_allowed if {
	algorithm_survival.allow with input as {}
}
`;
    return { policy, tests, options: { threshold: o.threshold, axes } };
  }

  return { scan, extractEntries, worstRank, shortAction, toRego, toRE2 };
});
