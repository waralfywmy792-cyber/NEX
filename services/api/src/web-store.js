import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
export const dataDir=process.env.NEX_DATA_DIR?path.resolve(process.env.NEX_DATA_DIR):path.join(here,'..','data');
fs.mkdirSync(dataDir,{recursive:true});
const dbFile=path.join(dataDir,'nex-users.json');
const empty=()=>({users:[],sessions:[]});
function load(){try{return {...empty(),...JSON.parse(fs.readFileSync(dbFile,'utf8'))};}catch{return empty();}}
export const db=load();
export function save(){const tmp=`${dbFile}.tmp-${process.pid}`;fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,dbFile);}
export const id=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function hashPassword(password){const salt=crypto.randomBytes(16).toString('hex');return `${salt}:${crypto.scryptSync(password,salt,64).toString('hex')}`;}
export function verifyPassword(password,stored){const [salt,expected]=String(stored||'').split(':');if(!salt||!expected)return false;const actual=crypto.scryptSync(password,salt,64),wanted=Buffer.from(expected,'hex');return actual.length===wanted.length&&crypto.timingSafeEqual(actual,wanted);}
const sessionHash=token=>crypto.createHash('sha256').update(token).digest('hex');
export function createSession(userId){const token=crypto.randomBytes(32).toString('base64url');db.sessions=db.sessions.filter(s=>s.expiresAt>Date.now());db.sessions.push({tokenHash:sessionHash(token),userId,expiresAt:Date.now()+30*24*60*60*1000});save();return token;}
export function userFromToken(token){if(!token)return null;const s=db.sessions.find(x=>x.tokenHash===sessionHash(token)&&x.expiresAt>Date.now());return s?db.users.find(u=>u.id===s.userId)??null:null;}
export function deleteSession(token){if(!token)return;db.sessions=db.sessions.filter(s=>s.tokenHash!==sessionHash(token));save();}
export const publicUser=u=>({id:u.id,username:u.username,email:u.email,displayName:u.displayName||u.username});
