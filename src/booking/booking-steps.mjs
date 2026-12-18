// What the booking steps say and decide: words, doctors, days, time groups, step rules, the
// appointment card. No React, no markup, no clock of its own: everything is worked out from what
// the booking engine reports, so each decision can be tested without a browser.
// Used only by clinic-booking.jsx, so it travels in the lazy booking bundle.
import {doctors} from '../clinic/model.mjs';
import {doctorOrder} from '../clinic/care-catalogue.mjs';
import {doctorAvatars,closePortraits,clinicObjects} from '../clinic/client-media.mjs';
import {bookForSomeoneElseAnswer} from '../clinic/standins.mjs';
import {addressCard,actionLabels,doctorNeed,doctorShortName,localPhone,pagePaths} from '../clinic/page-content/shared.mjs';
import {localDate,money,timeLabel} from '../../appointment-system/browser/display-formatting.mjs';

const NBSP=' ',JOIN='\u2060';
/** Keep short pairs on one line, as the site's templates do: "Dr. Sanjay", "10:20 am", "94150 49410", "UP - 226016". */
export function keepTogether(value){
 return String(value)
  .replace(/\b(Dr|R|No|Reg)\. (?=\S)/gu,`$1.${NBSP}`)
  .replace(/(\d) (am|pm)\b/gu,`$1${NBSP}$2`)
  .replace(/\b(\d{5}) (\d{5})\b/gu,`$1${NBSP}$2`)
  // (a line may break after a hyphen even before a no-break space: the word joiner closes that gap)
  .replace(/\b([A-Z]{2}) - (\d{6})\b/gu,`$1${NBSP}-${JOIN}${NBSP}$2`);
}

/** Every sentence the booking steps print themselves (the engine supplies its own error sentences). */
export const words=Object.freeze({
 formLabel:'Book an appointment',
 progressLabel:'Booking steps',
 // phones show three thin bars and this count on one line; the step's heading names the step
 stepCount:(step,total)=>`Step ${step} of ${total}`,
 // said to a screen reader after the name of a finished step (the eye sees a tick)
 stepDone:'done',
 back:'Back',
 next:'Continue',
 change:'Change',
 doctor:Object.freeze({
  legend:'Doctor',
  prompt:'Choose a doctor to see the days and times.',
  unsure:'Not sure which doctor?',
  meet:'Meet the doctors',
  meetPath:pagePaths.doctors
 }),
 day:Object.freeze({
  legend:'Day',
  today:'Today',
  later:'Later date',
  dateField:'Appointment date',
  notOffered:'not available',
  // phones show the days as one row that is moved sideways: these two move it for the visitor
  more:'More days',
  earlier:'Earlier days'
 }),
 time:Object.freeze({
  legend:'Starting time',
  sessions:Object.freeze({morning:'Morning',evening:'Evening'}),
  checking:'Checking available times…',
  noneLeft:day=>`No starting times are left on ${day}. Choose another day, or call the clinic.`,
  noneInSession:session=>`No ${session} times are left.`,
  noSession:(session,weekday)=>`No ${session} appointments on ${weekday}s.`,
  // the doctor does not sit that day: a weekday off, leave, or a day the clinic is closed
  dayOff:day=>`No appointments on ${day}. Choose another day, or call the clinic.`,
  retry:'Check available times again',
  // the day's times could not be read (the engine's own sentence speaks of payments, which is wrong for this moment)
  failed:'We could not load the times. Check again, or call the clinic.',
  gone:'That starting time is no longer free. Please choose another.',
  // booking was paused while the visitor was in the steps; nobody took the time
  again:'Please choose your starting time again.'
 }),
 options:Object.freeze({
  checking:'Checking the doctors’ schedules…',
  failed:'We could not load the clinic’s appointment options.',
  retry:'Reload appointment options'
 }),
 missing:Object.freeze({doctor:'Choose a doctor',time:'Choose a starting time',checking:'Checking times…',timeShort:'choose a time'}),
 details:Object.freeze({
  name:'Patient’s full name',
  // The stand-in answer to "Can I book for a parent or someone else?", without its leading "Yes."
  someoneElse:`Booking for a parent or someone else? ${bookForSomeoneElseAnswer.replace(/^Yes\.\s*/u,'')}`,
  phone:'Phone number',
  // (a mobile number typed with a 0 in front is put right by the page, so the line need not forbid it)
  phoneHint:'10 digits. For a number outside India, start with + and the country code.',
  email:'Email address',
  emailHint:'Only if you would like a copy by email.',
  notes:'Anything the doctor should know?',
  optional:'optional'
 }),
 errors:Object.freeze({
  summary:'Check the details marked below.',
  name:'Enter the patient’s full name.',
  phoneMissing:'Enter a phone number.',
  phone:'Enter a 10-digit mobile number, or start with + and the country code.',
  emailMissing:'Enter an email address.',
  email:'Check this email address.'
 }),
 summary:Object.freeze({
  title:'Your visit',
  pending:'Not confirmed yet',
  day:'Day',time:'Starting time',fee:'Fee',place:'Where',
  empty:'Not chosen yet',
  checking:'Checking…',
  change:'Change doctor or time',
  // the last step also shows whose visit it is: what the tick box asks the visitor to check
  details:'Your details',patient:'Patient',phone:'Phone',email:'Email',
  changeDetails:'Change your details',
  // the doctor's own way of being paid (booking 2.0's route): "direct" is paid at the clinic
  direct:'pay at the clinic',
  online:'pay online'
 }),
 // How the visit is paid: the doctor's route, said as a fact (there is nothing to choose).
 payment:Object.freeze({
  legend:'Payment',
  direct:'Pay at the clinic',
  online:'Pay online',
  directNote:fee=>`${fee} when you arrive.`,
  onlineNote:'Continue to secure payment after this step.',
  // Before the last press only the fact is said; the number to call is on the appointment card and in the header.
  later:'You can change or cancel later by calling the clinic.'
 }),
 confirm:Object.freeze({
  ack:'I have checked the doctor, day, starting time and my details.',
  direct:'Confirm appointment',
  online:'Continue to payment',
  saving:'Saving your appointment…',
  // the line under the tick box: what the last press does, or the one thing it still waits for
  final:'This books your visit straight away.',
  tick:'Tick the box to confirm.',
  // Cloudflare's check that a person is booking: usually done unseen within a second or two
  guard:'Running a quick safety check…',
  checking:'Checking the latest times…'
 }),
 // Cloudflare's check could not be made in this browser (blocked, or no connection to it)
 guard:Object.freeze({
  failed:'The safety check did not load. Try it again, or call the clinic.',
  retry:'Try the check again'
 }),
 // said beside the thing that is still missing when the step's main button is pressed too early
 ask:Object.freeze({
  time:'Choose a starting time to continue.',
  day:'Choose another day to continue.'
 }),
 contact:Object.freeze({
  change:'To change or cancel, call',
  help:'Call the clinic:'
 }),
 // After the last press. While the request travels there is nothing to press: the screen says what
 // is happening and that nothing more is needed. The two ways to ask again appear only when no answer came.
 waiting:Object.freeze({
  saving:Object.freeze({title:'Saving your appointment…',text:'Nothing more is needed from you. Please keep this page open for a few seconds.'}),
  opening:Object.freeze({title:'Opening your appointment…',text:'One moment, please.'}),
  checking:Object.freeze({title:'Checking your booking…',text:'The same request is being checked, so it cannot be booked twice.'}),
  stalled:Object.freeze({title:'Your booking is not confirmed yet',text:'The clinic’s answer has not reached this page. Check again: the same request is used, so it cannot be booked twice.'}),
  check:'Check my booking',
  retry:'Retry the same request'
 }),
 // The engine will not take a booking in this browser: it could not read what it keeps in the tab
 // (the booking reference). It says so once, then its sentence is gone with its next reading, so the
 // page keeps the reason on screen. Most often the browser is set to keep no site data at all.
 blocked:Object.freeze({
  storageTitle:'Online booking cannot be used in this browser',
  storage:'This browser is set to keep no site data, so a booking made here could not be kept safe. Please call the clinic to arrange your visit. If you can, allow cookies and site data for this site and open this page again.',
  otherTitle:'Your saved booking could not be opened',
  other:'Please call the clinic before booking again.'
 }),
 // The appointment PDF. The package offers its two links for five seconds at most, and withdraws
 // them at its next routine check, while its own sentence about them stays. The page therefore
 // starts the download itself after the visitor's press and says what has happened in its own words.
 pdf:Object.freeze({
  // (not "another copy": the package's line about email copies, "No copy requested", stands beside these)
  done:'Your PDF has been downloaded. You can download it again whenever you need it.',
  opened:'Your PDF has been opened in a new tab. You can also download it whenever you need it.',
  ready:'Your PDF is ready. Press Download PDF or Open PDF.',
  closed:'The PDF was not downloaded. Press Download appointment PDF again to get it.',
  // "Find your booking" only: the package's routine check fell inside the making of the file and left
  // both of its buttons switched off (a fault of the package, noted for its next version)
  stuck:'The PDF could not be prepared this time. Press Back to my bookings, open the booking again and press Download appointment PDF.'
 }),
 receipt:Object.freeze({
  // The same five states the engine's own receipt names.
  titles:Object.freeze({confirmed:'Your appointment is confirmed',held:'Your time is reserved',expired:'This reservation has ended',
   cancelled:'This appointment was cancelled',payment_review:'Your payment is being checked'}),
  tags:Object.freeze({confirmed:'Confirmed',held:'Reserved',expired:'Ended',cancelled:'Cancelled',payment_review:'Being checked'}),
  directions:actionLabels.directionsShort,
  opensMaps:'(opens Google Maps)',
  bring:addressCard.bring,
  record:Object.freeze({show:'Show the full booking record',hide:'Hide the full booking record'}),
  refresh:'Refresh details',
  resume:'Continue payment',
  checkPayment:'Check payment status',
  another:'Book another appointment',
  anotherNote:'A second booking does not change this one.',
  atClinic:'pay at the clinic',
  online:'online payment'
 }),
});

