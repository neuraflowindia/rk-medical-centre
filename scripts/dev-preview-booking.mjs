// A stand-in for booking 2.0's engine with the clinic's settings. Development only: it is never
// hosted and never contacts the real back end. The local preview (dev-preview.mjs) answers the
// booking screens with it, and the tests of the booking steps drive booking 2.0's own controller
// through it (scripts/tests/support/format-3-clinic.mjs).
//
// It answers in exactly the engine's settings format 3 shapes: the narrowed booking policy answer
// carrying the public read, the day answer, checkout paid at the clinic, the receipt and "My booking"
// by name and number. The clinic's format 3 settings are made from its own business settings the
// way the move's converter makes them (settings-conversion.md §4.2 of the package): one doctor per
// resource with the same ids, each window's end moved later by her service length, the window of
// days one longer (today counts), paid at the clinic only, in person.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const projectRoot=fileURLToPath(new URL('..',import.meta.url));

export const REVISION='d'.repeat(64);
export const SELLER_PREFIX={'dr-sanjay-gupta':'RKS','dr-parul-gupta':'RKP'};
/** The two bookings the preview starts with, so "My booking" can be looked at without booking first. */
export const SEEDED_NAME='Asha Verma',SEEDED_PHONE='+919876543210';
/** A booking whose note is exactly this gets no answer the first time, so the "checking" state can be looked at. */
export const NO_ANSWER_NOTE='preview: no answer';
const hex=character=>character.repeat(64);
const REFERENCE=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const PROMISES=['a','b','c','e','f'];
const DIRECT_NOTE={en:'Pay at the reception desk.'};
const clock=(minutes)=>`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
const minutesOf=text=>{const [hours,minutes]=text.split(':').map(Number);return hours*60+minutes;};
/** Names are matched the way the engine matches them: spaces tidied, capitals ignored. */
const sameName=value=>String(value).trim().replace(/\s+/g,' ').toLowerCase();
const validDay=day=>/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
export const localDay=(instant,timezone='Asia/Kolkata')=>new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(instant));

/**
 * Read the clinic's doctors, services and weekly hours; null when they cannot be read. Booking 2.0 keeps each doctor's
 * hours in the database (her profile), not in appointment-settings/business-settings.json, so the preview and the tests
 * read the clinic's own 1.x settings as they stood before the move (development only, never hosted).
 */
export function readSettings(file=resolve(projectRoot,'scripts/tests/support/clinic-hours-before-move.json')){
 try{return JSON.parse(readFileSync(file,'utf8'));}catch{return null;}
}

/** Minutes a time zone is ahead of UTC at one moment (330 for India). */
export function zoneOffsetMinutes(timezone,date){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hourCycle:'h23',year:'numeric',month:'numeric',
  day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(date).map(part=>[part.type,Number(part.value)]));
 return Math.round((Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second)-Math.floor(date.getTime()/1000)*1000)/60000);
}

/**
 * Starting times (minutes after midnight) for one doctor on one day, from the weekly hours in the
 * business settings. Every fourth time is left out so the list looks like a real, partly booked day.
 */
export function dayStarts(settings,resourceId,day){
 const resource=settings.resources.find(item=>item.id===resourceId);
 if(!resource||!validDay(day))return [];
 const weekday=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7; // the settings count Monday as 0
 const starts=new Set();
 for(const window of resource.weekly_windows.filter(item=>item.weekday===weekday)){
  for(let minute=minutesOf(window.start);minute<=minutesOf(window.end);minute+=settings.slot_step_minutes)starts.add(minute);
  for(const extra of window.extra_starts||[])starts.add(minutesOf(extra));
 }
 return [...starts].sort((a,b)=>a-b).filter((_,index)=>index%4!==2);
}

/** The public read of the clinic under format 3. `away` maps a doctor's id to her leave; `closed` is the clinic's. */
export function clinicRead(settings=readSettings(),{away={},closed=[],hours={},horizon={}}={}){
 const providers=settings.resources.map(resource=>{
  const services=settings.services.filter(item=>item.resource_id===resource.id&&item.enabled);
  const length=services[0]?.duration_minutes||20;
  return {id:resource.id,names:{en:resource.name},booking:true,timing:{notice_minutes:settings.notice_minutes,horizon_days:horizon[resource.id]??settings.horizon_days+1},
   hours:hours[resource.id]??resource.weekly_windows.map(window=>({weekday:window.weekday,start:window.start,end:clock(minutesOf(window.end)+length)})),
   payment:'direct',direct_note:DIRECT_NOTE,cancellation:{rule:'talk',hours:null},
   services:services.map((service,index)=>({id:service.id,names:{en:service.name},duration_minutes:service.duration_minutes,
    pricing:{...service.pricing},preparation:[],promise:hex(PROMISES[(settings.services.indexOf(service)+index)%PROMISES.length])})),
   contact:{whatsapp:null,phone:null,phone_2:null,email:null,map:null},contact_hours:[],answering_phone:false,offers:[],
   ...(away[resource.id]?.length?{away:away[resource.id]}:{})};
 });
 const channels={booking_confirmation:['email'],booking_changed:['email'],enquiry_received:['email']};
 return {contract:1,revision:REVISION,site:{booking:true,online_payment:false,offers:false,enquiry:true,booking_for_someone_else:false,
  birth_details:false,languages:['en'],provider_word:{en:'Doctor'},offer_word:{en:'Course'},timezone:settings.timezone,
  horizon_days:settings.horizon_days+1,notice_minutes:settings.notice_minutes,meeting:'in_person',location:{...settings.location},
  display_duration:false,phone_code:false,channels,message_channels:channels,...(closed.length?{closed}:{})},providers,offers:[]};
}

/**
 * The engine's answers. `now` gives the time; `away`, `closed` and `hours` as for clinicRead.
 * `preview`: start with the two bookings of SEEDED_NAME (one confirmed tomorrow, one cancelled a week
 * ago) and let NO_ANSWER_NOTE get no answer the first time, for the local preview.
 * `answer({method, path, search, body})` returns {status, body}.
 */
export function createFormat3Clinic({settings=readSettings(),now=Date.now,away={},closed=[],hours={},epoch=randomUUID(),preview=false}={}){
 const read=clinicRead(settings,{away,closed,hours});
 const bookings=new Map(),hiccups=new Set();let number=48271952;
 const json=(status,body)=>({status,body});
 const iso=value=>new Date(value).toISOString();
 const service=id=>{
  for(const provider of read.providers){const found=provider.services.find(item=>item.id===id);if(found)return {provider,service:found};}
  return null;
 };
 function policy(){
  return json(200,{settings_version:3,server_now:iso(now()),schedule_browsing_open:true,booking_verification_policy_hash:hex('9'),
   required_contacts:[...settings.required_contacts],booking_verification:{email:false,sms:false},receipt_access:{version:1,key_id:'current'},read});
 }
 /** Starts of one doctor's day (milliseconds) as the converted hours give them, before leave, closures and bookings. */
 function starts(found,day){
  const offset=zoneOffsetMinutes(settings.timezone,new Date(day+'T12:00:00Z')),[year,month,date]=day.split('-').map(Number);
  const custom=hours[found.provider.id];
  const list=custom?custom.filter(window=>window.weekday===(new Date(day+'T12:00:00Z').getUTCDay()+6)%7)
   .flatMap(window=>{const own=[];for(let minute=minutesOf(window.start);minute+found.service.duration_minutes<=minutesOf(window.end);minute+=settings.slot_step_minutes)own.push(minute);return own;})
   :dayStarts(settings,found.provider.id,day);
  return list.map(minute=>Date.UTC(year,month-1,date,0,minute)-offset*60000);
 }
 const booked=(provider,start)=>[...bookings.values()].some(entry=>entry.appointment_state==='confirmed'&&entry.resource_id===provider.id&&Date.parse(entry.starts_at)===start);
 /** Free starts of one doctor's day: after the notice time, outside her leave and the clinic's closures, not already booked. */
 function free(found,day){
  const earliest=now()+settings.notice_minutes*60000,length=found.service.duration_minutes*60000;
  const spans=[...(found.provider.away||[]),...(read.site.closed||[])];
  return starts(found,day).filter(start=>start>=earliest&&!spans.some(span=>Date.parse(span.starts_at)<start+length&&Date.parse(span.ends_at)>start)
   &&!booked(found.provider,start));
 }
 function availability(search){
  const query=new URLSearchParams(search),day=query.get('day')||'',questions=Number(query.get('questions')||1);
  const found=service(query.get('service_id'));
  if(!found||questions!==1||!validDay(day))return json(422,{code:'invalid_request'});
  const today=localDay(now(),settings.timezone);
  const last=new Date(today+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+found.provider.timing.horizon_days-1);
  const inside=day>=today&&day<=last.toISOString().slice(0,10);
  const slots=inside?free(found,day).map(start=>({starts_at:iso(start),ends_at:iso(start+found.service.duration_minutes*60000)})):[];
  // times booked here that are still ahead: a day whose every time is booked is "full", as the engine says it
  const taken=inside?starts(found,day).filter(start=>start>=now()&&booked(found.provider,start)).map(iso):[];
  return json(200,{settings_version:3,service:{id:found.service.id,provider_id:found.provider.id,duration_minutes:found.service.duration_minutes,
   questions,amount_paise:found.service.pricing.amount_paise,timezone:settings.timezone},promise:found.service.promise,date:day,
   server_now:iso(now()),slots,taken,
   day:slots.length?'open':taken.length?'full':inside&&day===today?'passed':'off'});
 }
 function receipt(entry){
  const {name:_name,phone:_phone,...facts}=entry;
  return {...facts,server_now:iso(now())};
 }
 /** Keep one booking paid at the clinic. */
 function keep({request_id,found,start,email,name,phone,state='confirmed'}){
  const amount=found.service.pricing.amount_paise,cancelled=state==='cancelled';
  const entry={request_id,appointment_state:state,order_state:'not_required',payment_state:'due_to_provider',
   service_name:found.service.names.en,amount_paise:amount,currency:'INR',starts_at:iso(start),ends_at:iso(start+found.service.duration_minutes*60000),
   timezone:settings.timezone,hold_expires_at:null,captured_paise:0,refunded_paise:0,payment_checked_at:null,payment_evidence_source:'unobserved',
   meeting_state:'not_created',meet_url:null,acknowledgement_state:email?'queued':'not_queued',meeting_email_state:'not_queued',booking_revision:cancelled?2:1,
   meeting_mode:'in_person',facts_version:2,resource_id:found.provider.id,resource_name:found.provider.names.en,payment_method:'direct',
   amount_due_paise:cancelled?0:amount,location:{...settings.location},display_duration:false,booking_number:String(number++),receipt_number:null,
   seller:{legal_name:{...found.provider.names},address:null,phone:'+919415049410',email:'bookings@example.test',gstin:null,
    receipt_prefix:SELLER_PREFIX[found.provider.id]||'RK'},service_id:found.service.id,paid_at:null,payment_reference:null,
   cancelled_at:cancelled?iso(now()):null,direct_note:{...DIRECT_NOTE},name:sameName(name),phone};
  // at most 50 are kept: the oldest one made here goes first (the seeded ones stay)
  if(bookings.size>=50){const oldest=[...bookings].find(([,item])=>!item.seeded);if(oldest)bookings.delete(oldest[0]);}
  bookings.set(request_id,entry);
  return entry;
 }
 if(preview){
  const at=(days,minute)=>{const day=localDay(now()+days*86400000,settings.timezone),[year,month,date]=day.split('-').map(Number);
   return Date.UTC(year,month-1,date,0,minute)-zoneOffsetMinutes(settings.timezone,new Date(day+'T12:00:00Z'))*60000;};
  read.providers.forEach((provider,index)=>{
   const found={provider,service:provider.services[0]},request_id=`5a1c0de0-000${index+1}-4000-8000-00000000000${index+1}`;
   if(found.service&&index<2)keep({request_id,found,start:at(index?-7:1,10*60+20),email:'',name:SEEDED_NAME,phone:SEEDED_PHONE,
    state:index?'cancelled':'confirmed'}).seeded=true;
  });
 }
 const answered=entry=>({...receipt(entry),customer_message_code:entry.appointment_state,next_actions:['check_status']});
 function checkout(body){
  if(typeof body?.request_id!=='string'||!REFERENCE.test(body.request_id))return json(422,{code:'invalid_request'});
  const found=service(body.service_id);
  if(!found)return json(422,{code:'invalid_request'});
  if(bookings.has(body.request_id))return json(200,{receipt:answered(bookings.get(body.request_id)),checkout:null});
  if(body.promise!==found.service.promise)return json(409,{code:'promise_changed'});
  if(typeof body.full_name!=='string'||body.full_name.trim().length<2||typeof body.phone!=='string'||!/^\+[1-9][0-9]{6,14}$/.test(body.phone))
   return json(422,{code:'invalid_details'});
  if(!body.turnstile_token)return json(409,{code:'turnstile_required'});
  const start=Date.parse(body.starts_at);
  if(!Number.isFinite(start)||!free(found,localDay(start,settings.timezone)).includes(start))return json(409,{code:'time_unavailable'});
  if(preview&&body.notes===NO_ANSWER_NOTE&&!hiccups.has(body.request_id)){hiccups.add(body.request_id);return json(503,{code:'temporarily_unavailable'});}
  hiccups.delete(body.request_id);
  const entry=keep({request_id:body.request_id,found,start,email:body.email,name:body.full_name,phone:body.phone});
  return json(200,{receipt:answered(entry),checkout:null});
 }
 function status(body){
  const entry=bookings.get(body?.request_id);
  return entry?json(200,answered(entry)):json(403,{code:'access_unavailable'});
 }
 function details(body){
  if(typeof body?.full_name!=='string'||typeof body?.phone!=='string')return json(422,{code:'invalid_request'});
  const mine=entry=>entry.name===sameName(body.full_name)&&entry.phone===body.phone;
  if(body.request_id!==undefined){
   const entry=bookings.get(body.request_id);
   return entry&&mine(entry)?json(200,{version:1,kind:'detail',receipt:receipt(entry),
    capabilities:{refresh:true,download_pdf:entry.appointment_state==='confirmed'}}):json(404,{code:'booking_not_found'});
  }
  const items=[...bookings.values()].filter(mine).sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at)).slice(0,20)
   .map(entry=>({request_id:entry.request_id,booking_revision:entry.booking_revision,service_name:entry.service_name,
    starts_at:entry.starts_at,ends_at:entry.ends_at,timezone:entry.timezone,appointment_state:entry.appointment_state,facts_version:2,
    resource_id:entry.resource_id,resource_name:entry.resource_name,display_duration:false,booking_number:entry.booking_number,service_id:entry.service_id}));
  return json(200,{version:1,kind:'list',server_now:iso(now()),items,next_cursor:null});
 }
 function answer({method='GET',path,search='',body}){
  if(path==='/api/booking-policy'&&method==='GET')return policy();
  if(path==='/api/availability'&&method==='GET')return availability(search);
  if(method==='POST'){
   if(path==='/api/checkout-context')return json(200,{ready:true});
   if(path==='/api/checkout')return checkout(body);
   if(path==='/api/checkout/status')return status(body);
   if(path==='/api/booking/details')return details(body);
  }
  return json(404,{code:'not_found'});
 }
 return {answer,read,bookings,epoch,settings};
}
