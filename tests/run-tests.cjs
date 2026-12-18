// Node.js offline tests with small in-memory Google service substitutes.
// Run: node tests/run-tests.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const date = s => new Date(s + 'T00:00:00Z');
const localDate = (s) => new Date(s + 'T00:00:00+05:00');
const sent = [], logs = [];
let uuid = 0, locked = false;
const data = {};
function makeSheet(name, contents) {
  const s={name,contents,formulas:new Map(),getName:()=>name,getLastRow:()=>contents.length,
    getRange(row,col,n=1,m=1) {
      const get=()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>contents[row+i-1]?.[col+j-1]??''));
      const put=v=>{for(let i=0;i<n;i++) {contents[row+i-1]??=[];for(let j=0;j<m;j++) contents[row+i-1][col+j-1]=v[i][j];}};
      return {getValues:get,getValue:()=>get()[0][0],getDisplayValues:()=>get().map(r=>r.map(String)),setValues:put,setValue:v=>put([[v]]),setFormulas:v=>s.formulas.set(row,v[0]),setNumberFormat:()=>{},getRow:()=>row,getSheet:()=>s};
    }}; data[name]=s;return s;
}
const responses=makeSheet('Form Responses 4',[Array(18).fill('')]);
const employees=makeSheet('Employees', [['Email','Name','Join','Quota','Supervisor','HR','Manager'],['alex@example.invalid','Alex Demo',localDate('2024-01-10'),10,'lead@example.invalid','hr@example.invalid','manager@example.invalid'],['sam@example.invalid','Sam Demo',localDate('2023-07-01'),2,'lead@example.invalid','hr@example.invalid','']]);
makeSheet('Holidays',[['Date','Description'],[localDate('2026-01-12'),'Demo closure']]);
const settings=makeSheet('Settings',[['Setting','Value'],['MAIL_MODE','TEST'],['TEST_EMAIL','tester@example.com'],['WEB_APP_URL','https://script.google.com/macros/s/DEMO_ONLY/exec']]);
const book={getSpreadsheetTimeZone:()=> 'Asia/Karachi', getSheetByName:n=>data[n]};
function formatDate(d,tz,fmt){const obj=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(p=>[p.type,p.value]));if(fmt==='yyyy-MM-dd')return `${obj.year}-${obj.month}-${obj.day}`;return `${obj.day} ${new Intl.DateTimeFormat('en-GB',{timeZone:tz,month:'short'}).format(d)} ${obj.year}`;}
const c=vm.createContext({Date,Set,console:{log:s=>logs.push(s),warn:s=>logs.push(s),error:s=>logs.push(s)},Utilities:{formatDate,getUuid:()=>`00000000-0000-4000-8000-${String(++uuid).padStart(12,'0')}`},PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'mock-book'})},SpreadsheetApp:{openById:()=>book,flush:()=>{}},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{locked=false;}})},HtmlService:{createHtmlOutput:html=>html},MailApp:{sendEmail:m=>sent.push(m)}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/Code.gs'),'utf8'),c);
const results=[];function test(name,fn){try{fn();results.push(['PASS',name]);}catch(e){results.push(['FAIL',name]);console.error(e.stack);process.exitCode=1;}}
const H=new Set(['2026-01-12']); const days=(a,b,cat='Full Day')=>c.calculateLeaveDays(date(a),date(b),cat,H);
function add(email='alex@example.invalid',from='2026-01-13',to=from,category='Full Day',submitted='2026-01-08',reason='Demo',type='Annual'){
 const row=responses.contents.length+1;responses.contents.push([localDate(submitted),type,localDate(from),localDate(to),reason,email,category]);return row;
}
const submit=row=>c.onFormSubmit({range:responses.getRange(row,1)});
const req=row=>c.getRequest(row);
const click=(row,decision)=>c.doPost({parameter:{token:req(row).token,decision}});
const daykey=d=>d.toISOString().slice(0,10);
test('Full day on a working date',()=>assert.equal(days('2026-01-13','2026-01-13'),1));
test('Weekend excluded',()=>assert.equal(days('2026-01-09','2026-01-11'),1));
test('Configured holiday excluded',()=>assert.equal(days('2026-01-09','2026-01-13'),2));
test('Weekend plus holiday contains zero working days',()=>assert.equal(days('2026-01-10','2026-01-12'),0));
test('Both half-day categories deduct 0.5 on working days',()=>{for(const cat of ['Half Day: First Half','Half Day: Second Half'])assert.equal(days('2026-01-13','2026-01-13',cat),0.5);});
test('Half day on holiday deducts zero',()=>assert.equal(days('2026-01-12','2026-01-12','Half Day: First Half'),0));
test('Reject multi-day half day',()=>assert.throws(()=>days('2026-01-13','2026-01-14','Half Day: Second Half'),/single day/));
test('Reject reversed date range',()=>assert.throws(()=>days('2026-01-14','2026-01-13'),/precede/));
test('Reject unknown category',()=>assert.throws(()=>days('2026-01-13','2026-01-13','Unknown'),/Unknown/));
test('Entitlement resets at employment anniversary',()=>{assert.equal(daykey(c.entitlementPeriod(date('2024-01-10'),date('2026-01-09')).start),'2025-01-10');assert.equal(daykey(c.entitlementPeriod(date('2024-01-10'),date('2026-01-10')).start),'2026-01-10');});
test('Leap-day anniversary follows DATE overflow convention',()=>{assert.equal(daykey(c.entitlementPeriod(date('2024-02-29'),date('2026-02-28')).start),'2025-03-01');assert.equal(daykey(c.entitlementPeriod(date('2024-02-29'),date('2026-03-01')).start),'2026-03-01');});
test('Pakistan midnight boundary',()=>{assert.equal(daykey(c.today(new Date('2026-01-12T18:59:59Z'))),'2026-01-12');assert.equal(daykey(c.today(new Date('2026-01-12T19:00:00Z'))),'2026-01-13');});
test('Spreadsheet-local date remains calendar date',()=>assert.equal(daykey(c.parseDateFromSheet(localDate('2026-01-13'))),'2026-01-13'));
test('Half-day clock labels remain PKT working hours',()=>{assert.match(c.formatLeaveDate(date('2026-01-13'),date('2026-01-13'),'Half Day: First Half').from,/9:00 AM$/);assert.match(c.formatLeaveDate(date('2026-01-13'),date('2026-01-13'),'Half Day: Second Half').to,/5:00 PM$/);});
test('Submission writes H:M formulas and queues supervisor and HR mail',()=>{const r=add();const n=sent.length;submit(r);assert.equal(req(r).final,'Pending');assert.equal(responses.formulas.get(r).length,6);assert.equal(sent.length-n,2);assert.equal(sent[n].to,'tester@example.com');assert.match(sent[n].htmlBody,/Approve/);assert.match(sent[n+1].subject,/logged/);});
test('Duplicate trigger does not send duplicate messages',()=>{const n=sent.length;submit(2);assert.equal(sent.length,n);});
test('GET confirmation is read-only; POST approves once',()=>{const n=sent.length, token=req(2).token;assert.match(c.doGet({parameter:{token,decision:'approve'}}),/method="post"/);assert.equal(req(2).final,'Pending');assert.equal(sent.length,n);assert.match(click(2,'approve'),/Approval recorded/);assert.equal(req(2).final,'Approved');assert.equal(sent.length,n+1);assert.match(click(2,'approve'),/already been finalized/);assert.equal(sent.length,n+1);});
test('Invalid token and invalid decision do not mutate records',()=>{assert.match(c.doPost({parameter:{token:'invalid',decision:'approve'}}),/Invalid/);assert.match(c.doPost({parameter:{token:req(2).token,decision:'other'}}),/Invalid/);});
test('Supervisor rejection leaves entitlement unconsumed',()=>{const r=add();submit(r);assert.match(click(r,'reject'),/Rejection recorded/);assert.equal(req(r).final,'Rejected');assert.equal(c.assess(req(r)).remaining,9);});
test('Automatic quota rejection',()=>{const r=add('sam@example.invalid','2026-01-13','2026-01-15');submit(r);assert.equal(req(r).final,'Rejected');assert.match(sent.at(-1).htmlBody,/exceeds available quota/);});
test('Automatic non-working and anniversary rejection',()=>{for(const [from,to] of [['2026-01-10','2026-01-12'],['2026-01-09','2026-01-13']]){const r=add('alex@example.invalid',from,to);submit(r);assert.equal(req(r).final,'Rejected');}});
test('Unknown employee is rejected',()=>{const r=add('unknown@example.invalid');submit(r);assert.equal(req(r).final,'Rejected');assert.match(sent.at(-1).htmlBody,/not registered/);});
test('Approval rechecks quota against other approved requests',()=>{const r1=add('sam@example.invalid','2026-01-13','2026-01-14'),r2=add('sam@example.invalid','2026-01-15');submit(r1);submit(r2);click(r1,'approve');assert.match(click(r2,'approve'),/Approval not possible/);assert.equal(req(r2).final,'Rejected');});
test('Reminder only two calendar days before, with 3+ days original notice',()=>{const r=add('alex@example.invalid','2026-01-22','2026-01-22','Full Day','2026-01-14');submit(r);const q=req(r),from=date('2026-01-22');assert.equal(c.reminderDue(q,from,localDate('2026-01-19')),false);assert.equal(c.reminderDue(q,from,localDate('2026-01-20')),true);assert.equal(c.reminderDue(q,from,localDate('2026-01-21')),false);assert.equal(c.reminderDue({...q,reminder:true},from,localDate('2026-01-20')),false);assert.equal(c.reminderDue({...q,stamp:localDate('2026-01-20')},from,localDate('2026-01-20')),false);});
test('HTML user input is escaped',()=>assert.equal(c.esc('<b>x & y</b>'),'&lt;b&gt;x &amp; y&lt;/b&gt;'));
test('OFF mode suppresses mail; LIVE rejects fictional addresses',()=>{const n=sent.length;settings.contents[1][1]='OFF';c.send('alex@example.invalid','Demo','<p>Demo</p>');assert.equal(sent.length,n);settings.contents[1][1]='LIVE';assert.throws(()=>c.send('alex@example.invalid','Demo','<p>Demo</p>'),/fictional/);settings.contents[1][1]='TEST';});
results.forEach(([status,name])=>console.log(status+' '+name));console.log(`${results.filter(r=>r[0]==='PASS').length}/${results.length} passed`);