/** The three steps: the engine's three stages, shown one at a time. */
export const STEPS=Object.freeze([
 Object.freeze({id:1,label:'Doctor and time',title:'Your doctor and starting time'}),
 Object.freeze({id:2,label:'Your details',title:'Your details'}),
 Object.freeze({id:3,label:'Check and confirm',title:'Check your visit and payment'})
]);

// ---------- doctors ----------

/** "sanjay" → "dr-sanjay-gupta" (the engine's name for that doctor's appointments); anything else → "". */
export function serviceFor(doctor){return doctorOrder.includes(doctor)?`dr-${doctor}-gupta`:'';}
/** The other way round; "" for a service the site does not know. */
export function doctorFor(service){return doctorOrder.find(id=>serviceFor(id)===service)||'';}
/** Each doctor's wash: the site's colour code for the two doctors. The name is always printed beside it. */
const TONES=Object.freeze({sanjay:'sage',parul:'rose'});

/**
 * What a doctor card prints for one of the engine's services. `need` is the doctor's field in the
 * site's short form ("General health and diabetes"): it stays on one line in a card on every
 * phone; `role` is the full form, for the summary.
 */
export function doctorChoice(service){
 const id=doctorFor(service.id);
 return Object.freeze({service:service.id,id,name:service.name,role:id?doctors[id].role:'',need:id?doctorNeed(id):'',tone:TONES[id]||'plain',
  avatar:id?doctorAvatars[id]:null,short:id?doctorShortName(id):service.name});
}

/**
 * Can the booking steps be drawn from this policy? Booking 2.0's settings format 3, as its booking
 * interface folds it (`policy.version` 3), for the clinic's kind of booking: a visit in person.
 */
export function usablePolicy(data){
 const policy=data?.policy;
 return !!policy&&policy.version===3&&policy.meeting==='in_person'&&policy.display_duration===false;
}
/** The doctor cards, in the engine's order: only services that can be booked now. */
export function doctorChoices(data){
 return usablePolicy(data)?data.policy.services.filter(item=>item.enabled).map(doctorChoice):[];
}

// ---------- each doctor's hours, leave and the clinic's closed days (booking 2.0's public read) ----------
//
// The booking policy answer carries the website's public read. The engine's booking interface folds
// it into its own state and keeps no hours, so the page keeps the few facts it draws from the same
// answer (browser.mjs reads them as the answer passes): each doctor's weekly hours, her own booking
// window, her leave (`away`) and the days the clinic is closed (`closed`). They only shape what is
// drawn; the engine stays the judge of every time it offers and every booking it takes.

