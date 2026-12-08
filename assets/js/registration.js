/* Local demonstration only. No network calls, backend, or authentication.
   Replace the demo repository with an authenticated provider before going live. */
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo') === '1';
  const key = 'bh-workshop-2027-demo-v1';
  const dates = [8,9,10,11,12,15,16,17,18,19].map(d => '2027-03-' + String(d).padStart(2,'0'));
  const $ = id => document.getElementById(id);
  const read = () => {
    if (!demo) throw new Error('Preview mode is not enabled.');
    const raw = localStorage.getItem(key);
    const records = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(records)) throw new Error('Invalid preview data.');
    return records;
  };
  const write = records => {
    if (!demo) throw new Error('Preview mode is not enabled.');
    localStorage.setItem(key, JSON.stringify(records));
  };
  const sorted = records => records.slice().sort((a,b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  const name = r => r.firstName + ' ' + r.lastName;
  const id = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const node = (tag, text, className) => {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (className) e.className = className;
    return e;
  };
  const revealError = (el, msg) => { el.textContent = msg; el.hidden = false; };
  const unavailable = 'Local storage is unavailable. Open the site through a local web server in the same browser, with storage enabled.';
  // Navigation stays in the demo when switching between registration and participants.
  if (demo) document.querySelectorAll('.nav-links a[href="registration.html"], .nav-links a[href="participants.html"]').forEach(a => { a.href += '?demo=1'; });

  const form = $('registration-form');
  if (form) {
    // Always intercept submission, including if a fieldset is enabled manually.
    form.addEventListener('submit', e => e.preventDefault());
    if (demo) {
      $('reg-notice').hidden = true; $('demo-notice').hidden = false;
      const fields = $('reg-fields');
      const boxes = [...form.querySelectorAll('input[name="days"]')];
      const field = n => form.elements.namedItem(n);
      const edit = params.get('edit');
      let editing = null;
      function updateCount() {
        const n = boxes.filter(b => b.checked).length;
        if (n) $('date-error').hidden = true;
      }
      try {
        const records = read();
        if (edit) {
          editing = records.find(r => r.id === edit);
          if (!editing) throw new Error('Test record not found.');
          ['firstName','lastName','affiliation','email','dietary','displayName'].forEach(k => { field(k).value = editing[k] || ''; });
          boxes.forEach(b => { b.checked = editing.days.includes(b.value); });
          form.querySelectorAll('[name="dinners"]').forEach(b => { b.checked = editing.dinners.includes(b.value); });
          field('publicListing').checked = editing.publicListing;
          $('reg-submit').textContent = 'Save test changes →';
        }
        fields.disabled = false;
      } catch (err) {
        revealError($('form-error'), edit ? 'Cannot load this test registration. Return to the dashboard preview.' : unavailable);
      }
      boxes.forEach(b => b.addEventListener('change', updateCount));
      form.querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click', () => {
        boxes.forEach((b,i) => { b.checked = btn.dataset.pick === 'all' || (btn.dataset.pick === 'first' && i < 5) || (btn.dataset.pick === 'second' && i >= 5); });
        updateCount();
      }));
      updateCount();
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (fields.disabled) return;
        $('form-error').hidden = true;
        const selected = boxes.filter(b => b.checked).map(b => b.value);
        if (!selected.length) { $('date-error').hidden = false; boxes[0].focus(); return; }
        const record = {id: editing ? editing.id : id(), firstName: field('firstName').value.trim(), lastName: field('lastName').value.trim(), affiliation: field('affiliation').value.trim(), email: field('email').value.trim().toLowerCase(), days: selected, dinners: [...form.querySelectorAll('[name="dinners"]:checked')].map(b => b.value), dietary: field('dietary').value.trim(), publicListing: field('publicListing').checked, displayName: field('displayName').value.trim()};
        if (!record.firstName || !record.lastName || !record.affiliation) { revealError($('form-error'),'Please fill in all required fields.'); return; }
        // Restrict demo emails to reserved example domains, to discourage actual registration data.
        if (!/^[^\s@]+@(?:example\.com|example\.org|example\.net)$/i.test(record.email)) { revealError($('form-error'),'For this preview, please use a fictitious email at example.com, example.org or example.net.'); field('email').focus(); return; }
        try {
          const records = read();
          if (records.some(r => r.id !== record.id && r.email.toLowerCase() === record.email)) { revealError($('form-error'),'A test registration with this email already exists. You can edit it from the dashboard preview.'); return; }
          if (editing && !records.some(r => r.id === editing.id)) { revealError($('form-error'),'This test registration was removed. Please start again.'); return; }
          write([...records.filter(r => r.id !== record.id), record]);
          form.reset(); form.hidden = true; $('reg-success').hidden = false;
          $('reg-success').setAttribute('tabindex','-1'); $('reg-success').focus();
        } catch (err) { revealError($('form-error'), unavailable); }
      });
    }
  }

  if ($('participants-demo') && demo) {
    $('participants-notice').hidden = true; $('participants-demo').hidden = false;
    function participants() {
      try {
        // The production equivalent must return only these public fields from the server.
        const records = sorted(read()).filter(r => r.publicListing).map(r => ({firstName:r.firstName,lastName:r.lastName,affiliation:r.affiliation,displayName:r.displayName||''}));
        $('participant-list').replaceChildren();
        records.forEach(r => { const li = node('li'); li.append(node('strong',r.displayName||name(r)),node('span',r.affiliation)); $('participant-list').append(li); });
        $('participant-count').textContent = records.length + (records.length === 1 ? ' listed participant' : ' listed participants');
        $('participant-empty').hidden = records.length > 0;
        $('participant-error').hidden = true;
      } catch (err) { revealError($('participant-error'),unavailable); }
    }
    participants(); window.addEventListener('storage',participants); window.addEventListener('pageshow',participants);
  }

  if ($('dashboard-demo') && demo) {
    $('dashboard-closed').hidden = true; $('dashboard-demo').hidden = false;
    const message = msg => { $('dashboard-message').textContent = msg; };
    const cell = (row,tag,text,cls) => { const c=node(tag,text,cls); row.append(c); return c; };
    function dashboard() {
      try {
        const records = sorted(read());
        const totals = dates.map(d => records.filter(r => r.days.includes(d)).length);
        const week1 = records.filter(r => r.days.some(d => dates.slice(0,5).includes(d))).length;
        const week2 = records.filter(r => r.days.some(d => dates.slice(5).includes(d))).length;
        $('metrics').replaceChildren();
        [[records.length,'Test registrations'],[week1,'Attending Week I'],[week2,'Attending Week II']].forEach(([n,label]) => { const m=node('div',undefined,'dashboard-metric'); m.append(node('strong',n),node('span',label)); $('metrics').append(m); });
        $('daily-bars').replaceChildren();
        totals.forEach((n,i) => { const b=node('div',undefined,'daily-bar'); const track=node('div',undefined,'daily-bar-track'); const fill=node('div',undefined,'daily-bar-fill'); fill.style.height=(100*n/Math.max(1,...totals))+'%'; track.append(fill); track.setAttribute('aria-hidden','true'); b.append(node('span',n),track,node('span',dates[i].slice(-2))); b.setAttribute('aria-label',dates[i] + ': ' + n + ' attending'); $('daily-bars').append(b); });
        const table=$('attendance-table'); table.tHead.replaceChildren(); table.tBodies[0].replaceChildren(); table.tFoot.replaceChildren();
        const header=node('tr'); cell(header,'th','Participant').scope='col'; dates.forEach(d=>{cell(header,'th',d.slice(-2),'date-cell').scope='col';}); table.tHead.append(header);
        const details=$('details-table').tBodies[0]; details.replaceChildren();
        records.forEach(r=>{
          const row=node('tr'); cell(row,'th',name(r)).scope='row'; dates.forEach(d=>{const yes=r.days.includes(d);const c=cell(row,'td',yes?'●':'–','date-cell'+(yes?'':' absent')); c.setAttribute('aria-label',yes?'Attending':'Not attending');}); table.tBodies[0].append(row);
          const dr=node('tr'); [name(r),r.affiliation,r.email,r.dinners.includes('week1')?'Yes':'No',r.dinners.includes('week2')?'Yes':'No',r.dietary||'—',r.publicListing?'Yes':'No'].forEach(v=>cell(dr,'td',v)); const edit=cell(dr,'td',''); const a=node('a','Edit test','link'); a.href='registration.html?demo=1&edit='+encodeURIComponent(r.id); edit.append(a); details.append(dr);
        });
        const total=node('tr'); cell(total,'th','Daily total').scope='row'; totals.forEach(n=>cell(total,'td',n,'date-cell')); table.tFoot.append(total);
        const dinnerTotals=node('tr'); cell(dinnerTotals,'th','Dinner totals').scope='row'; cell(dinnerTotals,'td',''); cell(dinnerTotals,'td',''); cell(dinnerTotals,'td',records.filter(r=>r.dinners.includes('week1')).length); cell(dinnerTotals,'td',records.filter(r=>r.dinners.includes('week2')).length); for(let i=0;i<3;i++)cell(dinnerTotals,'td',''); details.append(dinnerTotals);
        if (!records.length) message('No test registrations yet. Add one or load fictitious sample data.');
      } catch (err) { message(unavailable); }
    }
    $('seed-demo').addEventListener('click',()=>{
      try {
        const records=read();
        const samples=[['Alex','Example','Example Institute',dates,true,['week1','week2']],['Morgan','Sample','Sample University',dates.slice(0,5),true,['week1']],['Sam','Demo','Demo University',dates.slice(5),false,['week2']],['Taylor','Test','Test Institute',[dates[1],dates[3],dates[6]],true,[]]];
        samples.forEach(([firstName,lastName,affiliation,days,publicListing,dinners])=>{const email=firstName.toLowerCase()+'.'+lastName.toLowerCase()+'@example.com';if(!records.some(r=>r.email===email)) records.push({id:id(),firstName,lastName,affiliation,email,days,publicListing,dinners,dietary:'',});});
        write(records); dashboard(); message('Sample data loaded.');
      } catch (err) { message(unavailable); }
    });
    $('clear-demo').addEventListener('click',()=>{if(window.confirm('Delete all test registrations stored in this browser?')){try{write([]); dashboard(); message('Test data cleared.');}catch(err){message(unavailable);}}});
    $('export-demo').addEventListener('click',()=>{
      try {
        // Prevent spreadsheet formula injection in any user-entered field.
        const csvCell = v => { let s=String(v??''); if (/^[\s]*[=+\-@\t\r]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; };
        const rows=[['First name','Last name','Affiliation','Email',...dates,'Dinner week I','Dinner week II','Dietary requirements','Public listing'],...sorted(read()).map(r=>[r.firstName,r.lastName,r.affiliation,r.email,...dates.map(d=>r.days.includes(d)?1:0),r.dinners.includes('week1')?'Yes':'No',r.dinners.includes('week2')?'Yes':'No',r.dietary,r.publicListing?'Yes':'No'])];
        const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})); const a=node('a'); a.href=url; a.download='TEST-workshop-registrations.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
      } catch (err) { message(unavailable); }
    });
    dashboard(); window.addEventListener('storage',dashboard); window.addEventListener('pageshow',dashboard);
  }
})();
