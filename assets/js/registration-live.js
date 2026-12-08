/* Google Sheets adapter. No real data is cached in the browser. */
(function () {
  'use strict';
  const config = window.WORKSHOP_REGISTRATION;
  const params = new URLSearchParams(location.search);
  if (params.get('demo') === '1' || !config || !config.enabled || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.endpoint)) return;
  const $ = id => document.getElementById(id);
  const form = $('registration-form');
  async function request(action, payload) {
    const url = new URL(config.endpoint);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const options = {credentials:'omit', redirect:'follow', cache:'no-store', signal:controller.signal};
      if (payload !== undefined) {
        options.method = 'POST';
        // Simple cross-origin request: no custom headers or JSON preflight.
        options.headers = {'Content-Type':'text/plain;charset=UTF-8'};
        options.body = JSON.stringify({action,...payload});
      } else { url.searchParams.set('action',action); url.searchParams.set('v',String(Date.now())); }
      const response = await fetch(url,options);
      if (!response.ok) throw new Error('Connection unavailable.');
      const result = await response.json();
      if (!result || typeof result.ok !== 'boolean') throw new Error('Invalid response.');
      return result;
    } finally { clearTimeout(timeout); }
  }
  function error(el, message) { el.textContent = message; el.hidden = false; }
  if (form) {
    const fields = $('reg-fields'), submit = $('reg-submit');
    const boxes = [...form.querySelectorAll('[name="days"]')];
    const field = n => form.elements.namedItem(n);
    const notice = $('reg-notice');
    const status = $('live-status');
    const done = $('live-success');
    const token = new URLSearchParams(location.hash.slice(1)).get('confirm');
    let busy = false;
    function count() {
      const n = boxes.filter(b => b.checked).length;
      if (n) $('date-error').hidden = true;
    }
    boxes.forEach(b => b.addEventListener('change',count));
    form.querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click',()=>{
      boxes.forEach((b,i)=>{ b.checked = btn.dataset.pick === 'all' || (btn.dataset.pick === 'first' && i<5) || (btn.dataset.pick === 'second' && i>=5); }); count();
    }));
    function success(title, message) {
      form.hidden = true; notice.hidden = true; status.hidden = true;
      $('live-success-title').textContent = title; $('live-success-text').textContent = message; done.hidden = false; done.focus();
    }
    notice.hidden = true; status.hidden = false;
    if (token) {
      form.hidden = true;
      $('live-status-title').textContent = 'Confirm your email address';
      $('live-status-text').textContent = 'Click below to confirm your email address and complete your application.';
      const confirm = $('confirm-registration'); confirm.hidden = false;
      confirm.addEventListener('click',async()=>{
        confirm.disabled = true;
        try {
          const r = await request('confirm',{token});
          if (!r.ok) { error($('live-status-error'),r.message); return; }
          history.replaceState(null,'',location.pathname+location.search);
          success('Application received','Thank you, your email address is confirmed. Places are limited: the organisers will review your application and let you know by email.');
        } catch (e) { error($('live-status-error'),'Could not confirm the registration. Please try again or contact the organisers.'); }
        finally { confirm.disabled = false; }
      });
    } else {
      $('live-status-title').textContent = 'Connecting to registration';
      $('live-status-text').textContent = 'Checking whether registrations are open…';
      request('status').then(r=>{
        if (!r.ok || !r.open) { $('live-status-title').textContent='Applications are currently closed'; $('live-status-text').textContent='Please check back later.'; return; }
        status.hidden = true; fields.disabled = false; submit.textContent = 'Apply for registration →';
      }).catch(()=>{ $('live-status-title').textContent='Registration temporarily unavailable'; $('live-status-text').textContent='Please try again later or contact the organisers.'; });
      form.addEventListener('submit',async e=>{
        e.preventDefault(); if (busy || fields.disabled) return;
        $('form-error').hidden = true;
        const days = boxes.filter(b=>b.checked).map(b=>b.value);
        if (!days.length) { $('date-error').hidden=false; boxes[0].focus(); return; }
        const record = {firstName:field('firstName').value.trim(),lastName:field('lastName').value.trim(),affiliation:field('affiliation').value.trim(),email:field('email').value.trim(),days,dinners:[...form.querySelectorAll('[name="dinners"]:checked')].map(b=>b.value),dietary:field('dietary').value.trim(),publicListing:field('publicListing').checked,displayName:field('displayName').value.trim(),website:field('website').value};
        busy = true; submit.disabled = true; submit.textContent='Submitting…';
        try {
          const r=await request('register',{record});
          if (!r.ok) { error($('form-error'),r.message); return; }
          form.reset(); success('Check your email',r.message);
        } catch (e) { error($('form-error'),'We could not verify whether your request was received. Check your inbox before retrying. If necessary, contact the organisers.'); }
        finally { busy=false; submit.disabled=false; submit.textContent='Apply for registration →'; }
      });
    }
  }
  // Overview page: show whether applications are open (text updates automatically).
  if ($('reg-fact')) {
    request('status').then(r => { $('reg-fact').textContent = r.ok && r.open ? 'Open · apply now' : 'Opens soon'; }).catch(() => {});
  }
  if ($('participants-live')) {
    $('participants-notice').hidden=true; $('participants-live').hidden=false;
    const list=$('live-participant-list'), count=$('live-participant-count'), message=$('live-participant-message');
    let loading=false;
    async function refresh() {
      if (loading) return; loading=true;
      try {
        const r=await request('participants');
        if (!r.ok || !Array.isArray(r.participants)) throw new Error('Unavailable');
        list.replaceChildren();
        r.participants.slice().sort((a,b)=>a.lastName.localeCompare(b.lastName)||a.firstName.localeCompare(b.firstName)).forEach(p=>{
          const li=document.createElement('li'), n=document.createElement('strong'), a=document.createElement('span');
          n.textContent=p.displayName||(p.firstName+' '+p.lastName); a.textContent=p.affiliation; li.append(n,a); list.append(li);
        });
        count.textContent=r.participants.length+' listed participant'+(r.participants.length===1?'':'s');
        message.textContent=r.participants.length?'':'No public participants listed yet.';
      } catch (e) { message.textContent='Could not refresh the participant list. Please try again later.'; }
      finally { loading=false; }
    }
    refresh(); $('refresh-participants').addEventListener('click',refresh);
    window.addEventListener('pageshow',e=>{if(e.persisted) refresh();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  }
  if ($('dashboard-closed')) {
    $('dashboard-closed').querySelector('h2').textContent='Manage registrations in Google Sheets';
    $('dashboard-closed').querySelector('p').textContent='Organisers can open the privately shared spreadsheet using their Google accounts. No private registration data is accessible from this website.';
  }
})();
