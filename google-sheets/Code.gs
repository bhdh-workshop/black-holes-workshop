/** Conference registration web app. Paste into the private Sheet's Apps Script project.
 *  Moderated workflow (Status column):
 *    Pending  -> applicant has not yet clicked the email confirmation link
 *    Applied  -> email confirmed, waiting for the organisers' review
 *    Accepted -> set by the organisers: counted in Attendance and (if opted in) listed publicly
 *    Declined / Withdrawn -> set by the organisers
 *  Organisers notify accepted/declined applicants by email themselves. */
const DAYS = [8,9,10,11,12,15,16,17,18,19].map(d=>'2027-03-'+String(d).padStart(2,'0'));
const HEADERS = ['Submitted (UTC)','Status','First name','Last name','Affiliation','Email',...DAYS,'Dinner week I','Dinner week II','Dietary requirements','Public listing','Confirmation hash','Confirmation expires (ms)','Email confirmed (UTC)','Public display name'];
const COL = {status:1,first:2,last:3,affiliation:4,email:5,day:6,dinner1:16,dinner2:17,dietary:18,public:19,hash:20,expires:21,confirmed:22,display:23};
const TAB = 'Registrations';
const TTL = 48*60*60*1000;
const STATUSES = ['Pending','Applied','Accepted','Declined','Withdrawn'];
const DAILY_LIMIT = 50; // Basic quota guard; not a full bot defence.
const props = ()=>PropertiesService.getScriptProperties();

