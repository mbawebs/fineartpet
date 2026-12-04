import { env } from 'cloudflare:workers';
import Stripe from 'stripe';
import { classifyPayment } from '../../../lib/payment-events.mjs';
export async function POST(request:Request){
 const e=env as Cloudflare.Env & {STRIPE_SECRET_KEY?:string;STRIPE_WEBHOOK_SECRET?:string;RESEND_API_KEY?:string;RESEND_FROM_EMAIL?:string;NOTIFICATION_EMAIL?:string};
 if(!e.DB||!e.STRIPE_SECRET_KEY||!e.STRIPE_WEBHOOK_SECRET) return new Response('Unavailable',{status:503});
 const signature=request.headers.get('stripe-signature'); if(!signature) return new Response('Invalid signature',{status:400});
 const stripe=new Stripe(e.STRIPE_SECRET_KEY,{httpClient:Stripe.createFetchHttpClient()}); let event:Stripe.Event;
 try {event=await stripe.webhooks.constructEventAsync(await request.text(),signature,e.STRIPE_WEBHOOK_SECRET,undefined,Stripe.createSubtleCryptoProvider())} catch {return new Response('Invalid signature',{status:400})}
 if(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(event.type)){
  const session=event.data.object as Stripe.Checkout.Session;
  if(session.metadata?.site!=='pet_portraits') return new Response('ok');
  const id=session.metadata?.order_id;
  if(!id) return new Response('Missing order',{status:400});
  const order=await e.DB.prepare('SELECT stripe_session_id,amount FROM orders WHERE id=?').bind(id).first<{stripe_session_id:string|null;amount:number}>();
  const mode=e.STRIPE_SECRET_KEY.startsWith('rk_live_')||e.STRIPE_SECRET_KEY.startsWith('sk_live_');
  const result=classifyPayment(event.type,session,order,mode);
  if(result==='retry') return new Response('Order not ready',{status:503});
  if(result==='reject') return new Response('Order mismatch',{status:400});
  if(result==='paid') {
   await e.DB.prepare("UPDATE orders SET payment_status='paid', fulfillment_status=COALESCE(fulfillment_status,'Paid') WHERE id=? AND payment_status!='paid'").bind(id).run();
   if(!e.RESEND_API_KEY||!e.RESEND_FROM_EMAIL||!e.NOTIFICATION_EMAIL) return new Response('Notification not configured',{status:503});
   try {
    const sent=await e.DB.prepare('SELECT order_id FROM paid_order_notifications WHERE order_id=?').bind(id).first();
    if(!sent){
     const details=await e.DB.prepare('SELECT email,instagram,consent,background,quantity,amount FROM orders WHERE id=?').bind(id).first<{email:string;instagram:string|null;consent:number;background:string;quantity:number;amount:number}>();
     if(!details) return new Response('Order not ready',{status:503});
     const isVideo=details.background==='dog_video';
     const attachments=await e.DB.prepare('SELECT original_name,content_type FROM photos WHERE order_id=? ORDER BY rowid').bind(id).all<{original_name:string;content_type:string}>();
     const attachedFiles=attachments.results.map(file=>`${file.original_name} (${file.content_type})`).join('\n')||'None uploaded';
     const packageName=isVideo?'Dedicated Dog Video':details.background.startsWith('christmas')?'Christmas Special':'Fine Art Portraits';
     const referenceLabel=isVideo?'Dog name, story, social links and location':'Instagram';
     const backgroundLine=isVideo?'':`Background: ${details.background.startsWith('christmas')?'Christmas Studio':details.background==='white'?'White Studio':'Black Studio'}\nChristmas message: ${details.background.startsWith('christmas:')?details.background.slice(10):'None'}\n`;
     const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${e.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`pet-portrait-order/${id}`},body:JSON.stringify({from:e.RESEND_FROM_EMAIL,to:[e.NOTIFICATION_EMAIL],subject:`New paid ${packageName} order ${id}`,text:`A new order has been paid.\n\nOrder: ${id}\nEmail: ${details.email}\n${isVideo?'Product: Dedicated Dog Video':'Pets: '+details.quantity}\nPackage: ${packageName}\n${backgroundLine}${referenceLabel}: ${details.instagram||'Not provided'}\nAttached reference files:\n${attachedFiles}\nSocial media consent: ${details.consent?'Yes':'No'}\nTotal: $${(details.amount/100).toFixed(2)} USD\n\nView the order and download private reference files: ${new URL('/admin',request.url).toString()}`})});
     if(!response.ok) return new Response('Notification delivery failed',{status:503});
     await e.DB.prepare('INSERT OR IGNORE INTO paid_order_notifications (order_id,sent_at) VALUES (?,?)').bind(id,new Date().toISOString()).run();
    }
   } catch {return new Response('Notification temporarily unavailable',{status:503})}
  }
  else if(result==='failed') await e.DB.prepare("UPDATE orders SET payment_status='failed' WHERE id=? AND payment_status!='paid'").bind(id).run();
 }
 return new Response('ok');
}
