import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
process.env.NEX_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'nex-auth-test-'));
const {app}=await import('../src/app.js');
async function server(run){const s=app.listen(0,'127.0.0.1');await once(s,'listening');try{await run(`http://127.0.0.1:${s.address().port}`);}finally{s.close();await once(s,'close');}}
test('NEX account registration, login, profile and logout work',async()=>server(async base=>{const reg=await fetch(base+'/api/web/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'nexuser',email:'nex@example.com',password:'password-123'})});assert.equal(reg.status,201);const cookie=reg.headers.get('set-cookie').split(';')[0];assert.match(reg.headers.get('set-cookie'),/HttpOnly/);const me=await fetch(base+'/api/web/auth/me',{headers:{Cookie:cookie}});assert.equal((await me.json()).user.username,'nexuser');const profile=await fetch(base+'/api/web/auth/me',{method:'PATCH',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({displayName:'NEX Owner'})});assert.equal((await profile.json()).user.displayName,'NEX Owner');const login=await fetch(base+'/api/web/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'nex@example.com',password:'wrong-pass'})});assert.equal(login.status,401);const logout=await fetch(base+'/api/web/auth/logout',{method:'POST',headers:{Cookie:cookie}});assert.equal(logout.status,200);}));