/** Run once manually from the spreadsheet's script editor. Safe to rerun. */
function setupWorkshop() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Run setupWorkshop in a spreadsheet-bound script.');
  const p=props();
  if (p.getProperty('SHEET_ID') && p.getProperty('SHEET_ID')!==ss.getId()) throw new Error('Already configured for another sheet.');
  p.setProperty('SHEET_ID',ss.getId());
  // Formulas below use English syntax (commas): make sure the sheet locale matches, e.g. for Italian accounts.
  if (!/^en/.test(ss.getSpreadsheetLocale())) ss.setSpreadsheetLocale('en_GB');
  if (p.getProperty('REGISTRATION_OPEN')===null) p.setProperty('REGISTRATION_OPEN','false');
  let sheet=ss.getSheetByName(TAB);
  if (!sheet) sheet=ss.insertSheet(TAB);
  if (sheet.getLastRow()===0) {
    sheet.getRange(1,1,1,HEADERS.length).setNumberFormat('@').setValues([HEADERS]);
    sheet.setFrozenRows(1); sheet.setFrozenColumns(6);
    sheet.getRange(1,1,1,HEADERS.length).setBackground('#27232d').setFontColor('#ffe0ac').setFontWeight('bold');
    // Formats start from row 2 so that the header row always stays plain text.
    sheet.getRange('C2:F').setNumberFormat('@'); sheet.getRange('S2:S').setNumberFormat('@'); sheet.getRange('X2:X').setNumberFormat('@');
    sheet.getRange('G2:P').setNumberFormat('0');
    sheet.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES,true).setAllowInvalid(false).build());
    sheet.autoResizeColumns(1,HEADERS.length); sheet.hideColumns(21,2);
  } else checkHeaders_(sheet);
  let summary=ss.getSheetByName('Attendance');
  if (!summary) {
    summary=ss.insertSheet('Attendance');
    summary.getRange(1,1,1,11).setNumberFormat('@').setValues([['Accepted attendance',...DAYS]]);
    summary.getRange(2,1).setValue('Daily total');
    summary.getRange(2,2,1,10).setFormulas([DAYS.map((_,i)=>`=COUNTIFS(Registrations!B2:B,"Accepted",Registrations!${String.fromCharCode(71+i)}2:${String.fromCharCode(71+i)},1)`)]);
    summary.getRange(4,1,5,2).setValues([['Accepted','=COUNTIF(Registrations!B2:B,"Accepted")'],['Awaiting review (Applied)','=COUNTIF(Registrations!B2:B,"Applied")'],['Email not yet confirmed (Pending)','=COUNTIF(Registrations!B2:B,"Pending")'],['Dinner week I (accepted)','=COUNTIFS(Registrations!B2:B,"Accepted",Registrations!Q2:Q,1)'],['Dinner week II (accepted)','=COUNTIFS(Registrations!B2:B,"Accepted",Registrations!R2:R,1)']]);
    summary.getRange(1,1,1,11).setBackground('#27232d').setFontColor('#ffe0ac').setFontWeight('bold');
    summary.setFrozenRows(1); summary.autoResizeColumns(1,11);
  }
  SpreadsheetApp.flush();
}
function checkHeaders_(sheet) {
  // Compare raw values (not display values), so locale or cell formats cannot break the check.
  const tz=sheet.getParent().getSpreadsheetTimeZone();
  const norm=v=>v instanceof Date?Utilities.formatDate(v,tz,'yyyy-MM-dd'):String(v).trim();
  const row=sheet.getRange(1,1,1,HEADERS.length).getValues()[0].map(norm);
  const bad=HEADERS.filter((h,i)=>row[i]!==h);
  if (bad.length) throw new Error('Unexpected registration sheet headers: '+bad.join(', '));
}
function sheet_() {
  const id=props().getProperty('SHEET_ID');
  if (!id) throw new Error('Setup required.');
  const sheet=SpreadsheetApp.openById(id).getSheetByName(TAB);
  if (!sheet) throw new Error('Registration sheet missing.');
  checkHeaders_(sheet); return sheet;
}
function rows_(sheet,display) {
  if (sheet.getLastRow()<2) return [];
  const range=sheet.getRange(2,1,sheet.getLastRow()-1,HEADERS.length);
  return display?range.getDisplayValues():range.getValues();
}
function json_(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); }
function fail_(message) { return {ok:false,message}; }
function site_() {
  const site=props().getProperty('SITE_URL')||'';
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[a-zA-Z0-9._~/-]*)?\/$/.test(site)) throw new Error('Set SITE_URL to the HTTPS website root with trailing slash.');
  return site;
}
function open_() { return props().getProperty('REGISTRATION_OPEN')==='true'; }
function doGet(e) {
  try {
    const action=e && e.parameter && e.parameter.action;
    if (action==='status') return json_({ok:true,open:open_()});
    if (action==='participants') {
      const participants=rows_(sheet_(),true).filter(r=>r[COL.status]==='Accepted' && r[COL.public]==='Yes').map(r=>({firstName:r[COL.first],lastName:r[COL.last],affiliation:r[COL.affiliation],displayName:r[COL.display]}));
      return json_({ok:true,participants});
    }
    return json_(fail_('Unknown action.'));
  } catch (_) { return json_(fail_('Service temporarily unavailable.')); }
}
function doPost(e) {
  let lock;
  try {
    const body=e && e.postData && e.postData.contents;
    if (!body || body.length>12000) return json_(fail_('Invalid request.'));
    const data=JSON.parse(body);
    if (!data || !['register','confirm'].includes(data.action)) return json_(fail_('Unknown action.'));
    if (data.action==='register' && !open_()) return json_(fail_('Registration is currently closed.'));
    lock=LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_(fail_('Service busy. Please try again shortly.'));
    const result=data.action==='register'?register_(data.record):confirm_(data.token);
    SpreadsheetApp.flush(); return json_(result);
  } catch (_) { return json_(fail_('Service temporarily unavailable. Please contact the organisers if the problem persists.')); }
  finally { if(lock && lock.hasLock()) lock.releaseLock(); }
}
function text_(value,max,required) {
  if(typeof value!=='string') throw new Error('Invalid field');
  const s=value.trim();
  if(s.length>max || (required&&!s) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s)) throw new Error('Invalid field');
  return s;
}
function validate_(r) {
  if(!r || typeof r!=='object' || r.website!=='' || typeof r.publicListing!=='boolean') throw new Error('Invalid record');
  const firstName=text_(r.firstName,100,true),lastName=text_(r.lastName,100,true),affiliation=text_(r.affiliation,180,true),email=text_(r.email,254,true).toLowerCase(),dietary=text_(r.dietary,500,false),displayName=text_(typeof r.displayName==='string'?r.displayName:'',120,false);
  // One mailbox only: no recipient separators, newlines or display-name syntax.
  if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) throw new Error('Invalid email');
  if(!Array.isArray(r.days)||!r.days.length||r.days.length>10||r.days.some(d=>!DAYS.includes(d))||!Array.isArray(r.dinners)||r.dinners.length>2||r.dinners.some(d=>!['week1','week2'].includes(d))) throw new Error('Invalid dates');
  return {firstName,lastName,affiliation,email,dietary,displayName,days:r.days,dinners:r.dinners,publicListing:r.publicListing};
}
// Prefix formula-like fields to keep user input as literal spreadsheet text.
function literal_(s) { return /^[\s]*[=+\-@'\t\r]/.test(s)?"'"+s:s; }
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>('0'+(b&255).toString(16)).slice(-2)).join(''); }
function register_(input) {
  let r; try { r=validate_(input); } catch(_) { return fail_('Please check all required fields, email address and attendance dates.'); }
  const site=site_(), sheet=sheet_(), records=rows_(sheet,false), now=Date.now();
  // Use display email for duplicate matching, including text-escaped addresses.
  const display=rows_(sheet,true);
  const existing=display.findIndex(row=>row[COL.email].toLowerCase()===r.email);
  if(existing>=0 && (records[existing][COL.status]!=='Pending' || Number(records[existing][COL.expires])>now)) {
    // Do not reveal whether an email address is registered.
    return {ok:true,message:'If your application could be submitted, a confirmation link has been sent to your email. If you already applied, use your original email or contact the organisers.'};
  }
  const p=props(), day=new Date(now).toISOString().slice(0,10), quotaKey='MAIL_COUNT_'+day;
  const used=Number(p.getProperty(quotaKey)||0);
  if(used>=DAILY_LIMIT || MailApp.getRemainingDailyQuota()<1) return fail_('The daily registration limit has been reached. Please try tomorrow or contact the organisers.');
  const token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
  const row=[new Date(now).toISOString(),'Pending',literal_(r.firstName),literal_(r.lastName),literal_(r.affiliation),literal_(r.email),...DAYS.map(d=>r.days.includes(d)?1:0),r.dinners.includes('week1')?1:0,r.dinners.includes('week2')?1:0,literal_(r.dietary),r.publicListing?'Yes':'No',hash_(token),now+TTL,'',literal_(r.displayName)];
  const index=existing>=0?existing+2:sheet.getLastRow()+1;
  sheet.getRange(index,1,1,HEADERS.length).setValues([row]); SpreadsheetApp.flush();
  p.setProperty(quotaKey,String(used+1));
  try {
    MailApp.sendEmail({to:r.email,subject:'Confirm your application · Black Holes, Detectors and Holography',body:'Thank you for applying to the workshop at IGAP, Trieste (8–19 March 2027). Please confirm your email address by opening the following link and clicking Confirm email address. The link expires in 48 hours.\n\n'+site+'registration.html#confirm='+token+'\n\nPlaces are limited: after your confirmation, the organisers will review your application and let you know by email.\n\nIf you did not apply, you can ignore this email.\nFor changes or questions, contact the organisers using the addresses on the workshop Overview page.'});
  } catch (_) { sheet.getRange(index,COL.expires+1).setValue(0); return fail_('The confirmation email could not be sent. Please contact the organisers or try again later.'); }
  return {ok:true,message:'If your application could be submitted, a confirmation link has been sent to your email. Please check your inbox and spam folder. If you already applied, use your original email or contact the organisers.'};
}
function confirm_(token) {
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/i.test(token)) return fail_('Invalid confirmation link.');
  const sheet=sheet_(), rows=rows_(sheet,false), digest=hash_(token);
  const i=rows.findIndex(r=>r[COL.hash]===digest);
  if(i<0 || Number(rows[i][COL.expires])<Date.now()) return fail_('This confirmation link is invalid or expired. Please contact the organisers or register again.');
  if(rows[i][COL.status]==='Applied' || rows[i][COL.status]==='Accepted') return {ok:true};
  if(rows[i][COL.status]!=='Pending') return fail_('This registration is no longer available.');
  sheet.getRange(i+2,COL.status+1).setValue('Applied');
  sheet.getRange(i+2,COL.confirmed+1).setValue(new Date().toISOString());
  notify_(rows[i]);
  return {ok:true};
}
/** Emails the organisers (script property NOTIFY_EMAILS, comma-separated) about a new application to review.
 *  Never blocks the applicant's confirmation if it fails. */
function notify_(r) {
  try {
    const to=(props().getProperty('NOTIFY_EMAILS')||'').trim();
    if(!to) return;
    const name=r[COL.first]+' '+r[COL.last];
    const days=DAYS.filter((d,k)=>Number(r[COL.day+k])===1).map(d=>Number(d.slice(8))+' March').join(', ');
    const dinners=[Number(r[COL.dinner1])===1?'week I':'',Number(r[COL.dinner2])===1?'week II':''].filter(Boolean).join(', ')||'none';
    const url=SpreadsheetApp.openById(props().getProperty('SHEET_ID')).getUrl();
    MailApp.sendEmail({to,subject:'New application to review: '+name+' · BHDH 2027',body:
      'A new application has been confirmed and is waiting for review (status: Applied).\n\n'+
      'Name: '+name+'\nAffiliation: '+r[COL.affiliation]+'\nEmail: '+r[COL.email]+'\nDays: '+days+'\nSocial dinners: '+dinners+'\n\n'+
      'To accept or decline it, open the spreadsheet and change the Status column:\n'+url});
  } catch (_) {}
}
