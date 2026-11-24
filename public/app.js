import { T } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAGES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
const SOURCES = ['website', 'referral', 'linkedin', 'facebook', 'cold', 'event'];
let lang = localStorage.getItem('lf_lang') || ((navigator.language || '').startsWith('ar') ? 'ar' : 'en');
const ql = new URLSearchParams(location.search).get('lang'); if (ql === 'ar' || ql === 'en') lang = ql;
let S = null;
let F = { q: '', stage: 'all', source: 'all' };
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const loc = () => (lang === 'ar' ? 'ar-EG' : 'en-US');
const nf = (n) => new Intl.NumberFormat(loc()).format(n);
const money = (n) => new Intl.NumberFormat(loc(), { style: 'currency', currency: S?.settings?.currency || 'USD', maximumFractionDigits: 0 }).format(n || 0);
const fdate = (s) => s ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z')) : '';
const today = () => S?.serverToday || new Date().toISOString().slice(0, 10);
const dd = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const lead = (id) => S.leads.find((l) => l.id === id);
const initials = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const hue = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const avatar = (n, sz = '') => `<span class="av ${sz}" style="--h:${hue(n)}" aria-hidden="true">${esc(initials(n))}</span>`;

function rel(ts) {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 2) return t('now');
  const v = m < 60 ? [m, 'mAgo'] : m < 1440 ? [Math.round(m / 60), 'hAgo'] : [Math.round(m / 1440), 'dAgo'];
  return lang === 'ar' ? `${t('ago')} ${nf(v[0])}${t(v[1])}` : `${v[0]}${t(v[1])} ${t('ago')}`;
}
function dueLabel(task) {
  const d = dd(today(), task.due);
  if (task.state === 'overdue') return lang === 'ar' ? `${nf(-d)} ${t('dayOverdue')}` : `${-d}${t('dayOverdue')}`;
  if (task.state === 'today') return t('today');
  return fdate(task.due);
}

async function api(op) {
  try {
    const r = await fetch('/api/data', op ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op }) } : undefined);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'error');
    S = j; return j;
  } catch (e) { toast(e.message === 'Failed to fetch' ? t('offline') : (e.message || t('error')), true); throw e; }
}
let tt;
function toast(msg, bad) { const el = $('#toast'); el.textContent = msg; el.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => (el.className = 'toast'), 2600); }

