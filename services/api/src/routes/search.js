import {Router} from 'express';
import {pool} from '../db.js';
export const searchRouter=Router();
searchRouter.get('/',async(req,res,next)=>{try{
 const q=String(req.query.q??'').trim();
 if(q.length<2||q.length>100)return res.status(400).json({error:{code:'INVALID_QUERY',message:'Search query must be 2–100 characters.'}});
 const r=await pool.query(`SELECT v.id,v.title,v.thumbnail_url AS "thumbnailUrl",v.view_count AS views,u.username AS "channelName"
 FROM videos v JOIN users u ON u.id=v.user_id
 WHERE v.status='ready' AND (v.title ILIKE $1 OR v.description ILIKE $1)
 ORDER BY v.view_count DESC,v.created_at DESC LIMIT 30`,[`%${q}%`]);
 return res.json({items:r.rows});
 }catch(e){return next(e);}});
