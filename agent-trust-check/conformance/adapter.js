#!/usr/bin/env node
/*
 * Adapter for the AI Passport conformance suite (github.com/ServiceNow/ai-passport):
 *   python3 conformance/run.py --role verifier --adapter "node /path/to/adapter.js"
 *   python3 conformance/run.py --role caller   --adapter "node /path/to/adapter.js"
 * Reads one JSON request per line on stdin and writes one JSON answer per line.
 * SPDX-License-Identifier: Apache-2.0
 */
'use strict';
const path = require('path');
const readline = require('readline');
const APV = require(path.join(__dirname, '..', 'js', 'passport.js'));

async function handle(msg) {
  if (msg.role === 'verifier') {
    const r = await APV.verify(msg.input, msg.jwks, msg.issuer);
    return { outcome: r.outcome, step: r.step };
  }
  if (msg.role === 'caller' && msg.mode !== 'http') return { outcome: APV.call(msg.input) };
  return { error: 'role not implemented: ' + msg.role + (msg.mode ? ' (' + msg.mode + ')' : '') };
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();
rl.on('line', line => {
  if (!line.trim()) return;
  chain = chain.then(async () => {
    let out;
    try { out = await handle(JSON.parse(line)); }
    catch (e) { out = { error: (e && e.name) + ': ' + (e && e.message) }; }
    process.stdout.write(JSON.stringify(out) + '\n');
  });
});
