import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dist = resolve(process.argv[2] || 'dist');
const index = readFileSync(resolve(dist,'index.html'),'utf8');
const pages = {
  "/": {
    "title": "Thaniye | Mental Wellbeing, Financial Guidance & Lifestyle Support",
    "description": "Explore Thaniye’s online mental wellbeing, financial guidance and healthy living support. Find consultants and request support at your own pace."
  },
  "/services": {
    "title": "Our Services | Thaniye",
    "description": "Explore mental wellbeing, financial guidance and healthy living services. See available support areas and find the right consultant."
  },
  "/consultants": {
    "title": "Meet Our Consultants | Thaniye",
    "description": "Explore published consultant profiles, qualifications and areas of support, and request a session through Thaniye."
  }
};
const escape = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const path of ['/services','/consultants']) {
  const {title,description} = pages[path];
  const url = 'https://www.thaniye.com'+path;
  const html = index
    .replace(/<title>.*?<\/title>/s, '<title>'+escape(title)+'</title>')
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, '$1'+escape(description)+'$2')
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, '$1'+escape(title)+'$2')
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, '$1'+escape(description)+'$2')
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, '$1'+url+'$2')
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, '$1'+url+'$2');
  if(!html.includes('href="'+url+'"') || !html.includes('<title>'+escape(title)+'</title>')) throw new Error('Metadata template does not match built index.');
  writeFileSync(resolve(dist,path.slice(1)+'.html'),html);
}
writeFileSync(resolve(dist,'404.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Thaniye</title></head><body><main><h1>Page not found</h1><p><a href="/">Return to Thaniye</a></p></main></body></html>');
console.log('Prepared canonical service and consultant pages and 404.');
