import jwt from 'jsonwebtoken';
import {config} from '../config.js';
export function requireAuth(req,res,next){const token=req.headers.authorization?.match(/^Bearer\\s+(.+)$/i)?.[1];if(!token||!config.jwtSecret)return res.status(401).json({error:{code:'UNAUTHORIZED',message:'Sign in is required.'}});try{req.user=jwt.verify(token,config.jwtSecret,{issuer:'nex-api',audience:'nex-mobile'});return next();}catch{return res.status(401).json({error:{code:'INVALID_TOKEN',message:'Session is invalid or expired.'}});}}