const ICON = {
  dashboard: 'M3 12l9-8 9 8v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  pipeline: 'M4 4h4v16H4z M10 4h4v10h-4z M16 4h4v6h-4z',
  contacts: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0z M4 21a8 8 0 0 1 16 0',
  followups: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z',
  plus: 'M12 5v14 M5 12h14', back: 'M15 6l-6 6 6 6', menu: 'M4 7h16 M4 12h16 M4 17h16', check: 'M5 13l4 4L19 7', mail: 'M3 6h18v12H3z M3 7l9 6 9-6', phone: 'M5 4h4l2 5-2 1a11 11 0 0 0 5 5l1-2 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  clock: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', x: 'M6 6l12 12 M18 6L6 18', trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const NAV = ['dashboard', 'pipeline', 'contacts', 'followups', 'settings'];
const route = () => (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/');

function chrome(r) {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = `${t('app')} - ${t(NAV.includes(r[0]) ? r[0] : 'contacts')}`;
  const s = S.stats; const badge = s.overdue + s.dueToday;
  $('#side').innerHTML = `<div class="brand"><span class="logo"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 6h14M8 12h8M11 18h2"/></svg></span><div><b>${esc(t('app'))}</b><small>${esc(t('tag'))}</small></div></div>
  <nav>${NAV.map((n) => `<a href="#/${n === 'dashboard' ? '' : n}" class="${(r[0] === n || (n === 'dashboard' && r[0] === '')) ? 'on' : ''}">${ic(n)}<span>${esc(t(n))}</span>${n === 'followups' && badge ? `<em class="cnt">${nf(badge)}</em>` : ''}</a>`).join('')}</nav>
  <div class="side-foot"><span class="pill">${esc(t('demoBadge'))}</span><span>${esc(t('demoNote'))}</span></div>`;
  const title = r[0] === 'lead' ? (lead(r[1])?.name || '') : t(NAV.includes(r[0]) ? r[0] : 'dashboard');
  $('#top').innerHTML = `<button class="icon-btn burger" id="burger" aria-label="Menu">${ic('menu')}</button><h1 class="top-title">${esc(title)}</h1>
  <div class="top-actions"><button class="btn ghost" id="lang" aria-label="${esc(t('language'))}">${lang === 'ar' ? 'EN' : 'عربي'}</button><button class="btn primary" id="newlead">${ic('plus')}<span>${esc(t('newLead'))}</span></button></div>`;
  $('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('lf_lang', lang); render(); };
  $('#newlead').onclick = () => leadForm();
  $('#burger').onclick = () => document.body.classList.toggle('nav-open');
  $('#scrim').onclick = () => document.body.classList.remove('nav-open');
  document.body.classList.remove('nav-open');
}

function kpi(label, val, sub, cls = '') { return `<div class="kpi ${cls}"><small>${esc(label)}</small><b>${val}</b><span>${sub}</span></div>`; }

function dashboard() {
  const s = S.stats;
  const urgent = S.tasks.filter((x) => x.state === 'overdue' || x.state === 'today').sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
  const maxV = Math.max(1, ...STAGES.map((k) => s.byStage[k].value));
  const maxS = Math.max(1, ...s.bySource.map((x) => x.total));
  return `<div class="kpis">
    ${kpi(t('openPipeline'), money(s.openValue), `${nf(s.openCount)} ${esc(t('leadsN'))}`)}
    ${kpi(t('forecast'), money(s.forecast), esc(t('forecastSub')), 'info')}
    ${kpi(t('wonMonth'), money(s.wonMonthValue), `${nf(s.wonMonthCount)} ${esc(t('dealsN'))}`, 'good')}
    ${kpi(t('winRate'), s.winRate === null ? '-' : nf(s.winRate) + '%', esc(t('fromClosed')), s.overdue ? '' : 'good')}
  </div>
  <div class="grid2">
    <section class="card"><h3>${esc(t('funnel'))}</h3>${STAGES.map((k) => `<a class="frow" href="#/pipeline"><span class="dot ${k}"></span><span class="fl">${esc(t(k))}</span><div class="fbar"><i class="${k}" style="width:${Math.max(3, Math.round(s.byStage[k].value / maxV * 100))}%"></i></div><b>${money(s.byStage[k].value)}</b><small>${nf(s.byStage[k].count)}</small></a>`).join('')}</section>
    <section class="card"><h3>${esc(t('dueSoon'))}</h3>${urgent.length ? `<ul class="tasks">${urgent.map((x) => taskRow(x, true)).join('')}</ul>` : `<p class="muted">${esc(t('nothingDue'))}</p>`}
      ${s.noFollow ? `<p class="warnline">${ic('clock')} ${nf(s.noFollow)} ${esc(t('noFollow'))}</p>` : ''}</section>
  </div>
  <div class="grid2 b">
    <section class="card"><h3>${esc(t('sources'))}</h3>${s.bySource.map((x) => `<div class="hbar"><span>${esc(t(x.source))}</span><div><i style="width:${Math.round(x.total / maxS * 100)}%"></i></div><b>${nf(x.total)}${x.won ? ` <small class="gd">${nf(x.won)} ${esc(t('won'))}</small>` : ''}</b></div>`).join('')}</section>
    <section class="card"><h3>${esc(t('recent'))}</h3><ul class="feed">${S.activity.slice(0, 7).map((a) => `<li><span class="dot ${(a.type.split(':')[1]) || 'new'}"></span><span><b>${esc(a.ref)}</b> <span class="muted">${esc(t(a.type))}</span></span><small>${esc(rel(a.t))}</small></li>`).join('')}</ul></section>
  </div>`;
}

function taskRow(x, showLead) {
  const l = lead(x.leadId);
  return `<li class="task ${x.state}" data-id="${esc(x.id)}"><button class="chk" data-act="toggle" aria-label="${esc(t(x.done ? 'reopen' : 'markDone'))}">${x.done ? ic('check') : ''}</button>
  <div class="tx"><span dir="auto" class="${x.done ? 'strike' : ''}">${esc(x.text)}</span>${showLead && l ? `<a class="muted" href="#/lead/${esc(l.id)}">${esc(l.name)} · ${esc(l.company)}</a>` : ''}</div>
  <span class="due ${x.state}">${esc(dueLabel(x))}</span>${!x.done ? `<button class="icon-btn" data-act="snooze" title="${esc(t('snooze'))}" aria-label="${esc(t('snooze'))}">${ic('clock')}</button>` : ''}</li>`;
}

function card(l) {
  const nt = l.nextTask;
  const st = nt ? (nt.state) : 'none';
  return `<article class="lead" draggable="true" data-id="${esc(l.id)}" tabindex="0" role="button" aria-label="${esc(l.name)}">
    <div class="lt">${avatar(l.name)}<div class="grow"><b>${esc(l.name)}</b><small>${esc(l.company)}</small></div></div>
    <div class="lv"><b>${money(l.value)}</b>${l.tags.slice(0, 2).map((g) => `<span class="tag">${esc(g)}</span>`).join('')}</div>
    ${['won', 'lost'].includes(l.stage) ? `<div class="lf closed">${ic('check')}<span>${esc(t(l.stage))}</span><em>${esc(fdate(l.closed))}</em></div>` : `<div class="lf ${st}">${ic('clock')}<span dir="auto">${nt ? esc(nt.text) : esc(t('noTask'))}</span>${nt ? `<em>${esc(dueLabel(nt))}</em>` : ''}</div>`}
  </article>`;
}

function pipeline() {
  return `<p class="muted hint">${esc(t('dragHint'))}</p><div class="board">${STAGES.map((k) => {
    const ls = S.leads.filter((l) => l.stage === k).sort((a, b) => b.value - a.value);
    return `<section class="col ${k}" data-stage="${k}"><header><span class="dot ${k}"></span><b>${esc(t(k))}</b><span class="cn">${nf(ls.length)}</span><small>${money(ls.reduce((a, l) => a + l.value, 0))}</small></header>
    <div class="cards">${ls.map(card).join('') || `<div class="empty">${esc(t('emptyCol'))}</div>`}</div></section>`;
  }).join('')}</div>`;
}

function contacts() {
  const q = F.q.toLowerCase();
  const rows = S.leads.filter((l) => (F.stage === 'all' || l.stage === F.stage) && (F.source === 'all' || l.source === F.source) &&
    (!q || [l.name, l.company, l.email, l.tags.join(' ')].join(' ').toLowerCase().includes(q))).sort((a, b) => b.value - a.value);
  return `<div class="toolbar"><input id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(F.q)}" aria-label="${esc(t('search'))}">
    <select id="fs" aria-label="${esc(t('stage'))}"><option value="all">${esc(t('all2'))}</option>${STAGES.map((k) => `<option value="${k}" ${F.stage === k ? 'selected' : ''}>${esc(t(k))}</option>`).join('')}</select>
    <select id="fsrc" aria-label="${esc(t('source'))}"><option value="all">${esc(t('allSrc'))}</option>${SOURCES.map((k) => `<option value="${k}" ${F.source === k ? 'selected' : ''}>${esc(t(k))}</option>`).join('')}</select></div>
  <div class="card tbl-wrap">${rows.length ? `<table class="tbl"><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('stage'))}</th><th>${esc(t('value'))}</th><th>${esc(t('source'))}</th><th>${esc(t('nextTask'))}</th></tr></thead><tbody>${rows.map((l) => `<tr class="row" data-go="${esc(l.id)}" tabindex="0">
    <td data-l="${esc(t('name'))}"><div class="lt">${avatar(l.name)}<div><b>${esc(l.name)}</b><small>${esc(l.company)}</small></div></div></td>
    <td data-l="${esc(t('stage'))}"><span class="badge ${l.stage}">${esc(t(l.stage))}</span></td><td data-l="${esc(t('value'))}" class="num">${money(l.value)}</td>
    <td data-l="${esc(t('source'))}">${esc(t(l.source))}</td><td data-l="${esc(t('nextTask'))}">${l.nextTask ? `<span class="due ${l.nextTask.state}">${esc(dueLabel(l.nextTask))}</span> <span class="muted" dir="auto">${esc(l.nextTask.text)}</span>` : `<span class="muted">${esc(t('noTask'))}</span>`}</td></tr>`).join('')}</tbody></table>` : `<p class="muted pad">${esc(t('noLeads'))}</p>`}</div>`;
}

function followups() {
  const groups = [['overdue', 'overdueT'], ['today', 'todayT'], ['upcoming', 'upcoming'], ['done', 'doneT']];
  return groups.map(([k, lbl]) => {
    const xs = S.tasks.filter((x) => x.state === k).sort((a, b) => k === 'done' ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due));
    if (!xs.length) return '';
    return `<section class="card sect"><h3><span class="dot ${k === 'overdue' ? 'lost' : k === 'today' ? 'proposal' : k === 'done' ? 'won' : 'contacted'}"></span>${esc(t(lbl))} <small class="muted">${nf(xs.length)}</small></h3><ul class="tasks">${xs.slice(0, 20).map((x) => taskRow(x, true)).join('')}</ul></section>`;
  }).join('');
}

