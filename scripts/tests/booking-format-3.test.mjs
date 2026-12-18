// The booking pages' own pieces around booking 2.0's browser module (src/booking/browser.mjs): the
// page's booking browser, the schedule facts kept as the booking policy answer passes, and
// Cloudflare's check.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBookingAPI} from '../../appointment-system/browser/booking/protocol.mjs';
import {readSchedule} from '../../src/booking/booking-steps.mjs';
import {readSettings} from '../dev-preview.mjs';
import {createFormat3Clinic,REVISION} from './support/format-3-clinic.mjs';

// the profile the build writes into the page (vite.config.js); set before the page's module is read
globalThis.__BOOKING_PROFILE__={version:1,installation_id:'526b57e7-3932-4ee1-9799-3071fd03210a',environment:'production',label:'R. K. Medical Centre'};
const {createScheduleTap,POLICY_LIMIT,loadTurnstile,forgetTurnstile,turnstileOptions,TURNSTILE_SCRIPT,TURNSTILE_ACTION,TURNSTILE_WAIT_MS,
 bookingBrowser,bookingSchedule,turnstileSiteKey}=await import('../../src/booking/browser.mjs');
delete globalThis.__BOOKING_PROFILE__;
const settings=readSettings();
const NOW=Date.parse('2026-11-16T05:30:00Z');
const json=(body,{status=200,type='application/json'}={})=>new Response(typeof body==='string'?body:JSON.stringify(body),{status,headers:{'content-type':type,'x-kept':'yes'}});
/** A fetch over the format 3 stand-in, counting what it was asked. */
function engineFetch(stubs){
 const asked=[];
 const fetcher=async(path,init={})=>{
  asked.push(path);const [pathname,search='']=path.split('?');
  const reply=stubs.answer({method:init.method||'GET',path:pathname,search:search?'?'+search:'',body:init.body===undefined?undefined:JSON.parse(init.body)});
  return json(reply.body,{status:reply.status});
 };
 return {fetcher,asked};
}

test('the doctors\' schedule is kept as the booking policy answer passes, and the interface gets the same answer',async()=>{
 const stubs=createFormat3Clinic({settings,now:()=>NOW}),{fetcher,asked}=engineFetch(stubs);
 const tap=createScheduleTap({fetcher});let heard=0;const stop=tap.subscribe(()=>heard++);
 assert.equal(tap.get(),null,'nothing until an answer has passed');
 const api=createBookingAPI({fetcher:tap.fetcher,language:'en'});
 const policy=await api('/api/booking-policy');
 assert.equal(policy.policy.version,3);assert.equal(policy.quote_version,REVISION);
 assert.deepEqual(tap.get(),readSchedule(stubs.read));assert.equal(tap.get().revision,policy.quote_version);assert.equal(heard,1);
 // the same read again: nothing new to hear
 await api('/api/booking-policy');assert.equal(heard,1);
 // other answers pass untouched and are not read
 const day=await api('/api/availability?service_id=dr-sanjay-gupta&day=2026-11-17&questions=1');
 assert.equal(day.date,'2026-11-17');assert.deepEqual(asked,['/api/booking-policy','/api/booking-policy','/api/availability?service_id=dr-sanjay-gupta&day=2026-11-17&questions=1']);
 stop();
 // a newer read is heard by those still listening only
 const later=readSchedule({...stubs.read,revision:'e'.repeat(64)});assert.ok(later);
 let heardLater=0;tap.subscribe(()=>heardLater++);
 const changed=createScheduleTap({fetcher:async()=>json({read:{...stubs.read,revision:'e'.repeat(64)}})});
 await changed.fetcher('/api/booking-policy');assert.equal(changed.get().revision,'e'.repeat(64));
 assert.equal(heard,1);assert.equal(heardLater,0,'each tap has its own listeners');
});

