// Pure business logic shared by the API, the dev server and the tests. No I/O here.
export const STAGES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
export const OPEN_STAGES = ['new', 'contacted', 'qualified', 'proposal'];
export const SOURCES = ['website', 'referral', 'linkedin', 'facebook', 'cold', 'event'];
const DAY = 86400000;

export const ymd = (d) => new Date(d).toISOString().slice(0, 10);
export const addDays = (s, n) => ymd(new Date(s + 'T00:00:00Z').getTime() + n * DAY);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
const id = (p) => p + Math.random().toString(36).slice(2, 9);

export function clampStr(v, max = 200) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// Probability used for the weighted pipeline forecast. Won/lost are final.
export const PROB = { new: 0.1, contacted: 0.25, qualified: 0.5, proposal: 0.75, won: 1, lost: 0 };

export function sanitizeLead(state, l) {
  const name = clampStr(l.name, 80);
  if (!name) throw new Error('name required');
  const email = clampStr(l.email, 100);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('invalid email');
  const existing = l.id && state.leads.find((x) => x.id === l.id);
  return {
    id: existing ? existing.id : id('l_'),
    name, company: clampStr(l.company, 80), title: clampStr(l.title, 60),
    email, phone: clampStr(l.phone, 30),
    source: SOURCES.includes(l.source) ? l.source : 'website',
    stage: STAGES.includes(l.stage) ? l.stage : existing ? existing.stage : 'new',
    value: Math.min(1e9, num(l.value)),
    owner: clampStr(l.owner, 40) || 'Nada',
    tags: (Array.isArray(l.tags) ? l.tags : String(l.tags || '').split(',')).map((t) => clampStr(t, 20)).filter(Boolean).slice(0, 5),
    created: existing ? existing.created : ymd(Date.now()),
    stageSince: existing && existing.stage === (STAGES.includes(l.stage) ? l.stage : existing.stage) ? existing.stageSince : ymd(Date.now()),
    closed: existing ? existing.closed : null,
  };
}

// Overdue/today/upcoming are derived from the date, never stored.
export function taskState(t, today) {
  if (t.done) return 'done';
  if (t.due < today) return 'overdue';
  if (t.due === today) return 'today';
  return 'upcoming';
}

export function view(state, today = ymd(Date.now())) {
  const tasks = state.tasks.map((t) => ({ ...t, state: taskState(t, today) }));
  const leads = state.leads.map((l) => {
    const open = tasks.filter((t) => t.leadId === l.id && !t.done).sort((a, b) => a.due.localeCompare(b.due));
    const notes = state.notes.filter((n) => n.leadId === l.id);
    const last = notes.length ? Math.max(...notes.map((n) => n.t)) : null;
    return { ...l, nextTask: open[0] || null, noteCount: notes.length, lastContact: last,
      stale: OPEN_STAGES.includes(l.stage) && (!open.length), daysInStage: Math.max(0, Math.round((Date.parse(today) - Date.parse(l.stageSince)) / DAY)) };
  });
  return { ...state, leads, tasks, serverToday: today, stats: stats(leads, tasks, today) };
}

export function stats(leads, tasks, today) {
  const open = leads.filter((l) => OPEN_STAGES.includes(l.stage));
  const won = leads.filter((l) => l.stage === 'won');
  const lost = leads.filter((l) => l.stage === 'lost');
  const month = today.slice(0, 7);
  const closedN = won.length + lost.length;
  const byStage = Object.fromEntries(STAGES.map((s) => [s, { count: leads.filter((l) => l.stage === s).length, value: leads.filter((l) => l.stage === s).reduce((a, l) => a + l.value, 0) }]));
  const bySource = SOURCES.map((s) => ({ source: s, total: leads.filter((l) => l.source === s).length, won: won.filter((l) => l.source === s).length }))
    .filter((x) => x.total).sort((a, b) => b.total - a.total);
  return {
    openCount: open.length,
    openValue: open.reduce((a, l) => a + l.value, 0),
    forecast: Math.round(open.reduce((a, l) => a + l.value * PROB[l.stage], 0)),
    wonMonthValue: won.filter((l) => (l.closed || '').startsWith(month)).reduce((a, l) => a + l.value, 0),
    wonMonthCount: won.filter((l) => (l.closed || '').startsWith(month)).length,
    winRate: closedN ? Math.round((won.length / closedN) * 100) : null,
    overdue: tasks.filter((t) => t.state === 'overdue').length,
    dueToday: tasks.filter((t) => t.state === 'today').length,
    noFollowUp: open.filter((l) => !tasks.some((t) => t.leadId === l.id && !t.done)).length,
    byStage, bySource,
  };
}