const HEX64=/^[a-f0-9]{64}$/u,CLOCK=/^([01]\d|2[0-3]):[0-5]\d$/u;
const isWhole=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const isMoment=value=>typeof value==='string'&&value.length<=40&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/u.test(value)&&Number.isFinite(Date.parse(value));
const isWindow=item=>!!item&&typeof item==='object'&&isWhole(item.weekday,0,6)&&CLOCK.test(item.start)&&CLOCK.test(item.end);
const isSpan=item=>!!item&&typeof item==='object'&&isMoment(item.starts_at)&&isMoment(item.ends_at)&&Date.parse(item.starts_at)<Date.parse(item.ends_at);
const spans=list=>Object.freeze((list||[]).map(item=>Object.freeze({starts_at:item.starts_at,ends_at:item.ends_at})));
/**
 * The schedule facts of a public read, or null when the read is not one the page can use (then no
 * day is ruled out by hours, leave or closures: the engine's own answers still say what is free).
 */
export function readSchedule(read){
 const site=read?.site;
 if(!read||typeof read!=='object'||read.contract!==1||!HEX64.test(read.revision||'')||!site||typeof site!=='object'
  ||!isWhole(site.horizon_days,1,365)||!Array.isArray(read.providers))return null;
 if(site.closed!==undefined&&!(Array.isArray(site.closed)&&site.closed.every(isSpan)))return null;
 const providers={};
 for(const provider of read.providers){
  const horizon=provider?.timing?.horizon_days??null;
  if(typeof provider?.id!=='string'||!Array.isArray(provider.hours)||!provider.hours.every(isWindow)||!(horizon===null||isWhole(horizon,1,365))
   ||provider.away!==undefined&&!(Array.isArray(provider.away)&&provider.away.every(isSpan)))return null;
  providers[provider.id]=Object.freeze({hours:Object.freeze(provider.hours.map(item=>Object.freeze({weekday:item.weekday,start:item.start,end:item.end}))),
   horizon,away:spans(provider.away)});
 }
 return Object.freeze({revision:read.revision,horizon:site.horizon_days,closed:spans(site.closed),providers:Object.freeze(providers)});
}
/**
 * The schedule of the doctor behind a service: {hours, horizon, off} (`off` her leave and the
 * clinic's closed days), or null when it is not known: the facts kept are of another version of the
 * read than the engine's policy (`quote_version` is the read's revision), or name no such doctor.
 */
export function doctorSchedule(data,schedule,service){
 if(!usablePolicy(data)||!schedule||schedule.revision!==data.quote_version)return null;
 const resource=data.policy.services.find(item=>item.id===service)?.resource_id;
 const doctor=resource?schedule.providers[resource]:undefined;
 return doctor?Object.freeze({hours:doctor.hours,horizon:doctor.horizon??schedule.horizon,off:Object.freeze([...doctor.away,...schedule.closed])}):null;
}
/**
 * The days that can be booked: from the clinic's today (by the engine's clock) for the doctor's own
 * window of N days, which counts today as the first (booking 2.0's rule). Without her schedule, the
 * website's window. null until the engine's policy is read.
 */
export function bookingWindow(data,doctor=null){
 if(!usablePolicy(data))return null;
 const first=localDate(data.server_now,data.policy.timezone);
 return Object.freeze({first,last:addDays(first,(doctor?.horizon??data.policy.horizon_days)-1)});
}

// ---------- days ----------

const isDay=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'));
const noon=iso=>new Date(iso+'T12:00:00Z');
const dayPart=(iso,options)=>new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',...options}).format(noon(iso));
/** Move a calendar day by whole days. */
export function addDays(iso,days){const date=noon(iso);date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);}
/** The weekday as the clinic's settings count it: Monday is 0, Sunday is 6. */
export function weekdayOf(iso){return (noon(iso).getUTCDay()+6)%7;}
/** "Tuesday 17 November" */
export function dayLong(iso){return isDay(iso)?`${dayPart(iso,{weekday:'long'})} ${dayPart(iso,{day:'numeric'})} ${dayPart(iso,{month:'long'})}`:'';}
/** "Tue 17 Nov" */
export function dayShort(iso){return isDay(iso)?`${dayPart(iso,{weekday:'short'})} ${dayPart(iso,{day:'numeric'})} ${dayPart(iso,{month:'short'})}`:'';}

/** The instant a calendar day begins on the clinic's clock. */
export function dayStart(iso,timezone='Asia/Kolkata'){
 const guess=Date.parse(iso+'T00:00:00Z');
 const offset=at=>{
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',
   hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date(at)).map(part=>[part.type,Number(part.value)]));
  return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second)-at;
 };
 const first=guess-offset(guess);
 return guess-offset(first);
}
/** Is the whole day (on the clinic's clock) inside one of the spans of leave or closure? */
export function dayClosed(iso,off=[],timezone='Asia/Kolkata'){
 if(!isDay(iso)||!off.length)return false;
 const from=dayStart(iso,timezone),to=dayStart(addDays(iso,1),timezone);
 return off.some(span=>Date.parse(span.starts_at)<=from&&Date.parse(span.ends_at)>=to);
}
/** How many day tiles are offered before "Later date". Two weeks: on wide screens each column is a weekday. */
export const DAY_TILES=14;
/**
 * The day tiles, starting at the clinic's own "today".
 *   first, last  the booking window (ISO days)
 *   hours        the chosen doctor's weekly sitting hours, or null when not known (then no day is ruled out)
 *   off          her leave and the clinic's closed days (spans of time, as the public read gives them)
 * A tile is `available` when the day is inside the window, the doctor sits that weekday and the
 * whole day is neither her leave nor a day the clinic is closed. (Leave for part of a day leaves the
 * day open: the engine simply offers no times inside it.)
 */
export function dayTiles({first,last,hours=null,off=[],timezone='Asia/Kolkata',count=DAY_TILES}={}){
 if(!isDay(first))return [];
 return Array.from({length:count},(_,index)=>{
  const iso=addDays(first,index);
  const sits=hours===null||hours.some(window=>window.weekday===weekdayOf(iso));
  return Object.freeze({iso,label:index===0?words.day.today:dayPart(iso,{weekday:'short'}),number:dayPart(iso,{day:'numeric'}),
   month:dayPart(iso,{month:'short'}),spoken:dayLong(iso),available:sits&&(!isDay(last)||iso<=last)&&!dayClosed(iso,off,timezone)});
 });
}
/**
 * The day to show when a doctor is chosen: the day on screen while she can be seen that day (or it
 * lies beyond the tiles, in the date box), otherwise her next day that can be chosen (her first one
 * when none follows); the day on screen when she has none.
 */
export function openDayFor(tiles,current){
 if(!tiles.length||tiles.some(tile=>tile.available&&tile.iso===current)||dayBeyondTiles(tiles,current))return current;
 const open=tiles.filter(tile=>tile.available);
 return (open.find(tile=>tile.iso>current)||open[0])?.iso||current;
}
/** The chosen day is one of the tiles, and the doctor cannot be seen on it. */
export function dayIsOff(tiles,iso){return tiles.some(tile=>tile.iso===iso&&!tile.available);}
/**
 * The day tiles are one stop for the Tab key; the arrow keys move between the days that can be
 * chosen (Home and End go to the first and last). Returns the day to move to, or "" to stay.
 */