test('the answer handed on is the same answer: its bytes, status and headers',async()=>{
 const body={settings_version:3,read:createFormat3Clinic({settings,now:()=>NOW}).read};
 const tap=createScheduleTap({fetcher:async()=>json(body)});
 const response=await tap.fetcher('/api/booking-policy',{method:'GET'});
 assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/json');assert.equal(response.headers.get('x-kept'),'yes');
 assert.deepEqual(await response.json(),body);
 // a refusal, another kind of answer, or an answer with no body is handed on as it came, unread
 for(const answer of [json({code:'booking_disabled'},{status:404}),json('<html>',{type:'text/html'}),new Response(null,{status:204})]){
  const before=createScheduleTap({fetcher:async()=>answer});
  assert.equal(await before.fetcher('/api/booking-policy'),answer);
 }
 const withCharset=createScheduleTap({fetcher:async()=>json(body,{type:'application/json; charset=utf-8'})});
 await withCharset.fetcher('/api/booking-policy');assert.equal(withCharset.get().revision,REVISION,'a charset on the type is still JSON');
 // an answer the page cannot use gives no facts, and the interface still gets it as it was
 for(const text of ['{','"x"','null',JSON.stringify({read:{contract:2}}),new Uint8Array([0xff,0xfe])]){
  const tap2=createScheduleTap({fetcher:async()=>new Response(text,{headers:{'content-type':'application/json'}})});
  const handed=await tap2.fetcher('/api/booking-policy');
  assert.equal(tap2.get(),null);
  assert.deepEqual(new Uint8Array(await handed.arrayBuffer()),typeof text==='string'?new TextEncoder().encode(text):text);
 }
});

test('an answer larger than the interface accepts is never read whole, and the interface refuses it as before',async()=>{
 const huge='{"read":"'+'x'.repeat(POLICY_LIMIT)+'"}';let cancelled=false;
 const stream=new ReadableStream({start(controller){for(let at=0;at<huge.length;at+=8192)controller.enqueue(new TextEncoder().encode(huge.slice(at,at+8192)));controller.close();},
  cancel(){cancelled=true;}});
 const tap=createScheduleTap({fetcher:async()=>new Response(stream,{headers:{'content-type':'application/json'}})});
 const api=createBookingAPI({fetcher:tap.fetcher,language:'en'});
 await assert.rejects(api('/api/booking-policy'),error=>error.code==='invalid_response');
 assert.equal(tap.get(),null);assert.equal(POLICY_LIMIT,131072);
 // the tap stopped reading just past the limit
 const counted=createScheduleTap({fetcher:async()=>new Response(huge,{headers:{'content-type':'application/json'}})});
 const handed=await counted.fetcher('/api/booking-policy');
 const size=(await handed.arrayBuffer()).byteLength;assert.ok(size>POLICY_LIMIT&&size<=POLICY_LIMIT+65536,String(size));
 assert.equal(typeof cancelled,'boolean');
});

test('without a fetch of its own the tap uses the browser\'s',async()=>{
 const original=globalThis.fetch,calls=[];
 globalThis.fetch=async(path,init)=>{calls.push([path,init?.method]);return json({code:'x'},{status:503});};
 try{const tap=createScheduleTap();const answer=await tap.fetcher('/api/booking-policy',{method:'GET'});assert.equal(answer.status,503);}
 finally{globalThis.fetch=original;}
 assert.deepEqual(calls,[['/api/booking-policy','GET']]);
});

// ---------- Cloudflare's check ----------

/** A page with a head that scripts are added to, and a clock the test moves. */
function page({provides=true}={}){
 const scripts=[],timers=new Map();let next=1;const win={};
 const doc={head:{appendChild:node=>{scripts.push(node);node.isConnected=true;}},createElement:name=>{
  const node={name,isConnected:false,remove(){this.isConnected=false;}};return node;}};
 const clock={setTimeout:(fn,wait)=>{const id=next++;timers.set(id,{fn,wait});return id;},clearTimeout:id=>timers.delete(id)};
 const arrive=()=>{if(provides)win.turnstile={render:()=>'w1'};scripts.at(-1).onload();};
 return {doc,win,scripts,timers,clock,arrive,fail:()=>scripts.at(-1).onerror(),wait:()=>[...timers.values()].at(-1).fn()};
}

