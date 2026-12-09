/*
 * Agent Clearance: verifier and revocation caller for AI Passport v1 credentials
 *
 * Implements the verifier role of AI Passport v1 and the caller role of
 * AI Passport Revocation Check v1 (github.com/ServiceNow/ai-passport, 1.0-draft.1),
 * following the structure of that project's reference implementation
 * (conformance/vectors/generate.py, Apache License 2.0). Works in the browser and in
 * Node 18+ (Web Crypto). Every function that verifies a signature is async.
 *
 * SPDX-License-Identifier: Apache-2.0
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.APV = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const subtle = (typeof crypto !== 'undefined' && crypto.subtle) ||
    (typeof require === 'function' ? require('crypto').webcrypto.subtle : null);

  const SAFE_INT = 2 ** 53 - 1;
  const SKEW = 300;                 // Passport v1 section 14: at most 5 minutes
  const IRREVERSIBLE_REUSE = 5;     // Revocation Check v1 section 5.3
  const REQUIRED = ['schema_version', 'subject', 'subject_type', 'issuer', 'revision',
    'valid_from', 'valid_to', 'status', 'bindings', 'business_context'];
  const REJECTED_HEADER = ['b64', 'crit'];
  const RESOLVERS = ['authentication', 'configured_mapping'];
  const SUBJECT_TYPES = ['agent', 'harness', 'tool_server', 'model_endpoint'];

  // ---------- strict JSON (RFC 7493: no duplicate names, no lossy integers) ----------
  class JsonError extends Error {}

  /** Parse JSON text, rejecting duplicate member names and integers outside +-(2^53-1). */
  function strictJson(text) {
    let i = 0;
    const s = String(text);
    const ws = () => { while (i < s.length && ' \t\n\r'.includes(s[i])) i++; };
    const fail = (m) => { throw new JsonError(m + ' at ' + i); };
    function value() {
      ws();
      const c = s[i];
      if (c === '{') return object();
      if (c === '[') return array();
      if (c === '"') return string();
      if (c === '-' || (c >= '0' && c <= '9')) return number();
      if (s.startsWith('true', i)) { i += 4; return true; }
      if (s.startsWith('false', i)) { i += 5; return false; }
      if (s.startsWith('null', i)) { i += 4; return null; }
      return fail('unexpected token');
    }
    function object() {
      i++; const o = {}; const seen = new Set(); ws();
      if (s[i] === '}') { i++; return o; }
      for (;;) {
        ws(); if (s[i] !== '"') fail('expected name');
        const k = string();
        if (seen.has(k)) fail('duplicate member ' + k);
        seen.add(k); ws();
        if (s[i] !== ':') fail('expected :'); i++;
        o[k] = value(); ws();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === '}') { i++; return o; }
        fail('expected , or }');
      }
    }
    function array() {
      i++; const a = []; ws();
      if (s[i] === ']') { i++; return a; }
      for (;;) {
        a.push(value()); ws();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ']') { i++; return a; }
        fail('expected , or ]');
      }
    }
    function string() {
      const m = /^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/.exec(s.slice(i));
      if (!m) fail('bad string');
      i += m[0].length;
      return JSON.parse(m[0]);
    }
    function number() {
      const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(i));
      if (!m) fail('bad number');
      i += m[0].length;
      const n = Number(m[0]);
      if (/^-?\d+$/.test(m[0]) && (Math.abs(n) > SAFE_INT || !Number.isSafeInteger(n))) fail('integer out of range');
      if (!Number.isFinite(n)) fail('number out of range');
      return n;
    }
    const v = value(); ws();
    if (i !== s.length) fail('trailing data');
    return v;
  }

  function badText(str) {
    for (const ch of str) {
      const c = ch.codePointAt(0);
      if ((c >= 0xD800 && c <= 0xDFFF) || (c >= 0xFDD0 && c <= 0xFDEF) || (c & 0xFFFE) === 0xFFFE) return true;
    }
    return false;
  }

  /** True if v holds what RFC 7493 forbids. */
  function notIJson(v) {
    if (v === null || typeof v === 'boolean') return false;
    if (typeof v === 'number') return !Number.isFinite(v) || (Number.isInteger(v) && Math.abs(v) > SAFE_INT);
    if (typeof v === 'string') return badText(v);
    if (Array.isArray(v)) return v.some(notIJson);
    if (typeof v === 'object') return Object.entries(v).some(([k, x]) => badText(k) || notIJson(x));
    return true;
  }

  // ---------- RFC 8785 canonical form ----------
  function jcs(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(jcs).join(',') + ']';
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + jcs(v[k])).join(',') + '}';
  }

  // ---------- base64url and crypto ----------
  const enc = new TextEncoder();
  function b64uEncode(bytes) {
    let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64uDecode(str) {
    if (typeof str !== 'string' || !/^[A-Za-z0-9_-]*$/.test(str) || str.length % 4 === 1) throw new JsonError('bad base64url');
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - str.length % 4) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }
  async function es256Verify(jwk, message, sig) {
    if (sig.length !== 64) return false;
    try {
      const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, ext: true },
        { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, enc.encode(message));
    } catch (e) { return false; }
  }
  async function sha256b64u(text) {
    return b64uEncode(new Uint8Array(await subtle.digest('SHA-256', enc.encode(text))));
  }

  // ---------- times and origins ----------
  const RFC3339 = /^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/;
  function ts(s) {
    if (typeof s !== 'string' || !RFC3339.test(s)) throw new JsonError('not an RFC 3339 time');
    const t = Date.parse(s.toUpperCase());
    if (Number.isNaN(t)) throw new JsonError('bad time');
    return t / 1000;
  }
  function origin(url) {
    if (typeof url !== 'string') return null;
    let u; try { u = new URL(url.replace('{subject}', 'x')); } catch (e) { return null; }
    const scheme = u.protocol.replace(':', '').toLowerCase();
    if (!u.hostname) return null;
    const port = u.port ? Number(u.port) : ({ https: 443, http: 80 })[scheme];
    return scheme + '://' + u.hostname.toLowerCase() + ':' + port;
  }

  // ---------- revocation caller (Revocation Check v1 section 5, 6) ----------
  const count = v => Number.isInteger(v) && v >= 0;
  function validAnswer(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return false;
    for (const m of ['subject', 'revoked', 'revoked_scopes', 'min_required_revision', 'evaluated_at', 'state_version']) if (!(m in b)) return false;
    if (!(b.subject === null || typeof b.subject === 'string') || !count(b.state_version) || typeof b.evaluated_at !== 'string') return false;
    try { ts(b.evaluated_at); } catch (e) { return false; }
    return true;
  }
  function maxAge(cc) {
    if (typeof cc !== 'string') return null;
    let life = null;
    for (const d of cc.split(',').map(x => x.trim().toLowerCase()).filter(Boolean)) {
      if (d === 'no-store' || d === 'no-cache') return 0;
      if (d.startsWith('max-age=') && life === null) {
        if (!/^\d+$/.test(d.slice(8))) return null;
        life = parseInt(d.slice(8), 10);
      }
    }
    return life;
  }

  /**
   * Decide on one revocation answer. Returns {outcome: proceed|deny|refetch, why}.
   * received: {status, body | body_text, headers?, reused?, irreversible?, cache_expired?, issuer?} or {error}
   */
  function caller(received, held, previous, asked, now, previousExpired) {
    const r = received || {};
    const no = why => ({ outcome: 'deny', why });
    if ('error' in r) return no('Unable to ask the responder (' + r.error + '). Unable to ask means deny.');
    if (r.status !== 200) return no('The responder answered HTTP ' + r.status + '. Anything but 200 means deny.');
    let body = r.body;
    if ('body_text' in r) { try { body = strictJson(r.body_text); } catch (e) { return no('The answer is not valid I-JSON (' + e.message + ').'); } }
    if (!validAnswer(body)) return no('The answer is missing a required member or has the wrong type. An absent "revoked" is not false.');
    let mr = body.min_required_revision;
    if (!count(mr)) return no('min_required_revision is not a non-negative integer.');
    if (r.cache_expired) return no('The answer is past its Cache-Control lifetime.');
    if ('headers' in r || r.reused) {
      const h = {}; for (const [k, v] of Object.entries(r.headers || {})) h[k.toLowerCase()] = v;
      const life = maxAge(h['cache-control']);
      if (r.reused && life === null) return no('The answer carried no reusable lifetime, so it cannot be applied again.');
      const age = h.age;
      if (life === null && age !== undefined && String(age) !== '0') return no('No Cache-Control lifetime and a non-zero Age: stale on arrival.');
      if (life !== null && age !== undefined && (!/^\d+$/.test(String(age)) || parseInt(age, 10) >= life)) return no('The answer was already stale on arrival (Age at or past max-age).');
      if (now != null && ts(now) - ts(body.evaluated_at) > (life || 0) + SKEW) return no('evaluated_at is too old for this answer’s lifetime.');
      if (r.reused && r.irreversible && (now == null || ts(now) - ts(body.evaluated_at) > IRREVERSIBLE_REUSE)) return no('A reused answer is too old for an irreversible action.');
    }
    if (previous && body.subject === previous.subject) {
      if (body.state_version < previous.state_version) {
        if (previousExpired) return no('An older answer arrived and the newer one has expired.');
        body = previous;
      } else if (body.state_version === previous.state_version && !previousExpired) {
        body = Object.assign({}, body, {
          revoked: body.revoked !== false || previous.revoked !== false,
          min_required_revision: Math.max(mr, previous.min_required_revision),
          revoked_scopes: [].concat(previous.revoked_scopes, body.revoked_scopes)
        });
      }
    }
    mr = body.min_required_revision;
    if (body.subject === null) return no('The responder could not resolve the subject' + (body.reason ? ' (' + body.reason + ')' : '') + '.');
    if (asked && 'subject' in asked && body.subject !== asked.subject) return no('The answer is about a different subject than the one asked.');
    if (held && 'issuer' in held && 'issuer' in r && r.issuer !== held.issuer) return no('The answer came from another issuer.');
    if (held && body.subject !== held.subject) return no('The answer is about a different subject than the credential.');
    if (body.revoked !== false) return no('Revoked' + (body.reason ? ': ' + body.reason : '') + '. Only the literal false allows.');
    if (!Array.isArray(body.revoked_scopes) || body.revoked_scopes.length) return no('revoked_scopes is not empty; this version defines no scope a caller may ignore.');
    if (held && held.revision < mr) return { outcome: 'refetch', why: 'The responder requires revision ' + mr + ' or later; this credential is revision ' + held.revision + '. Fetch the current credential once.' };
    return { outcome: 'proceed', why: 'Not revoked, no revoked scopes, revision current.' };
  }

  function call(inp) {
    return caller(inp.received, inp.holds_passport, inp.previously_applied, inp.asked, inp.now, !!inp.previously_applied_expired).outcome;
  }

  // ---------- verifier (Passport v1 sections 1, 3 to 9) ----------
  function typOk(h) {
    if (!('typ' in h)) return true;
    return typeof h.typ === 'string' && ['ai-passport+jws', 'application/ai-passport+jws', 'jose', 'application/jose'].includes(h.typ.toLowerCase());
  }
  function accepts(anchor, authority, tenant) {
    if (!('authorities' in anchor)) return true;
    return anchor.authorities.some(a => a === authority ||
      (a && typeof a === 'object' && a.id === authority && (a.tenants || []).includes(tenant)));
  }
  function fellThrough(ans) {
    if (!ans || typeof ans !== 'object' || ans.status !== 200) return false;
    const b = ans.body;
    return !!b && typeof b === 'object' && b.subject === null && b.reason === 'unresolved_identity';
  }
  function issuerAccepted(anchors, issuer, authority, inp, tenant) {
    const accepting = Object.keys(anchors).filter(i => accepts(anchors[i], authority, tenant));
    if (!accepting.includes(issuer)) return false;
    if (accepting.length === 1) return true;
    const rank = inp.issuer_rank || [];
    if (accepting.some(i => !rank.includes(i))) return false;
    const higher = rank.slice(0, rank.indexOf(issuer)).filter(i => accepting.includes(i));
    const answers = inp.higher_ranked_answers || {};
    return higher.every(i => fellThrough(answers[i]));
  }
  const nonEmpty = v => typeof v === 'string' && v.length > 0;
  function namesParty(o, ref) { return !!o && typeof o === 'object' && !Array.isArray(o) && (nonEmpty(o[ref]) || nonEmpty(o.name)); }
  function hasManager(bc) {
    const acc = bc && typeof bc === 'object' ? bc.accountable : null;
    return Array.isArray(acc) && acc.some(e => namesParty(e, 'principal') && e.role === 'manager');
  }
  const ABSOLUTE_URI = /^[A-Za-z][A-Za-z0-9+.-]*:[^\s#]+$/;
  function bindingOk(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b) || !b.authority || typeof b.authority !== 'object' || Array.isArray(b.authority)) return false;
    const a = b.authority;
    if (!nonEmpty(b.identifier)) return false;
    for (const m of ['id', 'name']) if (m in a && !nonEmpty(a[m])) return false;
    if (!('id' in a) && !('name' in a)) return false;
    return !('id' in a) || ABSOLUTE_URI.test(a.id);
  }
  function bindingPair(b) {
    const a = b && b.authority;
    if (!a || typeof a !== 'object' || !('id' in a)) return null;
    return a.id + '\u0000' + b.identifier;
  }
  function parentOk(p) {
    const par = p.parent;
    return par === undefined || par === null || (typeof par === 'object' && typeof par.subject === 'string' && par.issuer === p.issuer);
  }
  function revocationUriOk(uri, issuer, anchor) {
    const o = origin(uri);
    if (!o) return false;
    if (o.startsWith('https://') && o === origin(issuer)) return true;
    return (anchor.responders || []).map(origin).includes(o);
  }

  /**
   * Verify a Passport. Returns {outcome: accept|reject|deny|refetch, step, why, trace, passport, header, contentHash}.
   * inp: {passport | passport_text, now, presenter?, refetched?, fetched_by_presenter_identity?,
   *       trust_anchors?, issuer_rank?, higher_ranked_answers?, revocation}
   * jwks, issuer: the single configured trust anchor when inp.trust_anchors is absent.
   */
  async function verify(inp, jwks, issuer) {
    const trace = [];
    const out = (outcome, step, why, extra) => Object.assign({ outcome, step, why, trace }, extra || {});
    const ok = (step, what) => trace.push({ step, ok: true, what });
    let p;
    try { p = 'passport_text' in inp ? strictJson(inp.passport_text) : inp.passport; }
    catch (e) { return out('reject', 'signature', 'The credential is not I-JSON: ' + e.message + '.'); }
    if (!p || typeof p !== 'object' || Array.isArray(p) || notIJson(p)) return out('reject', 'signature', 'The credential is not an I-JSON object.');
    const sigs = p.signatures;
    if (!Array.isArray(sigs) || sigs.length !== 1 || !sigs[0] || typeof sigs[0] !== 'object') return out('reject', 'signature', 'A credential must carry exactly one signature.');
    let hdr, sig;
    try {
      hdr = strictJson(new TextDecoder('utf-8', { fatal: true }).decode(b64uDecode(sigs[0].protected)));
      sig = b64uDecode(sigs[0].signature);
    } catch (e) { return out('reject', 'signature', 'The protected header or signature cannot be decoded.'); }
    if (!hdr || typeof hdr !== 'object' || Array.isArray(hdr) || notIJson(hdr)) return out('reject', 'signature', 'The protected header is not an I-JSON object.');
    if (REJECTED_HEADER.some(m => m in hdr)) return out('reject', 'signature', 'The protected header carries "' + REJECTED_HEADER.find(m => m in hdr) + '", which this version rejects.', { header: hdr });
    if (!typOk(hdr)) return out('reject', 'signature', 'The header "typ" is not one this version accepts.', { header: hdr });
    const anchors = inp.trust_anchors || { [issuer]: { jwks } };
    const anchor = typeof p.issuer === 'string' && Object.prototype.hasOwnProperty.call(anchors, p.issuer) ? anchors[p.issuer] : null;
    if (!anchor) return out('reject', 'signature', 'No trust anchor is configured for issuer "' + p.issuer + '". Keys never come from the credential itself.', { header: hdr });
    const key = ((anchor.jwks && anchor.jwks.keys) || []).find(k => k.kid === hdr.kid);
    if (!key) return out('reject', 'signature', 'No key with kid "' + hdr.kid + '" in the issuer’s configured key set.', { header: hdr });
    if (hdr.alg !== key.alg || hdr.alg !== 'ES256') return out('reject', 'signature', 'The algorithm must be ES256 and match the key’s alg.', { header: hdr, key });
    const unsigned = Object.assign({}, p); delete unsigned.signatures;
    const canonical = jcs(unsigned);
    const msg = sigs[0].protected + '.' + b64uEncode(enc.encode(canonical));
    const contentHash = await sha256b64u(canonical);
    if (!(await es256Verify(key, msg, sig))) return out('reject', 'signature', 'The ES256 signature does not verify over the RFC 8785 canonical form.', { header: hdr, key, contentHash });
    ok('signature', 'ES256 signature verifies with key "' + key.kid + '" of ' + p.issuer + '.');
    const extra = { passport: p, header: hdr, key, contentHash };
    const missing = REQUIRED.filter(m => !(m in p));
    if (missing.length) return out('reject', 'members', 'Missing required member' + (missing.length > 1 ? 's' : '') + ': ' + missing.join(', ') + '.', extra);
    if (p.schema_version !== '1') return out('reject', 'members', 'Unsupported schema_version.', extra);
    if (!SUBJECT_TYPES.includes(p.subject_type)) return out('reject', 'members', 'Unrecognised subject_type.', extra);
    if (![undefined, null, 'owned', 'proxy'].includes(p.issuance_class)) return out('reject', 'members', 'Unrecognised issuance_class.', extra);
    if (!hasManager(p.business_context)) return out('reject', 'members', 'accountable names no manager. Somebody must answer for the subject.', extra);
    if (!Array.isArray(p.bindings) || !p.bindings.every(bindingOk)) return out('reject', 'members', 'An entry of bindings is malformed.', extra);
    ok('members', 'Required members present, a manager is named, bindings well formed.');
    let now;
    try {
      now = ts(inp.now);
      if (!(ts(p.valid_from) <= now && now <= ts(p.valid_to))) return out('reject', 'validity', 'Outside its validity window (' + p.valid_from + ' to ' + p.valid_to + ').', extra);
    } catch (e) { return out('reject', 'validity', 'valid_from or valid_to is not an RFC 3339 time.', extra); }
    ok('validity', 'Within ' + p.valid_from + ' to ' + p.valid_to + '.');
    const refetched = inp.refetched || inp.fetched_by_presenter_identity;
    const pres = inp.presenter;
    if (pres) {
      if (('authenticated' in pres ? pres.authenticated : true) !== true) return out('deny', 'bindings', 'The presenter was not authenticated. Holding a credential proves nothing about the presenter.', extra);
      if (!RESOLVERS.includes(pres.resolved_by || 'authentication')) return out('deny', 'bindings', 'The identifier was not resolved by authentication or a trusted mapping.', extra);
      if (!p.bindings.map(bindingPair).includes(pres.authority + '\u0000' + pres.identifier)) {
        return out(refetched ? 'deny' : 'refetch', 'bindings', 'The authenticated identity is not one of the credential’s bindings (matched on authority.id only).' + (refetched ? '' : ' Fetch the current credential once.'), extra);
      }
      if (!issuerAccepted(anchors, p.issuer, pres.authority, inp, pres.tenant)) return out('deny', 'bindings', 'This issuer is not configured to vouch for that authority.', extra);
      ok('bindings', 'The authenticated presenter matches a binding.');
    } else {
      ok('bindings', 'No presenter given: checked as a document, not attributed to anyone.');
    }
    if (!parentOk(p)) return out('deny', 'parent', 'parent is malformed or under another issuer: treated as revoked.', extra);
    const rc = p.status && typeof p.status === 'object' ? p.status.revocation_check : null;
    if (!rc || typeof rc !== 'object' || !revocationUriOk(rc.uri, p.issuer, anchor)) return out('deny', 'status', 'The revocation URI is not https on the issuer’s origin or a configured responder: treated as revoked.', extra);
    ok('status', 'Revocation endpoint is on the issuer’s origin.');
    const got = caller(inp.revocation, { subject: p.subject, revision: p.revision });
    let o = got.outcome;
    if (o === 'refetch' && refetched) o = 'deny';
    const final = { proceed: 'accept', deny: 'deny', refetch: 'refetch' }[o];
    if (final === 'accept') ok('revocation', got.why);
    return out(final, 'revocation', got.why, extra);
  }

  /** The URL to call for revocation, from the Passport's template. */
  function revocationUrl(p) {
    const uri = p && p.status && p.status.revocation_check && p.status.revocation_check.uri;
    if (typeof uri !== 'string') return null;
    return uri.includes('{subject}') ? uri.replace('{subject}', encodeURIComponent(p.subject)) : uri;
  }

  // ---------- reading business context (Passport v1 section 8.5) ----------
  const ORDERS = {
    risk: ['low', 'medium', 'high', 'critical'],
    autonomy_level: ['assistive', 'semi_automated', 'condition_based', 'event_triggered', 'fully_automated'],
    human_involvement_level: ['full_user_control', 'user_guided', 'shared_control', 'ai_initiated_with_approval', 'fully_automated']
  };
  /** The value a policy should read: absent or unrecognised reads as the most restrictive. */
  function readOrdered(order, v) {
    const list = ORDERS[order];
    if (order === 'risk' && v === 'unassessed') return { value: 'critical', note: 'unassessed reads as critical' };
    if (list.includes(v)) return { value: v, note: '' };
    return { value: list[list.length - 1], note: v === undefined || v === null ? 'absent, read as most restrictive' : 'unrecognised, read as most restrictive' };
  }

  return { verify, caller, call, strictJson, jcs, revocationUrl, readOrdered, origin, ts };
});