function leadPage(id) {
  const l = lead(id);
  if (!l) return `<p class="muted">${esc(t('noLeads'))}</p><a class="btn" href="#/pipeline">${esc(t('back'))}</a>`;
  const tasks = S.tasks.filter((x) => x.leadId === id).sort((a, b) => (a.done - b.done) || a.due.localeCompare(b.due));
  const notes = S.notes.filter((n) => n.leadId === id).sort((a, b) => b.t - a.t);
  return `<a class="btn ghost back" href="#/pipeline">${ic('back')}<span>${esc(t('back'))}</span></a>
  <div class="detail">
   <section class="card prof"><div class="lt big">${avatar(l.name, 'lg')}<div><h2>${esc(l.name)}</h2><span class="muted">${esc(l.title)}${l.title && l.company ? ' · ' : ''}${esc(l.company)}</span></div></div>
    <div class="stagebar" role="group" aria-label="${esc(t('moveTo'))}">${STAGES.map((k) => `<button class="sbtn ${k} ${l.stage === k ? 'on' : ''}" data-stage="${k}" aria-pressed="${l.stage === k}">${esc(t(k))}</button>`).join('')}</div>
    <dl class="facts"><div><dt>${esc(t('value'))}</dt><dd>${money(l.value)}</dd></div><div><dt>${esc(t('source'))}</dt><dd>${esc(t(l.source))}</dd></div><div><dt>${esc(t('owner'))}</dt><dd>${esc(l.owner)}</dd></div><div><dt>${esc(t('created'))}</dt><dd>${esc(fdate(l.created))}</dd></div>
    ${l.email ? `<div class="wide"><dt>${esc(t('email'))}</dt><dd><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></dd></div>` : ''}${l.phone ? `<div class="wide"><dt>${esc(t('phone'))}</dt><dd dir="ltr" class="ltr">${esc(l.phone)}</dd></div>` : ''}</dl>
    ${l.tags.length ? `<div class="tags">${l.tags.map((g) => `<span class="tag">${esc(g)}</span>`).join('')}</div>` : ''}
    <div class="row-actions"><button class="btn" id="edit">${ic('x').replace(ICON.x, 'M4 20h4L19 9l-4-4L4 16z')}<span>${esc(t('edit'))}</span></button><button class="btn danger" id="del">${ic('trash')}<span>${esc(t('delete'))}</span></button></div></section>
   <div class="stack-col">
    <section class="card"><h3>${esc(t('tasks'))}</h3><ul class="tasks">${tasks.map((x) => taskRow(x, false)).join('')}</ul>
     <form id="tform" class="inline"><input name="text" placeholder="${esc(t('taskPh'))}" maxlength="140" required aria-label="${esc(t('addTask'))}"><input name="due" type="date" value="${today()}" required aria-label="${esc(t('due'))}"><button class="btn primary" type="submit">${esc(t('addTask'))}</button></form></section>
    <section class="card"><h3>${esc(t('notes'))}</h3><form id="nform"><textarea name="text" rows="2" maxlength="600" placeholder="${esc(t('notePh'))}" required aria-label="${esc(t('addNote'))}"></textarea><button class="btn primary" type="submit">${esc(t('addNote'))}</button></form>
     <ul class="tl">${notes.map((n) => `<li class="${n.kind}"><span class="pt"></span><div>${n.kind === 'stage' ? `<span class="muted">${esc(t('stageChanged'))}: ${esc(n.text.split(' > ').map((k) => t(k)).join(' › '))}</span>` : `<p>${esc(n.text)}</p>`}<small class="muted">${esc(rel(n.t))}</small></div></li>`).join('')}</ul></section>
   </div></div>`;
}