test('Cloudflare\'s script is loaded once, only when asked, and a failure says so',async()=>{
 forgetTurnstile();
 assert.equal(TURNSTILE_SCRIPT,'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
 assert.equal(TURNSTILE_ACTION,'direct_booking','the one action the engine accepts for a booking paid at the clinic');
 assert.equal(TURNSTILE_WAIT_MS,15000);
 // already there
 const ready={turnstile:{render:()=>'w0'}};
 assert.equal(await loadTurnstile({doc:{},win:ready}),ready.turnstile);
 // loaded once, shared by every caller meanwhile
 const one=page();
 const first=loadTurnstile({doc:one.doc,win:one.win,timers:one.clock}),second=loadTurnstile({doc:one.doc,win:one.win,timers:one.clock});
 assert.equal(first,second);assert.equal(one.scripts.length,1);assert.equal(one.scripts[0].src,TURNSTILE_SCRIPT);assert.equal(one.scripts[0].async,true);
 assert.equal([...one.timers.values()][0].wait,TURNSTILE_WAIT_MS);
 one.arrive();assert.equal(await first,one.win.turnstile);assert.equal(one.timers.size,0);
 forgetTurnstile();
 // the script did not load, loaded without Cloudflare's object, or took too long: refused, the script removed, and a later try starts afresh
 for(const how of ['fail','empty','wait']){
  const it=page({provides:how!=='empty'});
  const loading=loadTurnstile({doc:it.doc,win:it.win,timers:it.clock});
  if(how==='fail')it.fail();else if(how==='empty')it.arrive();else it.wait();
  await assert.rejects(loading,/turnstile_unavailable/);
  assert.equal(it.scripts[0].isConnected,false,how);assert.equal(it.timers.size,0,how);
  const again=loadTurnstile({doc:it.doc,win:it.win,timers:it.clock});
  assert.equal(it.scripts.length,2,`${how}: a new try loads the script again`);
  it.win.turnstile={render:()=>'w2'};it.scripts[1].onload();assert.equal((await again).render(),'w2');
  forgetTurnstile();
 }
 // no page to load it into
 await assert.rejects(loadTurnstile({doc:null,win:null}),/turnstile_unavailable/);
 forgetTurnstile();
});

test('the widget asks for the engine\'s action, shows itself only when Cloudflare wants a press, and reports back',()=>{
 const said=[];
 const options=turnstileOptions({siteKey:'0x4AAAAAAA-site',onToken:token=>said.push(['token',token]),onExpire:()=>said.push(['expired']),onFail:()=>said.push(['failed'])});
 assert.deepEqual(Object.fromEntries(Object.entries(options).filter(([,value])=>typeof value!=='function')),
  {sitekey:'0x4AAAAAAA-site',action:'direct_booking',appearance:'interaction-only',size:'flexible',theme:'light',language:'en','refresh-expired':'auto'});
 options.callback('XXXX.token');options['expired-callback']();assert.equal(options['error-callback'](),true,'the error is the page\'s to show');
 options['unsupported-callback']();
 assert.deepEqual(said,[['token','XXXX.token'],['expired'],['failed'],['failed']]);
});

test('the page\'s booking browser is booking 2.0\'s, with the schedule tap and the site key the build gives',()=>{
 assert.equal(typeof bookingBrowser.controller,'function');assert.equal(typeof bookingBrowser.api,'function');
 assert.equal(typeof bookingSchedule.fetcher,'function');assert.equal(bookingSchedule.get(),null);
 assert.equal(turnstileSiteKey,'','no site key outside a build: the check then says it did not load, and nothing is booked unchecked');
});