export function tileMove(tiles,current,key){
 const open=tiles.filter(tile=>tile.available).map(tile=>tile.iso),at=open.indexOf(current);
 if(!open.length)return '';
 const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[key];
 if(key==='Home')return open[0]===current?'':open[0];
 if(key==='End')return open.at(-1)===current?'':open.at(-1);
 if(!step)return '';
 if(at<0)return open[0];
 return open[at+step]||'';
}
/** The tile that takes the Tab key: the chosen day when it is a tile, otherwise the first day that can be chosen. */
export function tileStop(tiles,chosen){
 return tiles.find(tile=>tile.available&&tile.iso===chosen)?.iso||tiles.find(tile=>tile.available)?.iso||'';
}
/** The height, in px, of the group's name, the session's name and one row of starting times: what must be in sight for "the first times are seen". */
export const FIRST_TIMES=130;
/** Is the chosen day one of the tiles? If not, the date box stays open so the choice can be seen. */
export function dayBeyondTiles(tiles,iso){return isDay(iso)&&!tiles.some(tile=>tile.iso===iso);}

// ---------- starting times ----------

const minutesOf=text=>{const [hours,minutes]=String(text).split(':').map(Number);return hours*60+minutes;};
/** The clinic's morning session runs past noon (last start 1:30 pm); the evening one starts at 6 pm. */
export const SESSION_SPLIT=15*60;
export const SESSIONS=Object.freeze(['morning','evening']);
const sessionOf=minutes=>minutes<SESSION_SPLIT?'morning':'evening';
/** Minutes after midnight of a moment, on the clinic's clock. */
export function clinicMinutes(instant,timezone='Asia/Kolkata'){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hourCycle:'h23',hour:'numeric',minute:'numeric'})
  .formatToParts(new Date(instant)).map(part=>[part.type,Number(part.value)]));
 return parts.hour*60+parts.minute;
}
/** Which sessions the doctor holds on that day's weekday: {morning, evening}. */
export function sessionsOn(hours,iso){
 const held={morning:false,evening:false};
 if(!isDay(iso))return held;
 for(const window of hours||[])if(window.weekday===weekdayOf(iso))held[sessionOf(minutesOf(window.start))]=true;
 return held;
}
/**
 * The day's starting times in the clinic's two sessions. Each group carries its pills (the engine's
 * time with its label) and, when it has none, the sentence to print instead.
 */
export function slotGroups(slots,{timezone='Asia/Kolkata',hours=null,day=''}={}){
 const held=hours===null?{morning:true,evening:true}:sessionsOn(hours,day);
 const pills={morning:[],evening:[]};
 for(const slot of slots||[])pills[sessionOf(clinicMinutes(slot.starts_at,timezone))].push(Object.freeze({...slot,label:timeLabel(slot.starts_at,timezone)}));
 return SESSIONS.map(id=>Object.freeze({id,label:words.time.sessions[id],slots:Object.freeze(pills[id]),
  none:pills[id].length?'':held[id]?words.time.noneInSession(id):words.time.noSession(id,dayPart(day,{weekday:'long'}))}));
}

// ---------- a change that must wait for the booking-state check ----------

/**
 * The engine reads the day's times only while booking is admitted. A change of doctor or day made
 * during the short booking-state check is therefore held and handed over when the check ends, so
 * the times on screen always belong to the doctor and day on screen. Other edits never wait.
 */
export const waitsForAdmission=name=>name==='service'||name==='day';
/** Keep one waiting change per name; the latest wins. */
export function holdEdit(held,name,value){return Object.freeze({...(held||{}),[name]:value});}
/** The waiting changes in the order the engine must hear them: the doctor first, then the day. */
export function releaseEdits(held){
 return ['service','day'].filter(name=>held&&Object.hasOwn(held,name)).map(name=>[name,held[name]]);
}

// ---------- step rules ----------

/** Which screen the engine's state calls for. */
export function screenFor({viewAvailable,state}){
 if(!viewAvailable)return 'unavailable';
 if(state.receipt)return 'receipt';
 if(state.credential)return 'checking';
 if(state.phase==='blocked')return 'blocked';
 return 'form';
}
/**
 * What the screen after the last press shows.
 *   wait   what the page is waiting for: 'save' (the last press), 'open' (a saved booking is being
 *          read again), 'check' (the visitor asked for another check), or '' (nothing was asked)
 *   error  the engine's sentence, when it has one
 * 'saving', 'opening' and 'checking' are quiet waiting states with nothing to press; 'stalled'
 * offers the two ways to ask again and the clinic's number.
 */
export function waitingView({wait='',error=''}={}){
 if(error||!wait)return 'stalled';
 return wait==='save'?'saving':wait==='open'?'opening':'checking';
}
/**
 * What the screen says when the engine will not take a booking in this browser.
 *   storageRefused  the browser keeps no site data (the page's own storage guard found out)
 *   sentence        what the engine said when it started, if anything
 */
export function blockedWords({storageRefused=false,sentence=''}={}){
 return storageRefused?Object.freeze({title:words.blocked.storageTitle,text:words.blocked.storage})
  :Object.freeze({title:words.blocked.otherTitle,text:sentence||words.blocked.other});
}
/** How long the page waits for the engine to take a request up before it shows the ways to ask again. */
export const WAIT_GRACE=4000;
/** What step 1 still needs before "Continue": "" when it may go on, else "doctor", "time" or "checking". */
export function stepOneMissing({chosen,held=null,state,usable}){
 if(!usable||!chosen||!state.service)return 'doctor';
 if(held||state.slotsStatus==='loading')return 'checking';
 if(!state.day||!state.slot||!state.slotsFresh||!state.policyFresh)return 'time';
 return '';
}
/** A chosen time has gone (taken by someone else, or the day's times changed): the visitor must choose again. */
export function mustChooseAgain({step,state,usable}){
 return step>1&&usable&&state.policyFresh&&state.slotsStatus==='ready'&&!state.slot;
}

const EMAIL=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u;
/**
 * Many people here type their mobile number with a 0 in front. The engine puts +91 before an
 * Indian number exactly as typed, so the one 0 is taken off first: "098765 43210" → "98765 43210".
 * Anything else is returned as it is.
 */
