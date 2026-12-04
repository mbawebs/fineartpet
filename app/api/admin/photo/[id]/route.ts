import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../../../chatgpt-auth';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const e=env as Cloudflare.Env & {ADMIN_EMAIL?:string}; const user=await getChatGPTUser(); if(!e.ADMIN_EMAIL||!user||user.email.toLowerCase()!==e.ADMIN_EMAIL.toLowerCase()) return new Response('Forbidden',{status:403});
 if(!e.DB||!e.BUCKET)return new Response('Unavailable',{status:503}); const {id}=await params; const photo=await e.DB.prepare('SELECT object_key,content_type,original_name FROM photos WHERE id=?').bind(id).first<{object_key:string;content_type:string;original_name:string}>(); if(!photo)return new Response('Not found',{status:404}); const obj=await e.BUCKET.get(photo.object_key); if(!obj)return new Response('Not found',{status:404}); const filename=photo.original_name.replace(/[\r\n"\\]/g,'_'); const disposition=new URL(request.url).searchParams.get('view')==='1'?'inline':`attachment; filename="${filename}"`; return new Response(obj.body,{headers:{'Content-Type':photo.content_type,'Content-Disposition':disposition,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