function settings() {
  return `<section class="card narrow"><h3>${esc(t('language'))}</h3><div class="chips"><button class="chip ${lang === 'en' ? 'on' : ''}" data-lang="en">English</button><button class="chip ${lang === 'ar' ? 'on' : ''}" data-lang="ar">العربية</button></div>
  <h3 class="mt">${esc(t('currency'))}</h3><div class="chips">${['USD', 'EGP', 'SAR', 'EUR'].map((c) => `<button class="chip ${S.settings.currency === c ? 'on' : ''}" data-cur="${c}">${c}</button>`).join('')}</div>
  <h3 class="mt">${esc(t('demoBadge'))}</h3><p class="muted">${esc(t('demoNote'))}</p><button class="btn danger" id="reset">${esc(t('reset'))}</button></section>`;
}

function leadForm(l) {
  const v = l || { name: '', company: '', title: '', email: '', phone: '', source: 'website', stage: 'new', value: '', owner: 'Nada', tags: [] };
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-label="${esc(l ? t('edit') : t('newLead'))}"><header><h2>${esc(l ? t('edit') : t('newLead'))}</h2><button type="button" class="icon-btn" data-close aria-label="${esc(t('cancel'))}">${ic('x')}</button></header>
  <div class="fgrid"><label>${esc(t('name'))}<input name="name" value="${esc(v.name)}" required maxlength="80" autofocus></label><label>${esc(t('company'))}<input name="company" value="${esc(v.company)}" maxlength="80"></label>
  <label>${esc(t('title'))}<input name="title" value="${esc(v.title)}" maxlength="60"></label><label>${esc(t('value'))}<input name="value" type="number" min="0" step="100" value="${esc(v.value)}"></label>
  <label>${esc(t('email'))}<input name="email" type="email" value="${esc(v.email)}" maxlength="100"></label><label>${esc(t('phone'))}<input name="phone" value="${esc(v.phone)}" maxlength="30" dir="ltr"></label>
  <label>${esc(t('source'))}<select name="source">${SOURCES.map((k) => `<option value="${k}" ${v.source === k ? 'selected' : ''}>${esc(t(k))}</option>`).join('')}</select></label>
  <label>${esc(t('stage'))}<select name="stage">${STAGES.map((k) => `<option value="${k}" ${v.stage === k ? 'selected' : ''}>${esc(t(k))}</option>`).join('')}</select></label>
  <label class="wide">${esc(t('tags'))}<input name="tags" value="${esc(v.tags.join(', '))}"></label></div>
  <footer><button type="button" class="btn" data-close>${esc(t('cancel'))}</button><button class="btn primary" type="submit">${esc(t('save'))}</button></footer></form>`;
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); };
  m.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  m.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const saved = l ? { ...f, id: l.id } : f;
    try { await api({ type: 'lead.save', lead: saved }); close(); toast(t('leadSaved')); render(); } catch {}
  };
  setTimeout(() => m.querySelector('[name=name]')?.focus(), 30);
}

async function run(op, msg) { try { await api(op); if (msg) toast(msg); render(); } catch {} }

function wire(r) {
  const v = $('#view');
  v.onclick = (e) => {
    const a = e.target.closest('[data-act]');
    if (a) { const id = a.closest('[data-id]').dataset.id; return run({ type: a.dataset.act === 'toggle' ? 'task.toggle' : 'task.snooze', id, days: 1 }); }
    const sb = e.target.closest('.sbtn'); if (sb && r[0] === 'lead') return run({ type: 'lead.move', id: r[1], stage: sb.dataset.stage }, `${t('moved')} ${t(sb.dataset.stage)}`);
    const go = e.target.closest('[data-go]'); if (go) return (location.hash = '#/lead/' + go.dataset.go);
    const c = e.target.closest('.lead'); if (c) return (location.hash = '#/lead/' + c.dataset.id);
    const lg = e.target.closest('[data-lang]'); if (lg) { lang = lg.dataset.lang; localStorage.setItem('lf_lang', lang); return render(); }
    const cu = e.target.closest('[data-cur]'); if (cu) return run({ type: 'settings', currency: cu.dataset.cur });
    if (e.target.closest('#edit')) return leadForm(lead(r[1]));
    if (e.target.closest('#del') && confirm(t('confirmDel'))) { api({ type: 'lead.delete', id: r[1] }).then(() => { toast(t('leadDeleted')); location.hash = '#/pipeline'; }); }
    if (e.target.closest('#reset')) return run({ type: 'reset' }, t('resetDone'));
  };
  v.onkeydown = (e) => { if (e.key === 'Enter') { const c = e.target.closest('.lead,[data-go]'); if (c) location.hash = '#/lead/' + (c.dataset.id || c.dataset.go); } };
  const nf_ = $('#nform'); if (nf_) nf_.onsubmit = (e) => { e.preventDefault(); const text = new FormData(e.target).get('text'); run({ type: 'note.add', leadId: r[1], text }); };
  const tf = $('#tform'); if (tf) tf.onsubmit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run({ type: 'task.add', leadId: r[1], ...f }); };
  if ($('#q')) {
    $('#q').oninput = (e) => { F.q = e.target.value; const pos = e.target.selectionStart; render(true); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); };
    $('#fs').onchange = (e) => { F.stage = e.target.value; render(true); }; $('#fsrc').onchange = (e) => { F.source = e.target.value; render(true); };
  }
  // drag and drop between kanban columns
  let dragId = null;
  v.ondragstart = (e) => { const c = e.target.closest('.lead'); if (!c) return; dragId = c.dataset.id; c.classList.add('drag'); e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; };
  v.ondragend = () => { document.querySelectorAll('.drag,.over').forEach((n) => n.classList.remove('drag', 'over')); };
  v.ondragover = (e) => { const c = e.target.closest('.col'); if (c && dragId) { e.preventDefault(); document.querySelectorAll('.over').forEach((n) => n.classList.remove('over')); c.classList.add('over'); } };
  v.ondrop = (e) => { const c = e.target.closest('.col'); if (!c || !dragId) return; e.preventDefault(); const id = dragId; dragId = null; const l = lead(id); if (l && l.stage !== c.dataset.stage) run({ type: 'lead.move', id, stage: c.dataset.stage }, `${t('moved')} ${t(c.dataset.stage)}`); };
}

function render(keepScroll) {
  if (!S) return;
  const r = route();
  chrome(r);
  const v = $('#view');
  const y = window.scrollY;
  v.className = 'pg-' + r[0];
  v.innerHTML = r[0] === 'pipeline' ? pipeline() : r[0] === 'contacts' ? contacts() : r[0] === 'followups' ? followups() : r[0] === 'settings' ? settings() : r[0] === 'lead' ? leadPage(r[1]) : dashboard();
  wire(r);
  if (keepScroll) window.scrollTo(0, y); else if (!keepScroll) window.scrollTo(0, 0);
}

window.addEventListener('hashchange', () => { api().then(() => render()).catch(() => {}); });
api().then(() => render()).catch(() => { $('#view').innerHTML = `<p class="muted pad">${esc(t('offline'))}</p>`; });