export function tidyPhone(value){
 const raw=String(value??'');
 return /^0[1-9][0-9]{9}$/u.test(raw.replace(/[\s()-]/gu,''))?raw.replace(/^\s*(?:\(0\)|0)[\s-]*/u,''):raw;
}
/** A phone number the engine can read: ten digits for India (one 0 in front is taken off), or + and a country code. */
export function validPhone(value){
 const raw=tidyPhone(value).trim();
 if(!raw||!/^[+0-9 ()-]+$/u.test(raw))return false;
 const digits=raw.replace(/[\s()-]/gu,'');
 return digits.startsWith('+')?/^\+[1-9][0-9]{6,14}$/u.test(digits):/^[0-9]{10}$/u.test(digits);
}
/** The engine's own rule for which country a number belongs to: one that starts with + carries its code. */
export function phoneCountry(value){return String(value??'').trim().startsWith('+')?'other':'91';}
/**
 * What is wrong with the details, by field name: {} when step 2 may go on. The engine checks
 * again on the last press; this only catches what a visitor can put right at once.
 */
export function detailProblems(details,{requiredContacts=['phone']}={}){
 const problems={};
 if(Array.from(String(details.full_name||'').trim()).length<2)problems.full_name=words.errors.name;
 const phone=String(details.phone||'').trim();
 if(!phone){if(requiredContacts.includes('phone'))problems.phone=words.errors.phoneMissing;}
 else if(!validPhone(phone))problems.phone=words.errors.phone;
 const email=String(details.email||'').trim();
 if(!email){if(requiredContacts.includes('email'))problems.email=words.errors.emailMissing;}
 else if(!EMAIL.test(email))problems.email=words.errors.email;
 return Object.freeze(problems);
}
/** The detail fields in the order they are printed (and the order the cursor goes to the first problem). */
export const DETAIL_FIELDS=Object.freeze(['full_name','phone','email']);

/**
 * Does the last press need Cloudflare's check? Booking 2.0 asks for it on a booking paid at the
 * clinic while the clinic does not check the visitor's phone with a code.
 */
export function needsGuard(state){
 return state?.payment_method==='direct'&&state.policy?.policy.phone_code===false;
}
/**
 * What the last step still needs before the last press: "" when it may go, else "checking" (the
 * engine is re-reading the options or the times, or offers no way to pay for this doctor now),
 * "tick", or "guard" (Cloudflare's check has not answered yet). The way to pay is the doctor's own:
 * there is nothing to choose. Admission is not part of it: a press made during a booking-state
 * check is kept and handed over when the check ends.
 */
export function stepThreeMissing({usable,state,methodAvailable=false,held=null}){
 if(!usable||!state.policyFresh||!state.slotsFresh||!state.slot||!state.quote||held||!state.payment_method||!methodAvailable)return 'checking';
 if(!state.ack)return 'tick';
 return needsGuard(state)&&!state.details?.turnstile_token?'guard':'';
}
/** The last button's words: what the press will do for the doctor's way of being paid. */
export function confirmLabel({busy=false,method=''}={}){
 if(busy)return words.confirm.saving;
 return method==='online'?words.confirm.online:words.confirm.direct;
}
/** The line under the tick box: what the last press does, or the one thing it still waits for. */
export function confirmHint({missing=''}={}){
 return missing==='tick'?words.confirm.tick:missing==='guard'?words.confirm.guard:missing==='checking'?words.confirm.checking:words.confirm.final;
}
/**
 * Which part of the step the visitor is shown when the main button is pressed too early:
 * "doctor", "day" (no starting time can be chosen on the day shown), "time", "tick", "guard"
 * (Cloudflare's box), or "" when there is nothing to point at (the engine is still reading).
 */
export function askFor({step,missing='',timesShown=true}={}){
 if(step===1)return missing==='doctor'?'doctor':missing==='time'?(timesShown?'time':'day'):'';
 if(step===3)return missing==='tick'||missing==='guard'?missing:'';
 return '';
}

// ---------- a focused control is never under the bar ----------

/**
 * How far the page must move up so that a control which has just taken the cursor is clear of the
 * bar at the foot of the screen (the browser itself moves the page only when a control is outside
 * the screen, not when it is under the bar). 0 when it is clear, or beside the bar.
 *   box  the control's place on the screen ({top, bottom, left, right})
 *   bar  the bar's ({top, left, right}); null when the bar is not held at the foot of the screen
 *   air  the room kept between the two
 */
export function liftAboveBar({box,bar,air=16}={}){
 if(!box||!bar||Math.min(box.right,bar.right)-Math.max(box.left,bar.left)<=0)return 0;
 return Math.max(0,Math.round(box.bottom+air-bar.top));
}

// ---------- the appointment PDF: one press gives the file ----------
//
// The package's PDF action has two presses ("Download appointment PDF", then "Download PDF"), and
// its second button lasts five seconds at most: it is also withdrawn at the engine's next routine
// check of the booking state, which may come a fraction of a second later, while the sentence
// "Your PDF is ready. Use Download PDF or Open PDF." stays on screen. Nothing of that can be changed
// in the package. So the page helps from outside, and only after the visitor's own press:
//   - for PDF_HELP_MS after that press, the moment the package offers its download link the page
//     presses it, so one press gives the file;
//   - if the routine check cuts the preparation short, the page asks the package once more;
//   - the package's own sentence is covered, and the page says what has happened in its own line.
// One thing the page cannot repair from outside: under "Find your booking", a routine check that
// falls inside the making of the file can leave the package's "Refresh details" and "Download
// appointment PDF" switched off for good. The page then says so, and names the way out.

/** How long after the visitor's press the page may act for them (the time a browser counts a press as theirs). */
export const PDF_HELP_MS=5000;
/** A routine check that began inside those five seconds has ended by this much later. */
export const PDF_CURSOR_GRACE_MS=1000;
/** No routine check keeps the package's buttons switched off for this long: after it, they are off for good. */
export const PDF_STUCK_MS=4000;
/** The package's PDF button, by its words ("Download appointment PDF", "Refresh PDF", "Preparing PDF…"). */
export const PDF_BUTTON=/PDF/u;
/** … while it is making the file. */
export const PDF_BUSY=/^Preparing/u;
/** The package's sentence about its two links, which outlives them. */
export const PDF_SENTENCE=/^Your PDF is ready\./u;
/** Nothing asked. */
export const pdfIdle=Object.freeze({asked:false,armedUntil:0,stale:'',began:false,offered:false,auto:false,taken:'',retried:false,deadSince:null});
/** The visitor pressed the package's PDF button. `stale` is a download link already on screen from an earlier press. */
export function pdfPressed(now,stale=''){
 return Object.freeze({...pdfIdle,asked:true,armedUntil:now+PDF_HELP_MS,stale:String(stale||'')});
}
/**
 * The package's part of the screen changed.
 *   view  {href (its download link's address, "" when there is none), busy (it is making the file),
 *          ready (its PDF button can be pressed), dead (a found booking whose every button but
 *          "Back to my bookings" is switched off)}
 * Returns the new state and what the page does now: 'download' (press the package's download link),
 * 'retry' (press its PDF button once more: the routine check cut the first try short) or ''.
 */
