import {env} from 'cloudflare:workers';
import Stripe from 'stripe';

const imageSignatures:Record<string,number[]>={
 'image/jpeg':[255,216,255],
 'image/png':[137,80,78,71,13,10,26,10],
 'image/webp':[82,73,70,70],
};

export async function POST(request:Request){
 const e=env as Cloudflare.Env&{STRIPE_SECRET_KEY?:string;STRIPE_PRICE_ID?:string;CHECKOUT_ENABLED?:string;ADMIN_NOTIFICATION_READY?:string};
 if(e.CHECKOUT_ENABLED!=='true'||e.ADMIN_NOTIFICATION_READY!=='true'||!e.STRIPE_SECRET_KEY||!e.STRIPE_PRICE_ID||!e.DB||!e.BUCKET) return Response.json({error:'Orders are not open yet.'},{status:503});
 const origin=new URL(request.url).origin;
 if(request.headers.get('origin')!==origin) return Response.json({error:'Invalid request.'},{status:403});
 if(Number(request.headers.get('content-length')||0)>52_000_000) return Response.json({error:'Uploaded files are too large.'},{status:413});
 let form:FormData;
 try{form=await request.formData()}catch{return Response.json({error:'Invalid submission.'},{status:400})}

 const offer=String(form.get('offer')||'classic');
 const isVideo=offer==='dog_video';
 const holidayMessage=String(form.get('holiday_message')||'').trim().replace(/[\r\n\t]+/g,' ');
 const background=isVideo?'dog_video':offer==='christmas'?'christmas':String(form.get('background')||'');
 const storedBackground=offer==='christmas'&&holidayMessage?`christmas:${holidayMessage}`:background;
 const unitAmount=isVideo?5000:offer==='christmas'?2000:3500;
 const selectedPrice=offer==='christmas'?'price_1UddbFIwbFzDOmRLzFGIXHTL':e.STRIPE_PRICE_ID;
 const email=String(form.get('email')||'').trim();
 const instagram=String(form.get('instagram')||'').trim();
 const petName=String(form.get('pet_name')||'').trim().replace(/[\r\n\t]+/g,' ');
 const dogStory=String(form.get('dog_story')||'').trim().replace(/[\r\n\t]+/g,' ');
 const referenceLinks=String(form.get('reference_links')||'').trim().replace(/[\r\n\t]+/g,'\n');
 const location=String(form.get('location')||'').trim().replace(/[\r\n\t]+/g,' ');
 const consent=form.get('consent')==='yes';
 const mediaField=isVideo?'materials':'photos';
 const files=form.getAll(mediaField).filter((item):item is File=>item instanceof File&&item.size>0);
 const quantity=Number(form.get('quantity'));
 const referenceInfo=isVideo?[petName?`Dog’s name: ${petName}`:'',dogStory?`Dog’s story / video narrative: ${dogStory}`:'',referenceLinks?`Social media links:\n${referenceLinks}`:'',location?`Location: ${location}`:''].filter(Boolean).join('\n\n'):instagram;

 if(!['classic','christmas','dog_video'].includes(offer)||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||instagram.length>40||petName.length>80||dogStory.length>1000||referenceLinks.length>1200||location.length>120) return Response.json({error:'Please check the order details and try again.'},{status:400});
 if(isVideo){
  if(!petName||quantity!==1||files.length>6||files.reduce((total,file)=>total+file.size,0)>50_000_000||(!files.length&&!referenceLinks)) return Response.json({error:'Enter your dog’s name and upload a photo or video, or provide a social media link.'},{status:400});
 }else if(holidayMessage.length>80||!['black','white','christmas'].includes(background)||!Number.isInteger(quantity)||quantity<1||quantity>10||files.length!==quantity){
  return Response.json({error:'Please provide one photo per pet and complete the order details.'},{status:400});
 }

 for(const file of files){
  const image=imageSignatures[file.type];
  if(image){
   if(file.size<12||file.size>5_000_000) return Response.json({error:'Use photos under 5 MB each.'},{status:400});
   const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
   if(!image.every((value,index)=>bytes[index]===value)||(file.type==='image/webp'&&String.fromCharCode(...bytes.slice(8,12))!=='WEBP')) return Response.json({error:'One of the photo files is invalid.'},{status:400});
  }else if(isVideo&&['video/mp4','video/quicktime'].includes(file.type)){
   if(file.size<12||file.size>25_000_000) return Response.json({error:'Use MP4 or MOV videos under 25 MB each.'},{status:400});
   const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
   const atom=String.fromCharCode(...bytes.slice(4,8));
   if(atom!=='ftyp') return Response.json({error:'One of the video files is invalid. Use an MP4 or MOV file.'},{status:400});
  }else return Response.json({error:isVideo?'Use JPG, PNG, WebP, MP4 or MOV files.':'Use JPG, PNG or WebP photos.'},{status:400});
 }

 const stripe=new Stripe(e.STRIPE_SECRET_KEY,{httpClient:Stripe.createFetchHttpClient()});
 if(!isVideo){
  try{const price=await stripe.prices.retrieve(selectedPrice);if(!price.active||price.currency!=='usd'||price.unit_amount!==unitAmount||price.type!=='one_time')return Response.json({error:'Orders are not available.'},{status:503})}
  catch{return Response.json({error:'Orders are not available.'},{status:503})}
 }

 const id=crypto.randomUUID();
 const stored:string[]=[];
 try{
  for(const file of files){const key=`orders/${id}/${crypto.randomUUID()}`;await e.BUCKET.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:file.type}});stored.push(key)}
  const statements=[e.DB.prepare('INSERT INTO orders (id,email,instagram,consent,quantity,amount,created_at,payment_status,background) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,email,referenceInfo||null,consent?1:0,quantity,unitAmount*quantity,new Date().toISOString(),'pending',storedBackground),...stored.map((key,index)=>e.DB!.prepare('INSERT INTO photos (id,order_id,object_key,content_type,original_name) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),id,key,files[index].type,files[index].name.slice(0,120)))];
  await e.DB.batch(statements);
  const lineItems:Stripe.Checkout.SessionCreateParams.LineItem[]=isVideo?[{price_data:{currency:'usd',product_data:{name:'Dedicated Dog Video'},unit_amount:5000},quantity:1}]:[{price:selectedPrice,quantity}];
  const session=await stripe.checkout.sessions.create({mode:'payment',line_items:lineItems,customer_email:email,client_reference_id:id,metadata:{order_id:id,site:'pet_portraits',offer,pet_name:isVideo?petName:'',holiday_message:offer==='christmas'?holidayMessage:''},success_url:`${origin}/order-confirmation?order=${id}`,cancel_url:`${origin}/${isVideo?'#dog-video':'#order'}`,integration_identifier:'petportrait_kqvcznra'},{idempotencyKey:`order-${id}`});
  await e.DB.prepare('UPDATE orders SET stripe_session_id=? WHERE id=?').bind(session.id,id).run();
  if(!session.url) throw new Error('Missing checkout URL');
  return Response.json({url:session.url},{headers:{'Cache-Control':'no-store'}});
 }catch{
  console.error('Order setup failed');
  return Response.json({error:'Unable to start checkout. Please try again.'},{status:503});
 }
}
