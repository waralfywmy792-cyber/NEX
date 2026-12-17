import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {app} from '../src/app.js';
async function withServer(run){const server=app.listen(0,'127.0.0.1');await once(server,'listening');const {port}=server.address();try{await run(`http://127.0.0.1:${port}`);}finally{server.close();await once(server,'close');}}
test('health endpoint clearly reports missing database configuration',async()=>{await withServer(async base=>{const r=await fetch(`${base}/health`);assert.equal(r.status,200);const body=await r.json();assert.equal(body.service,'nex-api');assert.equal(body.database,'not_configured');});});
test('API returns a clear service-unavailable response without a database',async()=>{await withServer(async base=>{const r=await fetch(`${base}/api/v1/videos`);assert.equal(r.status,503);const body=await r.json();assert.equal(body.error.code,'DATABASE_NOT_CONFIGURED');});});
test('unknown paths return a JSON 404',async()=>{await withServer(async base=>{const r=await fetch(`${base}/missing`);assert.equal(r.status,404);assert.equal((await r.json()).error.code,'NOT_FOUND');});});