export function pdfSeen(state,view,now){
 if(!state.asked)return Object.freeze({state,act:''});
 const armed=now<=state.armedUntil,fresh=!!view.href&&view.href!==state.stale;
 // since when the found booking's buttons have all been off with nothing being made (null: they are not)
 const deadSince=view.dead&&!view.busy?state.deadSince??now:null;
 let next=deadSince===state.deadSince?state:{...state,deadSince},act='';
 if(fresh){
  if(armed&&!next.auto&&!next.taken)act='download';
  if(!next.offered||act)next={...next,offered:true,auto:next.auto||act==='download'};
 }else if(view.busy){
  if(!next.began)next={...next,began:true};
 }else if(next.began&&!next.offered&&!next.retried&&armed&&view.ready){
  next={...next,began:false,retried:true};act='retry';
 }
 return Object.freeze({state:next===state?state:Object.freeze(next),act});
}
/** A press on one of the package's two links went through: 'saved' (Download PDF) or 'opened' (Open PDF). */
export function pdfTook(state,kind){
 return state.asked&&(kind==='saved'||kind==='opened')?Object.freeze({...state,taken:state.taken==='saved'?'saved':kind}):state;
}
/** Which of the page's own lines is shown: a key of `words.pdf`, or "" for none. */
export function pdfLine(state,view,now=0){
 if(!state.asked)return '';
 if(state.taken==='saved')return 'done';
 if(state.taken==='opened')return 'opened';
 if(view.href)return 'ready';
 if(state.offered)return 'closed';
 // nothing came, and the package's buttons have been off for longer than any routine check lasts
 return state.began&&!view.busy&&!!view.dead&&state.deadSince!==null&&now-state.deadSince>PDF_STUCK_MS?'stuck':'';
}
/**
 * From the press until the package answers, its sentence about the two links is expected: it is
 * covered before it arrives, so that it is never read out. (Afterwards it is covered for what it says.)
 */
export function pdfWaiting(state){
 return state.asked&&!state.offered;
}
/** While the page may still ask once more, the package's own "could not be prepared" is not shown. */
export function pdfHolding(state,now){
 return state.asked&&!state.offered&&!state.retried&&now<=state.armedUntil;
}
/**
 * The package switches its PDF button off while it makes the file and during its routine check, and
 * a browser then drops the cursor from it. For this long after the visitor's press the page gives
 * the cursor back to that button, so a person using the keyboard ends where they pressed. Later the
 * page leaves the cursor alone: it would otherwise name the button aloud every five seconds.
 */
export function pdfKeepsCursor(state,now){
 return state.asked&&now<=state.armedUntil+PDF_CURSOR_GRACE_MS;
}

// ---------- Back, Forward and refresh ----------
//
// Each step is an entry in the browser's history, so Back means "the step before" and leaves the
// page only from step 1. What the visitor has chosen and typed is kept so that Back, Forward and a
// refresh bring it back:
//   - in the history entry: the step's number and how many entries of the flow lie before it.
//     Nothing personal;
//   - while the page stays open: the engine's own coordinator, exactly as it stood (the site draws
//     the page again on Back and Forward; the booking screens then take the same coordinator up
//     again instead of starting a new one). In memory only;
//   - for a refresh, in the tab's own storage (sessionStorage, where the engine keeps its booking
//     reference): one record with the doctor, day, starting time, the way of paying and the four
//     boxes of step 2: the same details the page already holds while it is open, and nothing more.
//     The tick is never kept. The record is removed the moment the booking is sent, is not read
//     once it is DRAFT_MINUTES old, and goes with the tab.
// A fresh arrival (a link, a typed address) starts clean: only an entry the flow itself marked
// brings anything back.

/** The name under which the flow marks its own history entries. */
export const HISTORY_MARK='rkBooking';
/** The name of the kept record in the tab's storage. */
export const DRAFT_KEY='rk-booking-draft-v1';
/** How long the kept record may be read after its last change. */
export const DRAFT_MINUTES=30;
/** The boxes of step 2: the only personal details kept. */
export const DRAFT_DETAILS=Object.freeze(['full_name','phone','email','notes']);
const DRAFT_LIMITS=Object.freeze({full_name:100,phone:32,email:254,notes:2000});
const isInstant=value=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value));

