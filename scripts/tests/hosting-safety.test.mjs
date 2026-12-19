// Hosting safety: no page or answer can be shown inside another website, and robots.txt names no retired or
// internal address (the AR-3 break-in attempt, findings L-2 and L-3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
