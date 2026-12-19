import {isAdmin,json} from './_auth.js';export async function onRequestGet({request,env}){return isAdmin(request,env)?json({ok:true}):json({error:'Please login.'},401)}
