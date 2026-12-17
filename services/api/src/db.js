import pg from 'pg';
import {config} from './config.js';
const {Pool}=pg;
export const pool=config.databaseUrl?new Pool({connectionString:config.databaseUrl,ssl:process.env.PGSSLMODE==='require'?{rejectUnauthorized:false}:undefined}):null;
export function requireDatabase(_req,res,next){if(!pool)return res.status(503).json({error:{code:'DATABASE_NOT_CONFIGURED',message:'Database is not configured.'}});return next();}
