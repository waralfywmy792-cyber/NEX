import {Router} from 'express';
import {pool} from '../db.js';
import {requireAuth} from '../middleware/auth.js';
export const channelsRouter=Router();
channelsRouter.get('/:username',async(req,res,next)=>{try{
 const u=await pool.query('SELECT id,username,created_at FROM users WHERE username=$1',[req.params.username]);
 if(!u.rowCount)return res.status(404).json({error:{code:'CHANNEL_NOT_FOUND',message:'Channel not found.'}});
 const [v,s]=await Promise.all([
  pool.query(`SELECT id,title,thumbnail_url AS "thumbnailUrl",view_count AS views,created_at AS "createdAt" FROM videos WHERE user_id=$1 AND status='ready' ORDER BY created_at DESC LIMIT 50`,[u.rows[0].id]),
  pool.query('SELECT count(*)::int AS count FROM subscriptions WHERE channel_id=$1',[u.rows[0].id])
 ]);
 return res.json({channel:{...u.rows[0],subscriberCount:s.rows[0].count},videos:v.rows});
 }catch(e){return next(e);}});
channelsRouter.post('/:userId/subscribe',requireAuth,async(req,res,next)=>{try{
 if(req.user.sub===req.params.userId)return res.status(400).json({error:{code:'INVALID_SUBSCRIPTION',message:'Cannot subscribe to your own channel.'}});
 const a=await pool.query('INSERT INTO subscriptions(subscriber_id,channel_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING channel_id',[req.user.sub,req.params.userId]);
 if(!a.rowCount)await pool.query('DELETE FROM subscriptions WHERE subscriber_id=$1 AND channel_id=$2',[req.user.sub,req.params.userId]);
 return res.json({subscribed:Boolean(a.rowCount)});
 }catch(e){return next(e);}});