/** The flow's mark on a history entry: {step, depth}, or null when the entry is not one of the flow's. */
export function readMark(historyState){
 const mark=historyState&&typeof historyState==='object'?historyState[HISTORY_MARK]:null;
 return mark&&typeof mark==='object'&&STEPS.some(step=>step.id===mark.step)&&Number.isInteger(mark.depth)&&mark.depth>=0&&mark.depth<=99
  ?Object.freeze({step:mark.step,depth:mark.depth}):null;
}
/** The history state for an entry of the flow: whatever the site keeps there, plus the mark. */
export function withMark(historyState,mark){
 return {...(historyState&&typeof historyState==='object'?historyState:{}),[HISTORY_MARK]:{step:mark.step,depth:mark.depth}};
}
/** What is kept of an unfinished booking. `chosen` says the visitor chose the doctor (the engine starts with one of its own). */
export function draftRecord({state,chosen=false,now}){
 return Object.freeze({v:1,at:now,chosen:!!chosen,service:state.service||'',day:state.day||'',
  slot:state.slot?Object.freeze({starts_at:state.slot.starts_at,ends_at:state.slot.ends_at}):null,
  payment_method:state.payment_method||'',
  details:Object.freeze(Object.fromEntries(DRAFT_DETAILS.map(name=>[name,String(state.details?.[name]??'').slice(0,DRAFT_LIMITS[name])])))});
}
/** A kept record read back: null unless it is whole, of this version and not older than DRAFT_MINUTES. */
export function parseDraft(text,now){
 let value;
 try{value=JSON.parse(text);}catch{return null;}
 if(!value||typeof value!=='object'||value.v!==1||typeof value.at!=='number'||!(now-value.at>=0&&now-value.at<=DRAFT_MINUTES*60000))return null;
 if(typeof value.chosen!=='boolean'||typeof value.service!=='string'||value.service.length>80||!(value.day===''||isDay(value.day)))return null;
 if(!(value.slot===null||value.slot&&isInstant(value.slot.starts_at)&&isInstant(value.slot.ends_at)))return null;
 // (a record kept before booking 2.0 may name "at_clinic": it is read, and the doctor's own route is used)
 if(!['','at_clinic','direct','online'].includes(value.payment_method)||!value.details||typeof value.details!=='object')return null;
 if(!DRAFT_DETAILS.every(name=>typeof value.details[name]==='string'&&value.details[name].length<=DRAFT_LIMITS[name]))return null;
 return Object.freeze({v:1,at:value.at,chosen:value.chosen,service:value.service,day:value.day,
  slot:value.slot?Object.freeze({starts_at:value.slot.starts_at,ends_at:value.slot.ends_at}):null,payment_method:value.payment_method,
  details:Object.freeze(Object.fromEntries(DRAFT_DETAILS.map(name=>[name,value.details[name]])))});
}
/** `storage` is a function that returns the tab's storage; a browser that refuses it simply keeps nothing. */
export function saveDraft(storage,record){
 try{storage().setItem(DRAFT_KEY,JSON.stringify(record));return true;}catch{return false;}
}
/** The kept record, or null. One that is too old or damaged is removed as it is found. */
export function loadDraft(storage,now){
 try{
  const store=storage(),text=store.getItem(DRAFT_KEY);
  if(text===null)return null;
  const record=parseDraft(text,now);
  if(!record)store.removeItem(DRAFT_KEY);
  return record;
 }catch{return null;}
}
export function clearDraft(storage){
 try{storage().removeItem(DRAFT_KEY);return true;}catch{return false;}
}
/**
 * How the steps begin on this history entry.
 *   mark   the flow's mark on the entry, or null for a fresh arrival (a link, a typed address)
 *   live   what the page still holds from a moment ago, when Back or Forward led here without a
 *          new page: {state (the engine's), here (the entry left), chosen}; otherwise null
 *   saved  the record kept in the tab, for a refresh; otherwise null
 * Returns the step to show; `saved` when the kept choices must be handed back to the engine;
 * `go` when the browser must move again (this entry's step cannot be shown, or a finished booking
 * is being left); `relabel` when the entry must carry another step; `short` names what stopped the
 * entry's own step from being shown ("doctor", "time", "day" or "details"), so the page can say why.
 */
export function flowStart({mark=null,live=null,saved=null}={}){
 if(mark&&live){
  const usable=usablePolicy(live.state.policy),steps=screenFor({viewAvailable:true,state:live.state})==='form';
  const missing=stepOneMissing({chosen:live.chosen,state:live.state,usable});
  const problems=detailProblems(live.state.details,{requiredContacts:live.state.policy?.policy.required_contacts});
  const move=arrival({mark,from:live.here,steps,allowed:furthestStep({missing,problems})});
  const step=move.step||mark.step;
  const short=!steps||step===mark.step?'':step===1?askFor({step:1,missing,timesShown:live.state.slotsStatus==='ready'&&live.state.slots.length>0})||'time':'details';
  return Object.freeze({step,depth:mark.depth,saved:null,live:true,go:move.go||0,relabel:move.mark||null,short});
 }
 const returning=!!(mark&&saved);
 return Object.freeze({step:returning?mark.step:1,depth:mark?mark.depth:0,saved:returning?saved:null,live:false,go:0,relabel:null,short:''});
}
/**
 * Bringing the kept choices back, one engine edit at a time (the engine reads a day's times after
 * each change of doctor or day, and accepts only a starting time it is offering now). The way of
 * paying is not handed back: it is the doctor's own, set by the engine with the doctor.
 *   window  the days that can be booked ({first, last}); without it, the website's window
 * Returns {edits, done, kept}: the edits to hand over next; `done` when nothing more will follow;
 * `kept` is false when the starting time could not be brought back (`gone` when it is no longer offered).
 */
export function restoreNext({saved,state,usable,window=null}){
 const wait=Object.freeze({edits:Object.freeze([]),done:false,kept:false,gone:false});
 const stop=(kept,gone=false)=>Object.freeze({edits:Object.freeze([]),done:true,kept,gone});
 if(!saved)return stop(true);
 if(!usable||!state.policyFresh)return state.loadingPolicy?wait:stop(false);
 const one=(name,value)=>Object.freeze({edits:Object.freeze([Object.freeze([name,value])]),done:false,kept:false,gone:false});
 if(!saved.chosen||!saved.service)return stop(!saved.slot);
 if(state.service!==saved.service)return state.policy.policy.services.some(item=>item.id===saved.service&&item.enabled)?one('service',saved.service):stop(false);
 if(saved.day&&state.day!==saved.day){
  const range=window||bookingWindow(state.policy);
  return saved.day>=range.first&&saved.day<=range.last?one('day',saved.day):stop(false,!!saved.slot);
 }
 if(!saved.slot)return stop(true);
 if(state.slotsStatus==='loading'||state.slotsStatus==='idle')return wait;
 if(state.slotsStatus!=='ready'||!state.slotsFresh)return stop(false);
 const slot=state.slots.find(item=>item.starts_at===saved.slot.starts_at&&item.ends_at===saved.slot.ends_at);
 if(!slot)return stop(false,true);
 if(state.slot?.starts_at!==slot.starts_at)return one('slot',slot);
 return stop(true);
}
/** The furthest step that may be shown: 1 until step 1 is complete, 2 until the details pass, then 3. */
export function furthestStep({missing='',problems={}}={}){
 if(missing)return 1;
 return Object.keys(problems).length?2:3;
}
/**
 * The browser arrived on one of the flow's own entries (Back or Forward).
 *   mark, from  the entry arrived on and the entry left ({step, depth})
 *   steps       false when no step can be shown: the booking is being saved, is saved, or booking is paused
 *   allowed     the furthest step that may be shown now
 * Returns {step} to show; with {go: n} the browser must move again (this entry's step cannot be
 * shown, or a finished booking is being left); with {mark} this entry is re-labelled instead.
 */
