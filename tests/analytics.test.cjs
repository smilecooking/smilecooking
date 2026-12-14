const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../analytics.js','utf8');
function fixture(options={}){
 const handlers={}, scripts=[];
 const href=options.href||'https://smilecooking.jp/lessons/oyako/?email=private@example.com&utm_source=instagram&utm_medium=social';
 const location=new URL(href);
 const document={title:'親子レッスン',referrer:'https://example.com/article?email=private@example.com',head:{appendChild:s=>scripts.push(s)},createElement:()=>({}),addEventListener:(name,fn)=>(handlers[name]??=[]).push(fn)};
 const window={SMILE_SITE_CONFIG:{analyticsEnabled:true,ga4MeasurementId:'G-08PRGT939K',...options.config}};
 window.self=window;window.top=options.frame?{}:window;
 if(options.optOut)window['ga-disable-G-08PRGT939K']=true;
 const context=vm.createContext({window,document,location,URL,URLSearchParams,Date});
 vm.runInContext(source,context);
 const events=()=>Array.from(window.dataLayer||[],x=>Array.from(x));
 const click=(href,position,scope='body')=>{
  const anchor={href,dataset:position?{location:position}:{},closest:selector=>selector===(scope==='finder'?'.finder-result':scope)?{}:null};
  const target={closest:selector=>selector==='a[href]'?anchor:null};
  for(const handler of handlers.click||[])handler({target});
 };
 return {window,context,events,click,scripts};
}
test('one initial page view, no arbitrary query data, campaign preserved',()=>{
 const f=fixture();const list=f.events();assert.equal(f.scripts.length,1);
 assert.equal(list.filter(x=>x[0]==='event'&&x[1]==='page_view').length,1);
 assert.equal(list.find(x=>x[0]==='config')[2].send_page_view,false);
 const page=list.find(x=>x[1]==='page_view')[2];assert(!page.page_location.includes('email'));assert(page.page_location.includes('utm_source=instagram'));assert.equal(page.page_referrer,'https://example.com/article');
 vm.runInContext(source,f.context);assert.equal(f.scripts.length,1);assert.equal(f.events().filter(x=>x[1]==='page_view').length,1);
});
test('private review, local, embedded frame, disabled config and opt out do not collect',()=>{
 for(const options of [{href:'https://smilecooking-hp-review-20261101.m-e-0920-0112.chatgpt.site/'},{href:'http://terminal.local:4173/'},{frame:true},{optOut:true},{config:{analyticsEnabled:false}},{config:{ga4MeasurementId:'invalid'}}]){
  const f=fixture(options);assert.equal(f.scripts.length,0);assert.equal(f.events().length,0);
 }
});
test('delegated LINE clicks include dynamically generated finder links',()=>{
 const f=fixture();f.click('https://lin.ee/vgqcSd6',undefined,'finder');
 const items=f.events().filter(x=>x[1]==='line_cta_click');assert.equal(items.length,1);assert.equal(items[0][2].cta_location,'lesson_finder');assert.equal(items[0][2].lesson,'oyako');assert(!JSON.stringify(items).includes('private@example.com'));
 f.click('https://lin.ee/other','header');assert.equal(f.events().filter(x=>x[1]==='line_cta_click').length,1);
});
test('lesson links, Instagram and club have separate event names; no booking completion',()=>{
 const f=fixture();f.click('https://smilecooking.jp/lessons/shogakusei/','home');f.click('https://www.instagram.com/re_smile2022/','footer');f.click('https://smilecooking.jp/lessons/shogakusei/#club','home');
 const names=f.events().filter(x=>x[0]==='event').map(x=>x[1]);assert(names.includes('lesson_select'));assert(names.includes('instagram_click'));assert(names.includes('club_interest_click'));assert(!names.includes('purchase'));assert(!names.includes('generate_lead'));
});
test("All new review CTA placements work with the existing analytics.js and send one event per mock click",()=>{
 const routes=fs.readFileSync(__dirname+'/../sitemap.xml','utf8').matchAll(/<loc>https:\/\/smilecooking\.jp([^<]+)<\/loc>/g);
 for (const [,path] of routes){
 const html=fs.readFileSync(__dirname+'/..'+path+(path.endsWith('/')?'index.html':''),'utf8');
 if (!html.includes('/renewal/')) continue;
 const f=fixture({href:'https://smilecooking.jp'+path});
 for (const [,href,position] of html.matchAll(/<a[^>]* href="(https:\/\/lin.ee\/vgqcSd6)" data-track="line" data-location="([^"]+)"/g)) {
 const before=f.events().filter(x=>x[1]==='line_cta_click').length;
 f.click(href,position);
 const items=f.events().filter(x=>x[1]==='line_cta_click');
 assert.equal(items.length,before+1);
 assert.equal(items.at(-1)[2].cta_location,position)
 }
 assert(f.events().filter(x=>x[1]==='line_cta_click').length>=5)
 }
});
test('trial, return visits, section choices and the new club route stay distinct',()=>{
 const f=fixture({href:'https://smilecooking.jp/first-time/index.html?name=private'});
 for(const link of ['/trial/#trial-strengths','/first-time/#reserve','/first-time/#other','/lessons/club/'])f.click('https://smilecooking.jp'+link);
 f.click('https://lin.ee/vgqcSd6','member','header');
 f.click('https://lin.ee/vgqcSd6','school_trial');
 const rows=f.events().filter(x=>x[0]==='event');
 assert.deepEqual(rows.map(x=>x[1]),['page_view','trial_guide_click','guide_section_click','club_interest_click','line_cta_click','line_cta_click']);
 assert.equal(rows[2][2].section_id,'reserve');
 assert.equal(rows[4][2].intent,'member');
 assert.equal(rows[4][2].placement,'header');
 assert.equal(rows[5][2].intent,'trial');
 assert.equal(rows[5][2].lesson_type,'shogakusei');
 assert.equal(rows[5][2].page_path,'/first-time/');
 assert(!JSON.stringify(rows).includes('private'));
});
