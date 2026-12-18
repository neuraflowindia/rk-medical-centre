import {createBookingBrowser} from '../../appointment-system/browser/booking/index.mjs';
import {productState} from '../clinic/product-state.mjs';
import {readSchedule} from './booking-steps.mjs';
const profile=__BOOKING_PROFILE__;

// The page's booking browser (booking 2.0's), and the two things the clinic's booking pages add
// around it: the doctors' schedule facts, and Cloudflare's check.

// ---------- the doctors' schedule facts, kept as the booking policy answer passes ----------
//
// Booking 2.0's booking policy answer carries the website's public read, and the engine's booking
// interface folds it into its own state without the doctors' weekly hours, leave or the clinic's
// closed days. The page draws those on the day tiles, so it keeps them from the same answer: the
// fetch the interface makes is wrapped, the answer's bytes are read once (never more than the
// interface itself accepts), the facts are taken with readSchedule, and the interface is handed an
// equivalent answer built from the same bytes, status and headers, so it judges exactly what it
// would have judged. Nothing is sent, stored or asked for that the interface did not ask for.

/** The interface's own limit for the booking policy answer: a larger answer is refused by it all the same. */
export const POLICY_LIMIT=131072;
const POLICY_PATH='/api/booking-policy';

/** The answer's bytes, read up to one byte past the limit (enough for the interface to refuse a larger one). */
async function readBytes(response,limit){
 const reader=response.body.getReader(),chunks=[];let length=0;
 while(length<=limit){const {done,value}=await reader.read();if(done)break;chunks.push(value);length+=value.byteLength;}
 if(length>limit)void reader.cancel().catch(()=>{});
 const bytes=new Uint8Array(length);let at=0;
 for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.byteLength;}
 return bytes;
}

/**
 * `fetcher` is the fetch to wrap. Returns {fetcher, get, subscribe}: the wrapped fetch for the
 * booking interface, the latest schedule facts (null until a usable answer has passed), and a way to
 * hear when they change.
 */
export function createScheduleTap({fetcher=(path,init)=>globalThis.fetch(path,init)}={}){
 let schedule=null;const listeners=new Set();
 async function wrapped(path,init){
  const response=await fetcher(path,init);
  if(path!==POLICY_PATH||!response.ok||!response.body||response.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return response;
  const bytes=await readBytes(response,POLICY_LIMIT);
  if(bytes.byteLength<=POLICY_LIMIT){
   let next=null;
   try{next=readSchedule(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))?.read);}catch{next=null;}
   if(next&&next.revision!==schedule?.revision){schedule=next;for(const listener of [...listeners])listener();}
  }
  return new Response(bytes,{status:response.status,statusText:response.statusText,headers:response.headers});
 }
 return Object.freeze({fetcher:wrapped,get:()=>schedule,subscribe:listener=>{listeners.add(listener);return()=>listeners.delete(listener);}});
}

/** The doctors' hours, leave and closed days, kept from the booking policy answer as it passes. */
export const bookingSchedule=createScheduleTap();

// Booking 2.0's booking interface for a website whose pages were drawn for versions 1 and 2
// (docs/format-3-browser.md in the package, "The version 1/2-shaped interface over format 3").
export const bookingBrowser=createBookingBrowser({version:1,
  installation_id:profile.installation_id,environment:profile.environment,
  legacy_callbacks:[],legacy_receipts:[],
  payment:{name:profile.label,description:'Doctor appointment',color:'#17675e'}
},{product:productState,fetcher:bookingSchedule.fetcher,language:'en'});

// ---------- Cloudflare Turnstile ----------
//
// Cloudflare Turnstile, the check booking 2.0 asks for before a booking paid at the clinic (while
// the clinic does not check the visitor's phone with a code). The widget is this website's own,
// made "interaction-only": most visitors never see it; when Cloudflare wants a press, its box shows
// where the page placed it. Its answer (a token) is handed to the engine's booking interface, which
// sends it with the booking; the engine checks it with Cloudflare. The script is loaded only when
// the last step needs it.

/** Cloudflare's script, for widgets the page renders itself. */
export const TURNSTILE_SCRIPT='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** The one action the engine accepts for a booking paid at the clinic. */
export const TURNSTILE_ACTION='direct_booking';
/** How long the script may take to arrive before the page says the check did not load. */
export const TURNSTILE_WAIT_MS=15000;

let loading=null;
/** Cloudflare's `turnstile` object, loading its script once; rejects when it cannot be had. */
export function loadTurnstile({doc=globalThis.document,win=globalThis.window,src=TURNSTILE_SCRIPT,wait=TURNSTILE_WAIT_MS,timers=globalThis}={}){
 if(win?.turnstile)return Promise.resolve(win.turnstile);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  if(!doc?.createElement||!win){reject(new Error('turnstile_unavailable'));return;}
  const script=doc.createElement('script');
  script.src=src;script.async=true;
  const fail=()=>{timers.clearTimeout(timer);script.onload=script.onerror=null;script.remove();reject(new Error('turnstile_unavailable'));};
  const timer=timers.setTimeout(fail,wait);
  script.onload=()=>{timers.clearTimeout(timer);if(win.turnstile)resolve(win.turnstile);else fail();};
  script.onerror=fail;
  doc.head.appendChild(script);
 }).catch(error=>{loading=null;throw error;});
 return loading;
}
/** Forgets a load in progress (for a fresh page, and for tests). */
export function forgetTurnstile(){loading=null;}

/**
 * The widget's options. `onToken` receives Cloudflare's answer; `onExpire` is told when it lapses
 * (Cloudflare then makes a new one by itself); `onFail` when the check cannot be made here.
 */
export function turnstileOptions({siteKey,onToken,onExpire,onFail}){
 return {sitekey:siteKey,action:TURNSTILE_ACTION,appearance:'interaction-only',size:'flexible',theme:'light',language:'en',
  'refresh-expired':'auto',callback:token=>onToken(String(token)),'expired-callback':()=>onExpire(),
  'error-callback':()=>{onFail();return true;},'unsupported-callback':()=>onFail()};
}

/**
 * Cloudflare Turnstile's site key for this website's own widget (one widget per website, made for
 * its host and its aliases, "interaction-only"). It is public: a hosting value read when the site is
 * built. Its secret key is the engine's, never the page's.
 */
export const turnstileSiteKey=import.meta.env?.VITE_BOOKING_TURNSTILE_SITE_KEY||'';
