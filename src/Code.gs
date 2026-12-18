/** Employee Leave Management Automation
 * Original author: Syed Asad Ali Shah. Portfolio adaptation, December 2026.
 * Independent demo; not the employer's live deployment. See README and docs.
 */
const TZ = 'Asia/Karachi';
const DAY = 86400000;
const RESPONSE_SHEET = 'Form Responses 4';
const HEADERS = ['Timestamp','Leave Type','From Date','To Date','Reasoning/Comments','Email Address','Leave Category','Name','Leave Days Requested','Current Leave Year Start','Leave Taken This Year','Remaining leave','Status','Manager Approval','HR Approval','Final Status','Reminder','Approval Token'];
const CATEGORIES = ['Full Day','Half Day: First Half','Half Day: Second Half'];
const TYPES = ['Casual','Sick','Annual','Other'];
const VALID = '✅ Within quota', EXCESS = '❌ Exceeds quota';
const UNKNOWN = '❌ Email not registered';
const PROP = {book:'LEAVE_SPREADSHEET_ID',form:'LEAVE_FORM_ID'};
class RequestError extends Error {}

// Explicit spreadsheet ID works in web apps as well as spreadsheet triggers.
function book() {
  const id = PropertiesService.getScriptProperties().getProperty(PROP.book);
  if (!id) throw new Error('Run createLeaveForm from the bound spreadsheet first.');
  return SpreadsheetApp.openById(id);
}
function tab(name) {
  const s = book().getSheetByName(name);
  if (!s) throw new Error('Missing sheet: ' + name);
  return s;
}
function getResponsesSheet() { return tab(RESPONSE_SHEET); }
function getEmployeesSheet() { return tab('Employees'); }
function rows(s, columns) { return s.getLastRow() < 2 ? [] : s.getRange(2,1,s.getLastRow()-1,columns).getValues(); }
function setting(key) {
  const found = rows(tab('Settings'),2).find(r => String(r[0]).trim() === key);
  return found ? String(found[1]).trim() : '';
}
function parseDateFromSheet(value, zone) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) throw new Error('Expected a real spreadsheet date.');
  const key = Utilities.formatDate(value,zone || book().getSpreadsheetTimeZone(),'yyyy-MM-dd');
  return new Date(key + 'T00:00:00Z');
}
function dayKey(d) { return d.toISOString().slice(0,10); }
function today(now) { return new Date(Utilities.formatDate(now || new Date(),TZ,'yyyy-MM-dd') + 'T00:00:00Z'); }
function daysBeforeLeave(d, now) { return (d.getTime()-today(now).getTime())/DAY; }
function getHolidays() {
  const s=tab('Holidays');
  if(s.getLastRow()>1000) throw new Error('Holiday configuration exceeds 999 entries.');
  return new Set(rows(s,1).filter(r=>r[0]!==''&&r[0]!=null).map(r=>dayKey(parseDateFromSheet(r[0]))));
}
function isWorkingDay(d, holidays) { return d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !holidays.has(dayKey(d)); }
function calculateLeaveDays(from,to,category,holidays) {
  if (!CATEGORIES.includes(category)) throw new RequestError('Unknown leave category.');
  if (to < from) throw new RequestError('End date must not precede start date.');
  if (category !== 'Full Day' && +from !== +to) throw new RequestError('Half-day leave must be for a single day.');
  holidays = holidays || getHolidays();
  let count = 0;
  for (let t=+from;t<=+to;t+=DAY) if (isWorkingDay(new Date(t),holidays)) count++;
  return category === 'Full Day' ? count : count*0.5;
}
// DATE overflow matches the original spreadsheet convention: Feb 29 becomes Mar 1 in non-leap years.
function anniversary(join,year) { return new Date(Date.UTC(year,join.getUTCMonth(),join.getUTCDate())); }
function entitlementPeriod(join,anchor) {
  let year=anchor.getUTCFullYear();
  if (anchor < anniversary(join,year)) year--;
  return {start:anniversary(join,year),end:anniversary(join,year+1)}; // exclusive end
}
function formatDate(d) { return Utilities.formatDate(d,'UTC','dd MMM yyyy'); }
function formatLeaveDate(from,to,category) {
  const f=formatDate(from), t=formatDate(to);
  if (category===CATEGORIES[1]) return {from:f+', 9:00 AM',to:f+', 1:00 PM'};
  if (category===CATEGORIES[2]) return {from:f+', 1:00 PM',to:f+', 5:00 PM'};
  return {from:f,to:t};
}
function normEmail(v) { return String(v||'').trim().toLowerCase(); }
function emailOK(v) { return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(normEmail(v)); }
function employee(email) {
  const matches=rows(getEmployeesSheet(),7).filter(r=>normEmail(r[0])===normEmail(email));
  if(matches.length!==1) return null;
  const r=matches[0], quota=Number(r[3]);
  if (!r[1] || !(r[2] instanceof Date) || r[3]==='' || !Number.isFinite(quota) || quota<0 || !emailOK(r[4]) || !emailOK(r[5]) || (r[6] && !emailOK(r[6]))) throw new Error('Employee directory record is incomplete or invalid.');
  return {email:normEmail(r[0]),name:String(r[1]),join:parseDateFromSheet(r[2]),quota,supervisor:normEmail(r[4]),hr:normEmail(r[5]),manager:normEmail(r[6])};
}
function getRequest(row) {
  const r=getResponsesSheet().getRange(row,1,1,18).getValues()[0];
  return {row,stamp:r[0],type:r[1],rawFrom:r[2],rawTo:r[3],reason:r[4],email:normEmail(r[5]),category:r[6],managerStatus:r[13],final:r[15],reminder:r[16],token:String(r[17]||'')};
}
function finalized(req) { return ['Approved','Rejected'].includes(req.final) || ['Approved','Rejected'].includes(req.managerStatus); }
function validateRequest(req, emp, holidays) {
  if (!emp) throw new RequestError('Email not registered or duplicated in employee directory.');
  if (!TYPES.includes(req.type)) throw new RequestError('Unknown leave type.');
  if (!(req.rawFrom instanceof Date) || !(req.rawTo instanceof Date) || !Number.isFinite(+req.rawFrom) || !Number.isFinite(+req.rawTo)) throw new RequestError('Invalid leave dates.');
  const from=parseDateFromSheet(req.rawFrom),to=parseDateFromSheet(req.rawTo);
  if (from<emp.join) throw new RequestError('Leave cannot begin before the employment start date.');
  if(to<from) throw new RequestError('End date must not precede start date.');
  const period=entitlementPeriod(emp.join,from);
  if(to>=period.end) throw new RequestError('Leave crosses an entitlement anniversary; submit separate requests for each period.');
  const days=calculateLeaveDays(from,to,req.category,holidays);
  if(days<=0) throw new RequestError('Requested period contains no working days.');
  return {from,to,days,period};
}
function usedLeave(emp,period,skipRow,holidays) {
  let used=0;
  rows(getResponsesSheet(),18).forEach((r,i)=>{
    if(i+2===skipRow || r[15]!=='Approved' || normEmail(r[5])!==emp.email) return;
    const from=parseDateFromSheet(r[2]);
    if(from>=period.start && from<period.end) used+=calculateLeaveDays(from,parseDateFromSheet(r[3]),r[6],holidays);
  });
  return used;
}
function assess(req) {
  const emp=employee(req.email),holidays=getHolidays(), data=validateRequest(req,emp,holidays);
  const used=usedLeave(emp,data.period,req.row,holidays);
  if(data.days>emp.quota-used) throw new RequestError('Leave exceeds available quota.');
  return {emp,...data,remaining:emp.quota-used};
}
// Same formulas as demo workbook, populated only on actual submissions (no prefilled blank rows).
function formulas(n) {
  const join=`VLOOKUP(F${n},Employees!A:C,3,FALSE)`;
  const anniversary=`DATE(YEAR(C${n}),MONTH(${join}),DAY(${join}))`;
  const end=`DATE(YEAR(J${n})+1,MONTH(${join}),DAY(${join}))`;
  const working=`NETWORKDAYS(C${n},D${n},Holidays!$A$2:$A$1000)`;
  return [
    `=IF(F${n}="","",IFERROR(VLOOKUP(F${n},Employees!A:B,2,FALSE),"${UNKNOWN}"))`,
    `=IF(OR(F${n}="",C${n}="",D${n}=""),"",IF(D${n}<C${n},0,IF(G${n}="Full Day",${working},IF(AND(C${n}=D${n},OR(G${n}="Half Day: First Half",G${n}="Half Day: Second Half")),${working}*0.5,0))))`,
    `=IFERROR(IF(OR(F${n}="",C${n}=""),"",DATE(YEAR(C${n})-IF(C${n}<${anniversary},1,0),MONTH(${join}),DAY(${join}))),"")`,
    `=IF(J${n}="","",SUMIFS(I:I,F:F,F${n},C:C,">="&J${n},C:C,"<"&${end},P:P,"Approved"))`,
    `=IFERROR(IF(J${n}="","",VLOOKUP(F${n},Employees!A:D,4,FALSE)-K${n}),"")`,
    `=IF(F${n}="","",IF(OR(H${n}="${UNKNOWN}",J${n}="",I${n}<=0,IFERROR(C${n}<${join},TRUE),IFERROR(D${n}>=${end},TRUE)),"Invalid request",IF(P${n}="Approved","${VALID}",IF(I${n}>L${n},"${EXCESS}","${VALID}"))))`
  ];
}
function setFormulas(row) {
  const s=getResponsesSheet(); s.getRange(row,8,1,6).setFormulas([formulas(row)]); s.getRange(row,10).setNumberFormat('dd mmm yyyy');
}
function esc(v) { return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function send(to,subject,html,cc) {
  const mode=setting('MAIL_MODE').toUpperCase();
  const plain='Employee Leave Management Automation — open the HTML version for details.';
  if(mode==='OFF') { console.log('Mail suppressed: '+subject.replace(/:.*/,'')); return; }
  if(mode==='TEST') {
    const test=setting('TEST_EMAIL'); if(!emailOK(test)) throw new Error('Set a valid TEST_EMAIL.');
    MailApp.sendEmail({to:test,subject:'[TEST] '+subject,body:plain,htmlBody:'<p><b>TEST MODE — recipients redirected.</b></p>'+html}); return;
  }
  if(mode!=='LIVE') throw new Error('MAIL_MODE must be OFF, TEST or LIVE.');
  const recipients=[to,...(cc||[])].filter(Boolean);
  if(!recipients.length || recipients.some(e=>!emailOK(e)||/\.invalid$/i.test(e))) throw new Error('Invalid or fictional live recipient.');
  const mail={to,subject,body:plain,htmlBody:html}; if(cc&&cc.length) mail.cc=cc.join(','); MailApp.sendEmail(mail);
}
function card(title,body) { return `<div style="font-family:Arial,sans-serif;max-width:600px;border:1px solid #ddd;padding:24px;border-radius:10px"><h2>${esc(title)}</h2>${body}</div>`; }
function detail(label,value) { return `<p><strong>${esc(label)}:</strong> ${esc(value)}</p>`; }
function summary(req,a,balance) {
  const d=formatLeaveDate(a.from,a.to,req.category);
  return detail('Employee',a.emp.name)+detail('Leave type',req.type)+detail('Category',req.category)+detail('From',d.from)+detail('To',d.to)+detail('Days requested',a.days)+detail('Remaining balance',balance)+detail('Entitlement period',formatDate(a.period.start)+' – '+formatDate(new Date(+a.period.end-DAY)))+detail('Reason',req.reason||'Not provided');
}
function deploymentUrl() {
  const url=setting('WEB_APP_URL');
  if(!/^https:\/\/script\.google\.com\/(?:macros\/s\/|a\/macros\/[^/]+\/s\/)[\w-]+\/exec$/.test(url)) throw new Error('Set WEB_APP_URL to the deployed Apps Script /exec URL.');
  return url;
}
function approvalUrl(token,decision) { return deploymentUrl()+'?token='+encodeURIComponent(token)+'&decision='+decision; }
function buttons(token) {
  return ['approve','reject'].map(d=>`<a style="display:inline-block;padding:12px 24px;margin-right:10px;border-radius:6px;color:white;background:${d==='approve'?'#15803d':'#b91c1c'};text-decoration:none" href="${esc(approvalUrl(token,d))}">${d==='approve'?'Approve':'Reject'}</a>`).join('');
}
function sendApprovalEmail(req,a,reminder) {
  send(a.emp.supervisor,(reminder?'Reminder: Pending leave approval: ':'Leave approval required: ')+a.emp.name,card(reminder?'Pending approval reminder':'Leave approval request',summary(req,a,a.remaining)+'<p>'+buttons(req.token)+'</p><p>Open a link to review and confirm the decision.</p>'));
}
function sendHrNotification(req,a) {
  const eligible=(+a.from-+parseDateFromSheet(req.stamp))/DAY>=3;
  send(a.emp.hr,'Leave request logged: '+a.emp.name,card('Leave request logged',summary(req,a,a.remaining)+detail('Supervisor',a.emp.supervisor)+detail('Reminder policy',eligible?'A pending request receives a reminder two days before leave begins.':'Short-notice request; no automatic reminder.')),a.emp.manager?[a.emp.manager]:[]);
}
function sendFinalEmail(req,a) { send(req.email,'Leave approved',card('Leave approved',summary(req,a,a.remaining-a.days)),[a.emp.supervisor,a.emp.hr]); }
function notifyEmployee(req,reason) {
  if(!emailOK(req.email)) return;
  let content=detail('Leave type',req.type)+detail('Category',req.category)+detail('Reason for rejection',reason);
  try {
    const emp=employee(req.email), from=parseDateFromSheet(req.rawFrom),to=parseDateFromSheet(req.rawTo);
    const dates=formatLeaveDate(from,to,req.category);
    content+=detail('From',dates.from)+detail('To',dates.to);
    if(emp&&from>=emp.join) {
      const period=entitlementPeriod(emp.join,from);
      content+=detail('Remaining balance',emp.quota-usedLeave(emp,period,req.row,getHolidays()))+detail('Entitlement period',formatDate(period.start)+' – '+formatDate(new Date(+period.end-DAY)));
    }
  } catch(error) { console.warn('Some receipt fields are unavailable.'); }
  send(req.email,'Leave request rejected',card('Leave rejected',content));
}
function mark(row,status) { const s=getResponsesSheet(); s.getRange(row,14).setValue(status); s.getRange(row,16).setValue(status); }
function withLock(fn) { const lock=LockService.getScriptLock(); lock.waitLock(30000); try{return fn();}finally{lock.releaseLock();} }
function onFormSubmit(e) {
  if(!e||!e.range) throw new Error('Use the installable spreadsheet form-submit trigger.');
  if(e.range.getSheet().getName()!==RESPONSE_SHEET) return;
  return withLock(()=>{
    const row=e.range.getRow(),s=getResponsesSheet(),req=getRequest(row);
    if(finalized(req)||req.token) return; // duplicate trigger invocation
    s.getRange(row,6).setValue(req.email);
    setFormulas(row);
    let a;
    try { a=assess(req); } catch(error) { if(!(error instanceof RequestError)) throw error; mark(row,'Rejected'); SpreadsheetApp.flush(); notifyEmployee(req,error.message); return; }
    deploymentUrl(); // validate configuration before marking a request pending
    req.token=Utilities.getUuid()+Utilities.getUuid();
    s.getRange(row,18).setValue(req.token); mark(row,'Pending'); s.getRange(row,17).setValue(false);
    SpreadsheetApp.flush(); sendApprovalEmail(req,a,false); sendHrNotification(req,a);
  });
}
function findToken(token) {
  if(!/^[0-9a-f-]{72}$/i.test(String(token||''))) return null;
  const matches=rows(getResponsesSheet(),18).map((r,i)=>({r,row:i+2})).filter(x=>String(x.r[17])===token);
  return matches.length===1?getRequest(matches[0].row):null;
}
function page(message) { return HtmlService.createHtmlOutput(card('Employee leave request',`<p>${esc(message)}</p>`)); }
// GET only displays a confirmation; scanners/prefetchers cannot make a decision.
function doGet(e) {
  const p=e&&e.parameter||{}, req=findToken(p.token);
  if(!req||!['approve','reject'].includes(p.decision)) return page('Invalid or unavailable approval link.');
  if(finalized(req)) return page('This request has already been finalized.');
  return HtmlService.createHtmlOutput(card('Confirm '+p.decision,`<p>Confirm this decision for the leave request.</p><form method="post" action="${esc(deploymentUrl())}" target="_top"><input type="hidden" name="token" value="${esc(p.token)}"><input type="hidden" name="decision" value="${esc(p.decision)}"><button type="submit">Confirm ${esc(p.decision)}</button></form>`));
}
function doPost(e) {
  const p=e&&e.parameter||{};
  if(!['approve','reject'].includes(p.decision)) return page('Invalid decision.');
  return withLock(()=>{
    const req=findToken(p.token);
    if(!req) return page('Invalid or unavailable approval link.');
    if(finalized(req)) return page('This request has already been finalized.');
    if(p.decision==='reject') {mark(req.row,'Rejected');SpreadsheetApp.flush();notifyEmployee(req,'Leave request rejected by supervisor.');return page('Rejection recorded.');}
    let a;
    try {a=assess(req);} catch(error) {if(!(error instanceof RequestError)) throw error; mark(req.row,'Rejected');SpreadsheetApp.flush();notifyEmployee(req,error.message);return page('Approval not possible: '+error.message);}
    mark(req.row,'Approved');SpreadsheetApp.flush();sendFinalEmail(req,a);return page('Approval recorded.');
  });
}
function reminderDue(req,from,now) {
  if(finalized(req)||!req.token||req.reminder===true||String(req.reminder).toUpperCase()==='TRUE') return false;
  const submitted=parseDateFromSheet(req.stamp);
  return (+from-+submitted)/DAY>=3 && daysBeforeLeave(from,now)===2;
}
function processSupervisorReminders() {
  return withLock(()=>{
    const s=getResponsesSheet();
    for(let row=2;row<=s.getLastRow();row++) {
      const req=getRequest(row);
      if(finalized(req)||!req.token) continue;
      try {
        const from=parseDateFromSheet(req.rawFrom);
        if(!reminderDue(req,from)) continue;
        const a=assess(req); sendApprovalEmail(req,a,true); s.getRange(row,17).setValue(true);
      } catch(error) {console.error('Reminder skipped for row '+row+': '+error.message);}
    }
  });
}

// SETUP — run only on a new imported demonstration workbook, never on the original deployment.
function createLeaveForm() {
  const ss=SpreadsheetApp.getActiveSpreadsheet(); if(!ss) throw new Error('Open the imported Google Sheet.');
  ['Employees','Holidays','Settings','Examples'].forEach(n=>{if(!ss.getSheetByName(n))throw new Error('Missing '+n);});
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty(PROP.form)) throw new Error('A demo form already exists. Use the existing form.');
  ss.setSpreadsheetTimeZone(TZ); props.setProperty(PROP.book,ss.getId());
  const f=FormApp.create('Employee Leave Request — Demo');
  f.setDescription('Demo only. Do not enter confidential employee data.'); f.setCollectEmail(false);
  f.addMultipleChoiceItem().setTitle(HEADERS[1]).setChoiceValues(TYPES).setRequired(true);
  f.addDateItem().setTitle(HEADERS[2]).setIncludesYear(true).setRequired(true);
  f.addDateItem().setTitle(HEADERS[3]).setIncludesYear(true).setRequired(true);
  f.addParagraphTextItem().setTitle(HEADERS[4]).setRequired(false);
  f.addTextItem().setTitle(HEADERS[5]).setRequired(true).setValidation(FormApp.createTextValidation().requireTextIsEmail().build());
  f.addMultipleChoiceItem().setTitle(HEADERS[6]).setChoiceValues(CATEGORIES).setRequired(true);
  f.setDestination(FormApp.DestinationType.SPREADSHEET,ss.getId()); props.setProperty(PROP.form,f.getId());
  console.log('Form editor: '+f.getEditUrl()); console.log('Respondent form: '+f.getPublishedUrl());
}
function prepareResponseSheet() {
  const ss=SpreadsheetApp.getActiveSpreadsheet(), s=ss.getActiveSheet();
  if(!PropertiesService.getScriptProperties().getProperty(PROP.form)) throw new Error('Run createLeaveForm first.');
  if(['Examples','Employees','Holidays','Settings','Read Me'].includes(s.getName())) throw new Error('Select the new Form Responses tab.');
  const h=s.getRange(1,1,1,7).getDisplayValues()[0];
  if(h.some((v,i)=>v!==HEADERS[i])) throw new Error('Unexpected form columns. Disable automatic email collection and check question order.');
  if(s.getLastRow()>1) throw new Error('Prepare the response sheet before submitting requests.');
  const existing=ss.getSheetByName(RESPONSE_SHEET); if(existing&&existing.getSheetId()!==s.getSheetId()) throw new Error('Response sheet name already exists.');
  s.setName(RESPONSE_SHEET);s.getRange(1,8,1,11).setValues([HEADERS.slice(7)]);s.setFrozenRows(1);s.hideColumns(18);
}
function installTriggers() {
  const ss=book(), s=getResponsesSheet();
  if(s.getRange(1,1,1,18).getDisplayValues()[0].some((v,i)=>v!==HEADERS[i])) throw new Error('Run prepareResponseSheet first.');
  deploymentUrl();
  ScriptApp.getProjectTriggers().filter(t=>['onFormSubmit','processSupervisorReminders'].includes(t.getHandlerFunction())).forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('processSupervisorReminders').timeBased().everyDays(1).atHour(9).inTimezone(TZ).create();
}