export function applyOp(state, op, today = ymd(Date.now())) {
  const log = (type, ref) => { state.activity.unshift({ t: Date.now(), type, ref }); state.activity = state.activity.slice(0, 40); };
  const find = (lid) => { const l = state.leads.find((x) => x.id === lid); if (!l) throw new Error('lead not found'); return l; };
  switch (op.type) {
    case 'lead.save': {
      const l = sanitizeLead(state, op.lead || {});
      const k = state.leads.findIndex((x) => x.id === l.id);
      if (k >= 0) state.leads[k] = l; else state.leads.push(l);
      log(k >= 0 ? 'lead.updated' : 'lead.created', l.name); break;
    }
    case 'lead.move': {
      const l = find(op.id);
      if (!STAGES.includes(op.stage)) throw new Error('bad stage');
      if (l.stage !== op.stage) {
        const from = l.stage; l.stage = op.stage; l.stageSince = today;
        l.closed = ['won', 'lost'].includes(op.stage) ? today : null;
        state.notes.unshift({ id: id('n_'), leadId: l.id, text: `${from} > ${op.stage}`, kind: 'stage', t: Date.now() });
        if (['won', 'lost'].includes(op.stage)) state.tasks.forEach((t) => { if (t.leadId === l.id && !t.done) t.done = true; });
        log('lead.moved:' + op.stage, l.name);
      } break;
    }
    case 'lead.delete': {
      const l = find(op.id);
      state.leads = state.leads.filter((x) => x.id !== l.id);
      state.notes = state.notes.filter((n) => n.leadId !== l.id);
      state.tasks = state.tasks.filter((t) => t.leadId !== l.id);
      log('lead.deleted', l.name); break;
    }
    case 'note.add': {
      const l = find(op.leadId);
      const text = clampStr(op.text, 600); if (!text) throw new Error('note is empty');
      state.notes.unshift({ id: id('n_'), leadId: l.id, text, kind: 'note', t: Date.now() });
      log('note.added', l.name); break;
    }
    case 'task.add': {
      const l = find(op.leadId);
      const text = clampStr(op.text, 140); if (!text) throw new Error('task is empty');
      if (!isDate(op.due)) throw new Error('due date required');
      state.tasks.push({ id: id('t_'), leadId: l.id, text, due: op.due, done: false });
      log('task.added', l.name); break;
    }
    case 'task.toggle': {
      const t = state.tasks.find((x) => x.id === op.id); if (!t) throw new Error('task not found');
      t.done = !t.done; if (t.done) log('task.done', find(t.leadId).name); break;
    }
    case 'task.snooze': {
      const t = state.tasks.find((x) => x.id === op.id); if (!t) throw new Error('task not found');
      t.due = addDays(t.due < today ? today : t.due, Math.min(30, Math.max(1, Math.round(num(op.days) || 1)))); break;
    }
    case 'task.delete': state.tasks = state.tasks.filter((x) => x.id !== op.id); break;
    case 'settings': {
      if (['EGP', 'USD', 'SAR', 'EUR'].includes(op.currency)) state.settings.currency = op.currency; break;
    }
    case 'reset': Object.assign(state, seed(today)); break;
    default: throw new Error('unknown operation');
  }
  return state;
}

