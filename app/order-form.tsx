'use client';
import {useState} from 'react';

type Offer='classic'|'christmas'|'dog_video';

export default function OrderForm({enabled=true,offer,onOfferChange}:{enabled?:boolean;offer:Offer;onOfferChange:(offer:Offer)=>void}){
 const isVideo=offer==='dog_video';
 const unitPrice=offer==='christmas'?20:offer==='dog_video'?50:35;
 const [quantity,setQuantity]=useState(1),[busy,setBusy]=useState(false),[error,setError]=useState('');

 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!enabled||busy)return;
  const data=new FormData(event.currentTarget);
  const orderQuantity=isVideo?1:quantity;
  data.set('quantity',String(orderQuantity));
  const mediaField=isVideo?'materials':'photos';
  const files=data.getAll(mediaField).filter((item):item is File=>item instanceof File&&item.size>0);
  if(isVideo){
   const referenceLinks=String(data.get('reference_links')||'').trim();
   if(!files.length&&!referenceLinks){setError('Upload at least one photo or video, or add a social media or website link.');return}
   if(files.length>6){setError('Attach up to 6 files.');return}
   if(files.reduce((total,file)=>total+file.size,0)>50_000_000){setError('Keep all uploaded files under 50 MB total.');return}
  }else if(files.length!==orderQuantity){
   setError(`Please upload exactly ${orderQuantity} ${orderQuantity===1?'photo':'photos'}, one for each pet.`);return
  }
  setBusy(true);setError('');
  try{
   const res=await fetch('/api/order',{method:'POST',body:data});
   const body=await res.json() as {url?:string;error?:string};
   if(!res.ok||!body.url)throw new Error(body.error||'Unable to start checkout.');
   window.location.assign(body.url);
  }catch(e){setError(e instanceof Error?e.message:'Please try again.');setBusy(false)}
 }

 return <form className="order-card" onSubmit={submit}>
  <div className="card-top"><div><p className="eyebrow">YOUR ORDER</p><h3>{isVideo?'Start your video order':'Start your portrait'}</h3></div><span>✦</span></div>
  {!enabled&&<div className="notice">Orders are not open yet. Checkout is being prepared.</div>}
  <label htmlFor="offer">CHOOSE YOUR PRODUCT</label>
  <select id="offer" name="offer" value={offer} onChange={e=>onOfferChange(e.target.value as Offer)} disabled={!enabled}>
   <option value="classic">Fine Art Portraits — $35 per pet</option>
   <option value="christmas">Christmas Special — $20 per pet</option>
   <option value="dog_video">Dedicated Dog Video — $50</option>
  </select>
  <p className="muted" style={{fontSize:12,lineHeight:1.5}}>{isVideo?'Tell us about your dog and share their social pages so we can create a personal story for the video.':offer==='christmas'?'Two Christmas portraits per pet: one full-body and one face close-up.':'Two portraits per pet: one full-body and one face close-up.'}</p>
  {!isVideo&&<><label>NUMBER OF PETS</label><div className="quantity"><button type="button" aria-label="Remove one pet" onClick={()=>setQuantity(Math.max(1,quantity-1))}>−</button><span>{quantity}</span><button type="button" aria-label="Add one pet" onClick={()=>setQuantity(Math.min(10,quantity+1))}>+</button></div></>}
  <div className="total"><span>{isVideo?'1 video':`${quantity} × $${unitPrice} USD`}</span><strong>${isVideo?50:quantity*unitPrice} USD</strong></div>
  <label htmlFor="email">EMAIL ADDRESS <span>REQUIRED</span></label>
  <input id="email" name="email" type="email" required placeholder="you@example.com" disabled={!enabled}/>
  {isVideo?<>
   <label htmlFor="pet-name">DOG’S NAME <span>REQUIRED</span></label>
   <input id="pet-name" name="pet_name" maxLength={80} required placeholder="Your dog’s name" disabled={!enabled}/>
   <label htmlFor="dog-story">A LITTLE ABOUT YOUR DOG <span>OPTIONAL</span></label>
   <textarea id="dog-story" name="dog_story" maxLength={1000} rows={4} placeholder="Personality, story, favorite things, or a short message you’d like us to include in the video’s narrative." disabled={!enabled}/>
   <p className="muted" style={{fontSize:12,lineHeight:1.5}}>Every detail helps us create a video story that feels like your dog.</p>
   <label htmlFor="materials">DOG PHOTOS OR VIDEOS <span>UP TO 6 FILES</span></label>
   <input id="materials" name="materials" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" multiple disabled={!enabled}/>
   <p className="muted" style={{fontSize:12,lineHeight:1.5}}>JPG, PNG, WebP, MP4 or MOV. Images up to 5 MB each; videos up to 25 MB each; 50 MB total.</p>
   <label htmlFor="reference-links">YOUR DOG’S SOCIAL MEDIA <span>OPTIONAL · VERY HELPFUL</span></label>
   <textarea id="reference-links" name="reference_links" maxLength={1200} rows={3} placeholder="Instagram, Facebook, TikTok, or any page where we can learn more about your dog." disabled={!enabled}/>
   <p className="muted" style={{fontSize:12,lineHeight:1.5}}>Please share your dog’s social profiles if you can. We’ll use them to learn more and make the video more personal.</p>
   <label htmlFor="location">LOCATION <span>OPTIONAL</span></label>
   <input id="location" name="location" maxLength={120} placeholder="City, state or country" disabled={!enabled}/>
  </>:<>
   <label htmlFor="photos">REFERENCE PHOTOS <span>ONE PER PET</span></label>
   <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required disabled={!enabled}/>
   <p className="muted" style={{fontSize:12,lineHeight:1.5}}>Upload one clear full-body photo per pet. JPG, PNG or WebP; up to 5 MB each.</p>
   {offer==='classic'&&<fieldset className="background-choice" disabled={!enabled}><legend>BACKGROUND <span>REQUIRED</span></legend><p className="muted">Your choice applies to both portraits for every pet in this order.</p><div className="background-options"><label><input type="radio" name="background" value="black" required/> Black Studio</label><label><input type="radio" name="background" value="white" required/> White Studio</label></div></fieldset>}
   {offer==='christmas'&&<><label htmlFor="holiday-message">SHORT MESSAGE <span>OPTIONAL</span></label><input id="holiday-message" name="holiday_message" maxLength={80} placeholder="Merry Christmas from our family" disabled={!enabled}/><p className="muted" style={{fontSize:12,lineHeight:1.5}}>Add a short message for your image, up to 80 characters.</p></>}
   <label htmlFor="instagram">INSTAGRAM USERNAME <span>OPTIONAL</span></label><input id="instagram" name="instagram" maxLength={40} placeholder="@username" disabled={!enabled}/>
  </>}
  <label className="consent"><input type="checkbox" name="consent" value="yes" disabled={!enabled}/><span>{isVideo?'I give permission to publish or tag my finished dog video on social media.':'I give permission to publish or tag my finished portraits on social media.'} <small>Optional</small></span></label>
  {error&&<p role="alert">{error}</p>}
  <button className={'button'+(!enabled?' disabled':'')} type="submit" disabled={!enabled||busy}>{!enabled?'CHECKOUT COMING SOON':busy?'PLEASE WAIT':'CONTINUE TO CHECKOUT'} <span>↗</span></button>
  <p className="card-foot">YOUR FILES ARE PRIVATE &nbsp; · &nbsp; SECURE CHECKOUT</p>
 </form>
}
