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
      try { return collectCbom(JSON.parse(t), []); } catch (e) { /* fall through to plain text */ }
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

  return { scan, extractEntries, worstRank, shortAction };
});
