import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {pool} from '../db.js';
import {config} from '../config.js';
import {requireAuth} from '../middleware/auth.js';
export const authRouter=Router();
const issueToken=u=>jwt.sign({sub:u.id,username:u.username},config.jwtSecret,{expiresIn:'7d',issuer:'nex-api',audience:'nex-mobile'});
authRouter.post('/register',async(req,res,next)=>{try{
 const email=String(req.body.email??'').trim().toLowerCase(),username=String(req.body.username??'').trim(),password=String(req.body.password??'');
 if(!email.includes('@')||email.length>254||username.length<3||username.length>30||password.length<10||password.length>128)return res.status(400).json({error:{code:'INVALID_INPUT',message:'Valid email, username (3–30 chars), and password (10–128 chars) required.'}});
 const hash=await bcrypt.hash(password,12);
 const r=await pool.query('INSERT INTO users(email,username,password_hash) VALUES($1,$2,$3) RETURNING id,email,username,created_at',[email,username,hash]);
 return res.status(201).json({user:r.rows[0],token:issueToken(r.rows[0])});
 }catch(e){if(e.code==='23505')return res.status(409).json({error:{code:'ACCOUNT_EXISTS',message:'Email or username already registered.'}});return next(e);}});
authRouter.post('/login',async(req,res,next)=>{try{
 const email=String(req.body.email??'').trim().toLowerCase(),password=String(req.body.password??'');
 const r=await pool.query('SELECT id,email,username,password_hash FROM users WHERE email=$1',[email]),u=r.rows[0];
 if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({error:{code:'INVALID_CREDENTIALS',message:'Email or password is incorrect.'}});
 return res.json({user:{id:u.id,email:u.email,username:u.username},token:issueToken(u)});
 }catch(e){return next(e);}});
authRouter.get('/me',requireAuth,async(req,res,next)=>{try{const r=await pool.query('SELECT id,email,username,created_at FROM users WHERE id=$1',[req.user.sub]);return r.rowCount?res.json({user:r.rows[0]}):res.status(404).json({error:{code:'USER_NOT_FOUND',message:'User not found.'}});}catch(e){return next(e);}});