export function seed(today = ymd(Date.now())) {
  const d = (n) => addDays(today, n);
  const H = 3600000;
  const L = (i, name, company, title, stage, value, source, tags, created, since, closed) => ({
    id: 'l_' + i, name, company, title, email: name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/\.$/, '') + '@' + company.toLowerCase().replace(/[^a-z]+/g, '') + '.example',
    phone: '+20 10' + String(10000000 + i * 1234567).slice(0, 8), source, stage, value, owner: 'Nada', tags, created: d(created), stageSince: d(since), closed: closed ? d(closed) : null,
  });
  const leads = [
    L(1, 'Mona Hassan', 'Nile Dental Group', 'Operations Manager', 'new', 4200, 'website', ['clinic', 'wordpress'], -2, -2),
    L(2, 'Omar Khaled', 'Delta Home Goods', 'Founder', 'new', 6800, 'facebook', ['woocommerce'], -1, -1),
    L(3, 'Sarah Mitchell', 'Brightpath Tutoring', 'Director', 'new', 3100, 'linkedin', ['lms'], 0, 0),
    L(4, 'Karim Fathy', 'Cairo Coffee Roasters', 'Owner', 'contacted', 2400, 'referral', ['woocommerce', 'branding'], -8, -4),
    L(5, 'Layla Ibrahim', 'Mazaya Real Estate', 'Marketing Lead', 'contacted', 9500, 'website', ['wordpress', 'seo'], -10, -5),
    L(6, 'Daniel Brooks', 'Harbor Legal LLP', 'Office Manager', 'contacted', 5200, 'linkedin', ['redesign'], -9, -3),
    L(7, 'Hend Salah', 'Al Noor Pharmacy', 'Pharmacist', 'qualified', 7400, 'referral', ['booking', 'arabic'], -16, -6),
    L(8, 'James Carter', 'Summit Fitness Studio', 'Co-owner', 'qualified', 5600, 'cold', ['membership'], -18, -7),
    L(9, 'Yara Mansour', 'Orchid Skin Clinic', 'Clinic Manager', 'qualified', 12000, 'event', ['clinic', 'bilingual'], -20, -9),
    L(10, 'Tamer Nabil', 'Pyramid Logistics', 'IT Manager', 'proposal', 15500, 'referral', ['dashboard', 'custom'], -27, -4),
    L(11, 'Emily Turner', 'Willow Lane Bakery', 'Owner', 'proposal', 3800, 'website', ['woocommerce'], -24, -3),
    L(12, 'Nour Adel', 'Zahra Academy', 'Principal', 'proposal', 11200, 'linkedin', ['lms', 'arabic'], -30, -8),
    L(13, 'Ali Samir', 'Sphinx Travel', 'Sales Director', 'won', 6400, 'referral', ['wordpress'], -50, -12, -12),
    L(14, 'Rana Gaber', 'Lotus Wellness', 'Founder', 'won', 8900, 'website', ['clinic', 'booking'], -45, -6, -6),
    L(15, 'Chris Evans', 'Peak Outdoors', 'Owner', 'won', 4300, 'facebook', ['woocommerce'], -40, -2, -2),
    L(16, 'Dina Wagdy', 'Safe Harbor Insurance', 'Branch Head', 'lost', 7000, 'cold', ['redesign'], -42, -15, -15),
    L(17, 'Mark Jensen', 'Nordic Pixel', 'CTO', 'lost', 9800, 'linkedin', ['custom'], -36, -11, -11),
  ];
  const T = (i, leadId, text, due, done = false) => ({ id: 't_' + i, leadId: 'l_' + leadId, text, due: d(due), done });
  const tasks = [
    T(1, 1, 'Send intro email with 3 clinic examples', 0),
    T(2, 2, 'Call to confirm store scope', 1),
    T(3, 3, 'Reply on LinkedIn and book discovery call', 0),
    T(4, 4, 'Send quote draft', -2),
    T(5, 5, 'Share SEO audit sample', 2),
    T(6, 6, 'Follow up on missed call', -1),
    T(7, 7, 'Booking system demo call', 1),
    T(8, 8, 'Send membership flow mockup', 3),
    T(9, 9, 'Review bilingual content plan together', 0),
    T(10, 10, 'Chase proposal decision', -3),
    T(11, 11, 'Ask for feedback on proposal', 2),
    T(12, 12, 'Revise LMS scope after her feedback', 1),
    T(13, 4, 'Check payment gateway options', 5, true),
    T(14, 14, 'Kickoff call', -5, true),
  ];
  const N = (i, leadId, text, hoursAgo, kind = 'note') => ({ id: 'n_' + i, leadId: 'l_' + leadId, text, kind, t: Date.now() - hoursAgo * H });
  const notes = [
    N(1, 10, 'Wants a live tracking dashboard for 40 trucks. Budget approved by their CFO, waiting on legal review.', 30),
    N(2, 10, 'Proposal sent (custom dashboard, 6 weeks).', 100),
    N(3, 9, 'Met at the clinic management event. Needs Arabic and English booking pages.', 200),
    N(4, 7, 'Referred by Dr. Ahmed. Currently books by WhatsApp only.', 150),
    N(5, 5, 'Site is slow and does not rank. Open to a rebuild.', 90),
    N(6, 4, 'Likes the tone of our work. Asked for a price range for a WooCommerce shop.', 70),
    N(7, 12, 'Asked to add parent accounts to the LMS scope.', 50),
    N(8, 16, 'Chose a cheaper agency. Check back in 6 months.', 360),
    N(9, 17, 'Went in-house. Not a fit right now.', 270),
    N(10, 14, 'Signed. Kickoff scheduled.', 150),
    N(11, 6, 'Left voicemail. Prefers email after 3 PM.', 70),
    N(12, 2, 'Messaged us on Facebook after seeing the portfolio post.', 20),
  ];
  const A = (type, ref, h) => ({ t: Date.now() - h * H, type, ref });
  return {
    resetAt: Date.now(), settings: { currency: 'USD' }, leads, tasks, notes,
    activity: [A('lead.created', 'Sarah Mitchell', 2), A('note.added', 'Omar Khaled', 20), A('lead.moved:proposal', 'Tamer Nabil', 96), A('lead.moved:won', 'Chris Evans', 48), A('task.done', 'Rana Gaber', 130)],
  };
}
