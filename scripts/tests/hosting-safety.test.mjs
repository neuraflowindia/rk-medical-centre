// Hosting safety: no page or answer can be shown inside another website, and robots.txt names no retired or
// internal address (the AR-3 break-in attempt, findings L-2 and L-3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRouting} from '../../appointment-system/hosting/routing.mjs';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('every page and answer refuses to be shown inside another website',()=>{
 const rules=(JSON.parse(read('vercel.json')).headers||[]).filter(rule=>rule.source==='/(.*)');
 assert.equal(rules.length,1);
 const headers=Object.fromEntries(rules[0].headers.map(({key,value})=>[key.toLowerCase(),value]));
 assert.equal(headers['x-frame-options'],'DENY');
 assert.equal(headers['content-security-policy'],"frame-ancestors 'none'");
});

test('robots.txt names no retired or internal address and still keeps /api/ out',()=>{
 const text=read('public/robots.txt');
 const retired=[...JSON.parse(read('appointment-system/contracts/surfaces.json')).retired_prefixes,'/__booking_display'];
 const values=text.split('\n').filter(line=>/^(dis)?allow:/i.test(line)).map(line=>line.split(':').slice(1).join(':').trim().replace(/\/+$/,''));
 assert.deepEqual(values.filter(value=>retired.some(prefix=>value===prefix || value.startsWith(prefix+'/'))),[]);
 assert.match(text,/^Disallow: \/api\/$/m);
 assert.match(text,/^Sitemap: https:\/\/www\.rkmedicalcentre\.com\/sitemap\.xml$/m);
});

// The website has no sign-in, admin or dashboard page. Every address that is or was one is answered as an address the
// website never had: 404. What decides it: the address guard first, then the files, then vercel.json's own rules.
const SIGN_IN=['/admin','/admin/','/admin/x','/admin/x/y','/ADMIN','/admin.html','/studio','/studio/','/studio/calendar','/enquiries-studio',
 '/enquiries-studio/','/company','/company/','/company/booking-control','/company/booking-support','/dashboard','/login','/staff'];
// A vercel.json source as Vercel reads it: "/:name*" is nothing or anything beneath, ":name" one part of an address.
const matches=(source,path)=>new RegExp('^(?:'+source.replace(/\/:\w+\*/g,'(?:/.*)?').replace(/:\w+/g,'[^/]+')+')$','i').test(path);
const hosting=JSON.parse(read('vercel.json')),rules=[...(hosting.rewrites||[]),...(hosting.redirects||[])];

test('no sign-in, admin or dashboard address exists',async()=>{
 assert.equal(hosting.routes,undefined,'only rewrites and redirects are read here');
 const project=JSON.parse(read('appointment-settings/project.json'));
 const manifest={version:1,installation_id:project.installation_id,public_paths:['/'],booking_paths:['/booking'],backend_paths:['/company/google-repair'],assets:{}};
 const answer=async path=>{
  const reply=await createRouting({project,manifest,environment:{},next:()=>null,rewrite:()=>'a page'})(new Request(project.origin+path));
  if(reply!==null)return reply.status??reply;
  if(['','.html','index.html','/index.html'].some(ending=>existsSync(new URL('../../public'+path+ending,import.meta.url))))return 'a file';
  return rules.find(rule=>matches(rule.source,path))?.destination??404;
 };
 for(const path of SIGN_IN){
  assert.deepEqual(rules.filter(rule=>matches(rule.source,path)),[],path+' is named by a hosting rule');
  assert.equal(await answer(path),404,path);
 }
 assert.equal(await answer('/'),'a page');
 // Not a sign-in: where an account owner gives or renews a Google permission, from a private one-time link.
 assert.equal(await answer('/company/google-repair'),'/api/index.py');
 assert.equal(await answer('/api/health'),'/api/index.py');
 // The reading of a rule itself: these would bring the old addresses back.
 for(const source of ['/admin','/admin/:path*','/:path*','/(.*)'])assert.ok(matches(source,'/admin'),source);
});