export function arrival({mark,from,steps=true,allowed=3}){
 if(!steps)return Object.freeze(mark.depth<from.depth?{go:-(mark.depth+1)}:{});
 const step=Math.min(mark.step,allowed),short=mark.step-step;
 if(!short)return Object.freeze({step});
 return Object.freeze(short<=mark.depth?{step,go:-short}:{step,mark:Object.freeze({step,depth:mark.depth})});
}
/** Going back to an earlier step from inside the page: through the browser's own history when those entries are there. */
export function retreat({from,target}){
 const back=from.step-target;
 return Object.freeze(back>0&&back<=from.depth?{go:-back}:{mark:Object.freeze({step:target,depth:from.depth})});
}
/** Continue: the next step is a new entry, one deeper. */
export function advanceMark(from,target){return Object.freeze({step:target,depth:Math.min(from.depth+1,99)});}

// ---------- the summary ("Your visit") ----------

/**
 * What the summary prints, from the engine's state. `shown` carries a doctor or day the visitor
 * has just chosen that the engine has not been told yet (see holdEdit).
 */
export function visitSummary({state,usable,chosen=true,shown={},methodAvailable=false}){
 const policy=usable?state.policy.policy:null;
 const serviceId=shown.service??state.service,day=shown.day??state.day;
 const service=policy&&chosen?policy.services.find(item=>item.id===serviceId)||null:null;
 const waiting=Object.keys(shown).length>0||state.slotsStatus==='loading'||!!state.loadingPolicy;
 const settled=!!(policy&&service&&state.slot&&state.slotsFresh&&state.policyFresh&&Object.keys(shown).length===0);
 const amount=settled&&state.quote?state.quote.amount_paise:service?.pricing.amount_paise;
 return Object.freeze({
  doctor:service?doctorChoice(service):null,
  day:service&&day?dayLong(day):'',
  dayShort:service&&day?dayShort(day):'',
  time:settled?timeLabel(state.slot.starts_at,policy.timezone):'',
  waiting:!!service&&waiting&&!settled,
  fee:Number.isSafeInteger(amount)?money(amount):'',
  payment:methodAvailable&&['direct','online'].includes(state.payment_method)?words.summary[state.payment_method]:'',
  place:policy?.location?Object.freeze({name:policy.location.name,address:policy.location.address}):null,
  // whose visit it is, as typed on step 2 (shown on the last step)
  patient:Object.freeze({name:String(state.details?.full_name??'').trim(),phone:String(state.details?.phone??'').trim(),email:String(state.details?.email??'').trim()})
 });
}
/** "Dr. Parul Gupta · Thursday 19 November · 11:20 am": the visit in one line, for the moment it is being saved. */
export function visitLine(summary){
 return summary.doctor&&summary.day&&summary.time?[summary.doctor.name,summary.day,summary.time].join(' · '):'';
}
/** The two short lines of the phone bar: who, then the day and time (or what is still missing). */
export function barLines(summary,missing=''){
 if(!summary.doctor)return Object.freeze({top:words.missing.doctor,bottom:''});
 // the day is named as soon as it is chosen, also before a starting time is
 const waitingFor=missing==='checking'?words.missing.checking:summary.dayShort?words.missing.timeShort:words.missing.time;
 const bottom=[summary.dayShort,summary.time||waitingFor].filter(Boolean).join(' · ');
 return Object.freeze({top:summary.doctor.short,bottom});
}
/**
 * What went wrong with the engine's reading on step 1, if anything: 'options' (the doctors and
 * their hours could not be read: nothing can be chosen), 'times' (the chosen day's times could
 * not be read), or ''. Each has one notice of the page's own, with the clinic's number.
 */
export function readFault({step,usable,chosen=false,held=null,state}){
 if(step!==1)return '';
 if(!usable)return state.loadingPolicy?'':'options';
 return chosen&&!held&&state.slotsStatus==='error'?'times':'';
}
/**
 * The doctor an address asks for: `?doctor=` wins when it names one of the clinic's doctors;
 * otherwise the doctor the site worked out (from `?topic=`).
 */
export function askedDoctor(search,fallback=''){
 const named=new URLSearchParams(search||'').get('doctor');
 return doctorOrder.includes(named)?named:fallback;
}
/** "₹800 when you arrive.": the payment line's second line, for the doctor's way of being paid. */
export function paymentNote(method,{fee=''}={}){
 return method==='online'?words.payment.onlineNote:words.payment.directNote(fee||'The fee');
}

// ---------- the appointment card ----------

/** The clinic's contact rows the island prints: one doctor if known, otherwise both. */
export function contactRows(service=''){
 const id=doctorFor(service);
 return (id?[id]:doctorOrder).map(key=>Object.freeze({id:key,name:doctors[key].name,digits:localPhone(key),href:`tel:${doctors[key].tel}`,
  spoken:`Call ${doctors[key].name} at ${doctors[key].phone}`}));
}
/** Which doctor a receipt is for: by the engine's resource id, else by the printed name. */
export function receiptDoctor(receipt){
 return doctorFor(receipt.resource_id)||doctorOrder.find(id=>doctors[id].name===(receipt.resource_name||receipt.service_name))||'';
}
/** Everything the appointment card prints, from the engine's receipt. */
export function appointmentCard(receipt){
 const id=receiptDoctor(receipt),state=receipt.appointment_state;
 const known=Object.hasOwn(words.receipt.titles,state);
 const live=state==='confirmed'||state==='held'||state==='payment_review';
 return Object.freeze({
  state,
  tag:known?words.receipt.tags[state]:'',
  title:known?words.receipt.titles[state]:'',
  doctor:Object.freeze({id,name:receipt.resource_name||receipt.service_name,role:id?doctors[id].role:'',portrait:id?closePortraits[id]:''}),
  day:dayLong(localDate(receipt.starts_at,receipt.timezone)),
  time:timeLabel(receipt.starts_at,receipt.timezone),
  instant:receipt.starts_at,
  place:receipt.location?Object.freeze({name:receipt.location.name,address:receipt.location.address,maps:receipt.location.maps_url}):null,
  // paid at the clinic: "direct" under booking 2.0; "at_clinic" on a booking made before the clinic moved to it
  pay:!live?'':['direct','at_clinic'].includes(receipt.payment_method)?`${money(receipt.amount_due_paise)} · ${words.receipt.atClinic}`:`${money(receipt.amount_paise)} · ${words.receipt.online}`,
  bring:state==='confirmed'?words.receipt.bring:''
 });
}
/**
 * The kind of list of facts the package drew, by the name of its first row: "3" for a booking made
 * under booking 2.0 (its list starts with the booking number), "2" for one made before the clinic
 * moved to it. The stylesheet hides the two rows that say nothing new by their place in each kind.
 */
export function factsKind(label){return String(label??'').trim()==='Booking number'?'3':'2';}
/** The paper-cut desk calendar: the one object of the booking screens. Decorative. */
export const calendarObject=clinicObjects['desk-calendar'];
