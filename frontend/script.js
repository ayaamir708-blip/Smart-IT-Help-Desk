/* Fit the 1080p layout (a 1904x915 browser window) to any PC screen, so a laptop at 125% scaling shows exactly the same page, only smaller. */
(() => {
  const W = 1904, H = 915, root = document.documentElement;
  const fit = () => { const k = Math.min(1, innerWidth / W, innerHeight / H); root.classList.toggle('fit', k < 0.999);
    root.style.setProperty('--fit', k.toFixed(4)); root.style.setProperty('--appvh', (innerHeight / k).toFixed(1) + 'px'); root.style.setProperty('--vw1', (innerWidth / k / 100).toFixed(3) + 'px'); window.__fit = k; };
  fit(); addEventListener('resize', fit);
})();
/* DEMO DATA ONLY. Used while CONFIG.USE_MOCK is true.
   Delete this block once the Flask backend is connected. */
window.MockData = (() => {
  const t = (id, title, category, department, status, priority, createdAt, description, history) =>
    ({ id, title, category, department, status, priority, createdAt, description, history, solution: null });

  const tickets = [
    t('TK-1048', 'Eduroam keeps disconnecting in the library', 'Network', 'Network Support', 'Open', 'High', '2026-12-09T10:20:00',
      'The Wi-Fi drops every few minutes on the second floor of the library.',
      [{ at: '2026-12-09T10:20:00', text: 'Ticket submitted' }, { at: '2026-12-09T10:21:00', text: 'Assigned to Network Support' }]),
    t('TK-1045', 'MATLAB license activation fails', 'Software', 'Software Support', 'In Progress', 'Medium', '2026-12-06T14:05:00',
      'Activation stops with a license error after I sign in.',
      [{ at: '2026-12-06T14:05:00', text: 'Ticket submitted' }, { at: '2026-12-07T09:30:00', text: 'Waiting for your license screenshot' }]),
    t('TK-1039', 'Cannot reset my university password', 'Account', 'Account Support', 'Resolved', 'High', '2026-11-30T08:45:00',
      'The reset email never arrives.',
      [{ at: '2026-11-30T08:45:00', text: 'Ticket submitted' }, { at: '2026-11-30T11:10:00', text: 'Recovery email updated' }, { at: '2026-11-30T11:30:00', text: 'Marked as resolved' }]),
    t('TK-1031', 'Laptop battery drains within an hour', 'Hardware', 'Hardware Support', 'Open', 'Medium', '2026-11-24T12:00:00',
      'The battery goes from full to empty during one lecture.',
      [{ at: '2026-11-24T12:00:00', text: 'Ticket submitted' }, { at: '2026-11-25T10:00:00', text: 'Diagnostics appointment requested' }]),
    t('TK-1022', 'Course page missing from the student portal', 'University Platform', 'University Platform Support', 'Resolved', 'Low', '2026-11-15T16:40:00',
      'My Database Systems course does not appear in the portal.',
      [{ at: '2026-11-15T16:40:00', text: 'Ticket submitted' }, { at: '2026-11-16T09:15:00', text: 'Enrolment synced' }]),
  ];

  const a = (category, title, summary, steps) => ({ category, title, summary, steps });
  const articles = [
    a('Network', 'Reconnect to the campus Wi-Fi', 'For dropped or refused connections.', ['Forget the university network on your device.', 'Restart Wi-Fi, then select the network again.', 'Sign in with your full university email.', 'If it still fails, note the building and floor and open a ticket.']),
    a('Network', 'Connected but no internet', 'The Wi-Fi icon shows a connection, but pages do not load.', ['Open any page and look for a campus sign-in screen.', 'Turn off any VPN or proxy.', 'Restart the device and try a second website.']),
    a('Hardware', 'Laptop will not turn on', 'Rule out power before booking a repair.', ['Charge for 15 minutes with the original charger.', 'Disconnect all USB devices.', 'Hold the power button for 15 seconds, then press it once.']),
    a('Hardware', 'External display shows nothing', 'For projectors and monitors.', ['Reseat the cable at both ends.', 'Press the display-switch shortcut (Windows key + P on Windows).', 'Try another cable or port.']),
    a('Software', 'An application will not install', 'Common causes of failed installations.', ['Check free disk space.', 'Confirm the installer matches your operating system.', 'Install pending system updates and restart.', 'Copy the exact error message into your ticket.']),
    a('Account', 'Reset your university password', 'When you cannot sign in.', ['Use the "Forgot password" link on the sign-in page.', 'Check spam for the recovery email.', 'If no email arrives, ask Account Support to verify your recovery address.']),
    a('Network', 'Slow connection on campus', 'Pages load, but very slowly.', ['Move closer to an access point.', 'Pause large downloads and cloud sync.', 'Compare with another device in the same place.', 'Report the building, room and time in a ticket.']),
    a('Hardware', 'Keyboard or mouse not responding', 'Keys or clicks do nothing.', ['Reconnect the device or replace its battery.', 'Try another USB port.', 'Restart the computer.', 'Test the device on another computer.']),
    a('Software', 'An application keeps crashing', 'It closes unexpectedly.', ['Save your work and restart the application.', 'Install available updates.', 'Restart the computer.', 'Note what you were doing when it closed and include it in a ticket.']),
    a('Account', 'Your account is locked', 'After several failed sign-ins.', ['Wait a few minutes before trying again.', 'Check Caps Lock and the keyboard language.', 'Update the saved password on your phone and laptop.', 'Ask Account Support to unlock it.']),
    a('University Platform', 'Cannot upload an assignment', 'The upload fails or never finishes.', ['Check the allowed file type and size.', 'Rename the file using letters and numbers only.', 'Try another browser.', 'Contact your instructor before the deadline and open a ticket with a screenshot.']),
    a('University Platform', 'Grades are not visible', 'A course shows no grade.', ['Sign out and sign in again.', 'Check that the instructor has published grades.', 'Open a ticket with the course code.']),
    a('University Platform', 'A course is missing from the portal', 'After registration or a section change.', ['Sign out and sign in again.', 'Check that registration shows the course as confirmed.', 'Open a ticket with the course code.']),
  ];

  /* A FIXED example shown after submitting in demo mode. It does not depend on the
     student's input: classification belongs to the ontology and HermiT, never to JS. */
  const sampleReasoning = {
    category: 'Network',
    department: 'Network Support',
    solution: { summary: 'Reconnect to the campus network from a clean profile.', steps: articles[0].steps },
  };

  return { tickets, articles, sampleReasoning };
})();

/* Service layer: the only part that talks to the backend.
   GET /api/tickets -> {tickets}   GET /api/articles -> {articles}
   POST /api/tickets {title,description,issueType,details,priority} -> {ticket, reasoning:{category,department,solution}|null}
   PATCH /api/tickets/<id> {status} -> {ticket}
   POST /api/tickets/<id>/comments {text} -> {ticket}
   To connect Flask: set USE_MOCK to false. */
const CONFIG = { USE_MOCK: false, API_BASE: '/api', TIMEOUT_MS: 130000 };

const Api = (() => {
  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIG.TIMEOUT_MS);
    try {
      const res = await fetch(CONFIG.API_BASE + path, {
        headers: { 'Content-Type': 'application/json' }, signal: controller.signal, ...options,
      });
      if (res.status === 401) window.dispatchEvent(new Event('auth-required'));
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.slice(0, 220) || `The server answered with error ${res.status}.`);
      }
      return await res.json();
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('The server took too long to answer.');
      if (err instanceof TypeError) throw new Error('Cannot reach the server.');
      throw err;
    } finally { clearTimeout(timer); }
  }

  // The server uses numeric ids and ontology names; this translates them for display only.
  const CATEGORY_NAMES = { NetworkTicket: 'Network', HardwareTicket: 'Hardware', SoftwareTicket: 'Software', AccountTicket: 'Account', PlatformTicket: 'University Platform' };
  const TEAM_NAMES = { NetworkTeam: 'Network Support', HardwareTeam: 'Hardware Support', SoftwareTeam: 'Software Support', AccountSupportTeam: 'Account Support', PlatformSupportTeam: 'University Platform Support' };
  const named = (map, value) => map[value] || value || null;
  const fromServer = (t) => ({
    ...t,
    id: `TK-${t.id}`,
    category: named(CATEGORY_NAMES, t.category),
    department: named(TEAM_NAMES, t.department),
    solution: t.reasoning?.solution || null,
    history: t.history || [{ at: t.createdAt, text: 'Ticket submitted' }],
  });
  const ticketPath = (id) => `/tickets/${String(id).replace(/\D/g, '')}`;
  const live = {
    listTickets: async () => (await request('/tickets')).tickets.map(fromServer),
    // built-in guides fill in while the backend has no articles of its own
    ontologyIssues: async () => (live._issues ||= request('/ontology/issues').then((r) => r.issues)),
    listArticles: async () => {
      const { articles } = await request('/articles');
      return articles.length ? articles : window.MockData.articles;
    },
    createTicket: async (data) => {
      const res = await request('/tickets', { method: 'POST', body: JSON.stringify(data) });
      const ticket = { ...fromServer(res.ticket), warning: res.warning || null };
      return { ticket, reasoning: res.reasoning && { category: ticket.category, department: ticket.department, solution: res.reasoning.solution } };
    },
    updateStatus: async (id, status) =>
      fromServer((await request(ticketPath(id), { method: 'PATCH', body: JSON.stringify({ status }) })).ticket),
    me: async () => (await request('/me')).user,
    login: async (data) => (await request('/login', { method: 'POST', body: JSON.stringify(data) })).user,
    register: async (data) => (await request('/register', { method: 'POST', body: JSON.stringify(data) })).user,
    logout: () => request('/logout', { method: 'POST' }),
    deleteTicket: (id) => request(ticketPath(id), { method: 'DELETE' }),
    clearTickets: async (statuses) => (await request('/tickets/clear', { method: 'POST', body: JSON.stringify({ statuses }) })).deleted,
    classify: async (id) => fromServer((await request(`${ticketPath(id)}/classify`, { method: 'POST' })).ticket),
    addComment: async (id, text) =>
      fromServer((await request(`${ticketPath(id)}/comments`, { method: 'POST', body: JSON.stringify({ text }) })).ticket),
  };

  /* ---------- demo implementation (browser storage, no reasoning) ---------- */
  const KEY = 'helpdesk.demo.tickets';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let memory = null;
  const load = () => {
    if (memory) return memory;
    try { memory = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage unavailable */ }
    memory = memory || structuredClone(window.MockData.tickets);
    return memory;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* ignore */ } };

  const mock = {
    async ontologyIssues() { return []; },
    async me() { return { id: 0, name: 'Student', email: 'student@university.edu', role: 'admin' }; },
    async logout() {},
    async deleteTicket(id) { const list = load(); list.splice(list.findIndex((t) => t.id === id), 1); save(); return { deleted: 1 }; },
    async clearTickets(statuses) { const list = load(); const keep = list.filter((t) => !statuses.includes(t.status)); const n = list.length - keep.length; list.splice(0, list.length, ...keep); save(); return n; },
    async addComment(id, text) {
      await wait(250);
      const ticket = load().find((t) => t.id === id);
      if (!ticket) throw new Error('Ticket not found.');
      ticket.history.push({ at: new Date().toISOString(), text: `Student: ${text}` });
      save();
      return structuredClone(ticket);
    },
    reset() { memory = null; try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
    async listTickets() { await wait(550); return structuredClone(load()); },
    async listArticles() { await wait(300); return window.MockData.articles; },
    async createTicket(data) {
      await wait(900);
      const list = load();
      const next = Math.max(1048, ...list.map((t) => Number(t.id.split('-')[1]) || 0)) + 1;
      const now = new Date().toISOString();
      const ticket = { ...data, id: `TK-${next}`, category: null, department: null, status: 'In Progress',
        createdAt: now, solution: null, history: [{ at: now, text: 'Ticket submitted (demo, not sent to the reasoner)' }] };
      list.unshift(ticket); save();
      return { ticket: structuredClone(ticket), reasoning: window.MockData.sampleReasoning, isSample: true };
    },
    async updateStatus(id, status) {
      await wait(350);
      const ticket = load().find((t) => t.id === id);
      if (!ticket) throw new Error('Ticket not found.');
      ticket.status = status;
      ticket.history.push({ at: new Date().toISOString(), text: `Marked as ${status.toLowerCase()}` });
      save();
      return structuredClone(ticket);
    },
  };

  return CONFIG.USE_MOCK ? mock : live;
})();

/* UI only: renders what the API returns. No classification happens here. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const CATEGORIES = ['Network', 'Hardware', 'Software', 'Account', 'University Platform'];
const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
const ISSUE_TYPES = ['Wi-Fi or internet', 'Laptop or hardware', 'Software or installation', 'Account or password', 'University platform or portal'];
const TITLES = { dashboard: 'Dashboard', create: 'Create Ticket', tickets: 'My Tickets', knowledge: 'Knowledge Base', cognitive: 'Cognitive Lab', settings: 'Settings', future: 'Roadmap' };

/* ---------- illustrations (inline SVG, drawn for this site, no image files) ---------- */
const SCENES = {
  support: `<rect class="screen" x="62" y="30" width="116" height="76" rx="8"/><path class="base" d="M44 112h152l-8 9H52z"/>
    <path class="soft" d="M76 48h52M76 60h70M76 72h40"/>
    <g class="float"><rect class="accent" x="146" y="14" width="62" height="40" rx="12"/><path class="accent" d="M158 52v12l13-12z"/><path class="white" d="M164 34l9 9 17-18"/></g>
    <g class="float late"><circle class="mint" cx="52" cy="46" r="17"/><path class="dark" d="M52 38v9l6 4"/></g>`,
  wifi: `<rect class="screen" x="70" y="86" width="100" height="30" rx="9"/><path class="line" d="M86 86V58M154 86V58"/>
    <circle class="mint" cx="86" cy="101" r="3.5"/><circle class="mint" cx="98" cy="101" r="3.5"/><path class="soft" d="M122 101h34"/>
    <g class="float"><path class="wave" d="M92 52a40 40 0 0 1 56 0"/><path class="wave" d="M103 64a24 24 0 0 1 34 0"/><circle class="accent" cx="120" cy="75" r="6"/></g>`,
  laptop: `<rect class="screen" x="66" y="34" width="108" height="72" rx="8"/><path class="base" d="M48 112h144l-8 9H56z"/>
    <rect class="line" x="92" y="58" width="50" height="24" rx="5"/><path class="line" d="M147 65v10"/><rect class="mint" x="97" y="63" width="13" height="14" rx="2"/>
    <g class="float"><circle class="accent" cx="178" cy="40" r="20"/><path class="white" d="M172 48l11-11a7 7 0 0 0-1-10l-4 5-5-5 4-4"/></g>`,
  app: `<rect class="screen" x="56" y="28" width="128" height="90" rx="10"/><path class="soft" d="M56 48h128"/>
    <circle class="mint" cx="68" cy="38" r="3"/><circle class="accent" cx="79" cy="38" r="3"/>
    <path class="wave" d="M90 68l-14 14 14 14M126 68l14 14-14 14M114 64l-12 36"/>
    <g class="float"><circle class="accent" cx="182" cy="104" r="20"/><path class="white" d="M182 93v20m-8-8l8 8 8-8"/></g>`,
  key: `<path class="screen" d="M120 20l48 18v32c0 28-20 44-48 56-28-12-48-28-48-56V38z"/>
    <rect class="accent" x="100" y="66" width="40" height="32" rx="7"/><path class="line" d="M108 66v-9a12 12 0 0 1 24 0v9"/><path class="white" d="M120 78v9"/>
    <g class="float"><circle class="mint" cx="176" cy="44" r="12"/><path class="line" d="M176 56v34m0-12h10m-10 12h8"/></g>`,
  portal: `<rect class="screen" x="54" y="44" width="132" height="76" rx="10"/><path class="soft" d="M70 66h44M70 80h100M70 94h76"/>
    <g class="float"><path class="accent" d="M120 12l50 20-50 20-50-20z"/><path class="line" d="M92 42v18c14 12 42 12 56 0V42M170 32v24"/><circle class="mint" cx="170" cy="60" r="5"/></g>`,
};
const art = (name) => `<svg class="art" viewBox="0 0 240 140" aria-hidden="true">
  <ellipse class="glowspot" cx="120" cy="72" rx="116" ry="68"/><ellipse class="floor" cx="120" cy="126" rx="84" ry="7"/>
  <circle class="speck" cx="30" cy="96" r="3"/><circle class="speck" cx="212" cy="76" r="2.5"/><circle class="speck" cx="42" cy="24" r="2"/>${SCENES[name]}</svg>`;
const CATEGORY_ART = { Network: 'wifi', Hardware: 'laptop', Software: 'app', Account: 'key', 'University Platform': 'portal' };

/* ---------- preferences ---------- */
const DEFAULTS = { name: 'Student', email: 'student@university.edu', studentId: '', faculty: 'Computer Science',
  compact: false, motion: '', toasts: true, collapsed: false };
const prefs = { ...DEFAULTS };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('helpdesk.prefs'))); } catch { /* ignore */ }

function savePrefs() {
  try { localStorage.setItem('helpdesk.prefs', JSON.stringify(prefs)); } catch { /* ignore */ }
  applyPrefs();
}
function applyPrefs() {
  document.body.classList.toggle('compact', prefs.compact);
  document.body.classList.toggle('collapsed', prefs.collapsed);
  $('#collapseBtn').setAttribute('aria-pressed', prefs.collapsed);
  const initials = prefs.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'S';
  $$('[data-initials]').forEach((el) => { el.textContent = initials; });
  $$('[data-name]').forEach((el) => { el.textContent = prefs.name; });
  $$('[data-faculty]').forEach((el) => { el.textContent = isAdmin() && !CONFIG.USE_MOCK ? 'Support staff' : prefs.faculty; });
}

/* ---------- data ---------- */
let tickets = null, articles = null;
async function loadData(force) {
  if (!force && tickets && articles) return;
  [tickets, articles] = await Promise.all([Api.listTickets(), Api.listArticles()]);
  renderNotifications();
}

/* ---------- components ---------- */
function toast(message, type = 'success') {
  if (type === 'success' && !prefs.toasts) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span>${esc(message)}</span>
    <button type="button" aria-label="Dismiss">${icon('x')}</button>`;
  const close = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 250); };
  $('button', el).onclick = close;
  $('#toasts').append(el);
  setTimeout(close, type === 'error' ? 7000 : 4000);
}

const badge = (status) => `<span class="badge ${esc(status).toLowerCase().replace(/ /g, '-')}">${esc(status)}</span>`;
let me = null;
const isAdmin = () => me?.role === 'admin';
const unassigned = '<span class="muted">Awaiting analysis</span>';

const CAT_COLOR = { Network: '#38bdf8', Hardware: '#f5a524', Software: '#a78bfa', Account: '#34d399', 'University Platform': '#f472b6' };
const agoTxt = (d) => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const CM_SHORT = (x) => (/platform/i.test(x) ? 'Platform' : x);
const STEP_OF = { Open: 1, 'In Progress': 2, Resolved: 3, Closed: 3 };
function ticketTable(list) {
  if (!list.length) return `<div class="empty">${icon('inbox')}<h3>No tickets match</h3><p>Change the search or filters, or create a new ticket.</p><a class="btn" href="#/create">Create New Ticket</a></div>`;
  return `<div class="tcards" role="list">
    ${list.map((t) => `<article class="tcard" role="listitem" data-ticket="${esc(t.id)}" style="--c:${CAT_COLOR[t.category] || '#7f93b3'}">
      <i class="tc-ic">${icon(CATEGORY_ART[t.category] || 'inbox')}</i>
      <div class="tc-main"><div class="tc-top"><span class="tc-id">${esc(t.id)}</span><span class="tc-prio ${esc(t.priority).toLowerCase()}"><i></i>${esc(t.priority)}</span></div>
        <button type="button" class="linklike tc-title">${esc(t.title)}</button>
        <div class="tc-meta"><b>${t.category ? esc(t.category) : 'Awaiting analysis'}</b><span>${t.department ? esc(t.department) : ''}</span><span>${fmtDate(t.createdAt)}</span></div></div>
      <div class="tc-more"><div><div><h5>Last update</h5><p>${esc(t.history?.at(-1)?.text || 'Ticket submitted')} \u00b7 ${agoTxt(t.history?.at(-1)?.at || t.createdAt)}</p></div>
        <div><h5>${t.solution ? 'Suggested fix' : 'Description'}</h5>${t.solution?.steps?.length ? `<ol>${t.solution.steps.slice(0, 2).map((s) => `<li>${esc(stepText(s))}</li>`).join('')}</ol>` : `<p>${esc(t.solution?.summary || (typeof t.solution === 'string' ? t.solution : '') || t.description || 'No details yet')}</p>`}</div></div></div>
      <div class="tc-side">${badge(t.status)}<span class="tc-prog" aria-label="Step ${STEP_OF[t.status] || 1} of 3">${[1, 2, 3].map((n) => `<i class="${n <= (STEP_OF[t.status] || 1) ? 'on' : ''}"></i>`).join('')}</span></div>
    </article>`).join('')}
  </div>`;
}

/* The signature element: the route a report takes through the knowledge system. */
function inferencePath(values = {}, state = 'idle') {
  const nodes = [['Your report', values.report || 'What went wrong'], ['Issue category', values.category || 'Inferred'],
    ['Department', values.department || 'Who handles it'], ['Solution', values.solution || 'What to try']];
  return `<ol class="path ${state}" aria-label="How a report is routed">
    ${nodes.map(([label, value], i) => `<li style="--i:${i}"><span class="node"></span><strong>${label}</strong><span>${esc(value)}</span></li>`).join('')}</ol>`;
}

const stepText = (x) => (typeof x === 'string' ? x : x.step);
const owlTag = (id) => `<code class="owl-id" title="Individual in the ontology">${esc(id)}</code>`;
const stepHtml = (x) => typeof x === 'string' ? esc(x) : `<strong>${esc(x.label)}</strong> ${esc(x.step)} ${owlTag(x.id)}`;
const fromOntology = (steps) => steps?.some((x) => typeof x !== 'string');
const solutionHtml = (s) => !s ? '' : typeof s === 'string' ? `<p>${esc(s)}</p>` :
  `<p>${esc(s.summary)}</p>${s.steps?.length ? `<ol class="steps">${s.steps.map((x) => `<li>${stepHtml(x)}</li>`).join('')}</ol>` : ''}${fromOntology(s.steps) ? `<p class="owl-source">${icon('book')}<span>Inferred by HermiT from the ontology: <b>hasIssueType</b> then <b>resolvedBy</b> gives <b>suggestsSolution</b></span></p>` : ''}`;

function openTicket(id) {
  const t = tickets.find((x) => x.id === id);
  if (!t) return;
  const d = $('#drawer');
  d.innerHTML = `<div class="drawer-head"><span class="muted">${esc(t.id)}</span><button class="icon-btn" data-close type="button" aria-label="Close">${icon('x')}</button></div>
    <h2 id="drawerTitle">${esc(t.title)}</h2>
    <p>${badge(t.status)} <button type="button" class="chip" data-copy="${esc(t.id)}">Copy ticket ID</button></p>
    ${isAdmin() ? `<form class="status-form" data-id="${esc(t.id)}"><label>Change status<select name="status">${STATUSES.map((st) => `<option ${st === t.status ? 'selected' : ''}>${st}</option>`).join('')}</select></label><button class="btn" type="submit">Update status</button></form>` : ''}
    ${progress(t)}
    <p class="muted">${esc(t.description)}</p>
    <dl class="facts"><div><dt>Category</dt><dd>${t.category ? esc(t.category) : unassigned}</dd></div>
      <div><dt>Department</dt><dd>${t.department ? esc(t.department) : unassigned}</dd></div>
      ${isAdmin() && t.owner ? `<div><dt>Submitted by</dt><dd>${esc(t.owner)}</dd></div>` : ''}<div><dt>Priority</dt><dd>${esc(t.priority)}</dd></div><div><dt>Submitted</dt><dd>${fmtDate(t.createdAt)}</dd></div></dl>
    ${t.solution ? `<h3>Suggested solution</h3>${solutionHtml(t.solution)}` : ''}
    ${!t.category && !CONFIG.USE_MOCK && t.issueType ? `<button class="btn ghost" type="button" data-classify="${esc(t.id)}">Classify with the reasoner</button>` : ''}
    <h3>History</h3>
    <ol class="history">${(t.history || []).map((h) => `<li><span>${esc(h.text)}</span><time>${fmtTime(h.at)}</time></li>`).join('')}</ol>
    <form class="comment" data-id="${esc(t.id)}"><input name="text" maxlength="300" aria-label="Add a comment" placeholder="${isAdmin() ? 'Reply to the student' : 'Add a comment or more details'}" required><button class="btn" type="submit">Send</button></form>
    <button class="btn ghost danger" type="button" data-delete="${esc(t.id)}">${icon('x')}Delete ticket</button>`;
  if (!d.open) d.showModal();
}

async function resolveTicket(button) {
  button.disabled = true;
  try {
    const updated = await Api.updateStatus(button.dataset.resolve, 'Resolved');
    tickets = tickets.map((t) => (t.id === updated.id ? updated : t));
    toast(`${updated.id} marked as resolved`);
    celebrate(button); window.dispatchEvent(new CustomEvent('smartit:resolved', { detail: updated }));
    renderNotifications();
    const reopen = $('#drawer').open;
    if (currentRoute !== 'create') await render();
    if (reopen) openTicket(updated.id);
    if (currentRoute !== 'create') return;
    button.innerHTML = `${icon('check')}Resolved`; $('#resultStatus').innerHTML = badge('Resolved');
  } catch (err) { button.disabled = false; toast(err.message, 'error'); }
}

/* ---------- views ---------- */
const skeleton = () => `<div aria-busy="true" aria-label="Loading"><div class="sk sk-hero"></div><div class="stats">${'<div class="sk sk-card"></div>'.repeat(4)}</div><div class="sk sk-table"></div></div>`;

/* ---------- Cognitive Lab: data call and chart helpers (plain SVG/HTML, no libraries) ---------- */
const COG_COLORS = { Network: '#3478f6', Hardware: '#B9E8FF', Software: '#00D5FF', Account: '#42c7a5', 'University Platform': '#f07178' };
const pct = (v) => `${(v * 100).toFixed(1)}%`;
async function cog(path, body) {
  const res = await fetch(`${CONFIG.API_BASE}/cognitive/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) window.dispatchEvent(new Event('auth-required'));
  if (!res.ok) throw new Error(data.error || `The server answered with error ${res.status}.`);
  return data;
}

function cogResult(r) {
  const cats = Object.keys(r.probabilities.ensemble);
  const col = COG_COLORS[r.category];
  const ag = r.agreement;
  const nb = r.naive_bayes;
  const maxEv = Math.max(...nb.table.map((t) => Math.abs(t.evidence)), 0.1);
  const eus = r.decision.options, euMax = Math.max(...eus.map((o) => Math.abs(o.eu)), 1);
  const mem = r.memory;
  return `
  <section class="panel cog-verdict" style="--c:${col}">
    <div><small class="muted">Predicted category</small><h2>${esc(r.category)}</h2></div>
    <div><small class="muted">Confidence</small><h2>${pct(r.confidence)}</h2></div>
    <div><small class="muted">Uncertainty (entropy)</small><h2>${r.entropy_bits} bits</h2></div>
    <div><small class="muted">Decision</small><h2>${esc(r.decision.label)}</h2></div>
    ${ag ? `<p class="cog-note ${ag.agree ? 'ok' : 'bad'}">${ag.agree ? `You chose <b>${esc(ag.selected)}</b>. The text agrees, so the ontology reasoner gets a consistent input.` : `You chose <b>${esc(ag.selected)}</b> but the text looks like <b>${esc(ag.predicted)}</b>. Check the issue type before sending.`}</p>` : ''}
  </section>
  <div class="cog-grid">
    <section class="panel"><div class="panel-head"><h2>1. Probability of each category</h2></div>
      <p class="muted cog-cap">Three models vote. Bars show P(category | text).</p>
      ${cats.map((c) => `<div class="cog-group"><span>${esc(c)}</span>${[['Naive Bayes', 'naive_bayes'], ['kNN cosine', 'knn_cosine'], ['Ensemble', 'ensemble']].map(([n, k]) =>
        `<div class="cog-bar" title="${n}: ${pct(r.probabilities[k][c])}"><i style="width:${Math.max(r.probabilities[k][c] * 100, 1)}%;background:${COG_COLORS[c]};opacity:${k === 'ensemble' ? 1 : k === 'naive_bayes' ? .65 : .4}"></i><em>${n} ${pct(r.probabilities[k][c])}</em></div>`).join('')}</div>`).join('')}</section>
    <section class="panel"><div class="panel-head"><h2>2. Why: word evidence (explainable)</h2></div>
      <p class="muted cog-cap">ln P(word|${esc(nb.top)}) − ln P(word|${esc(nb.runner_up)}). Right pushes toward ${esc(nb.top)}.</p>
      ${nb.table.slice(0, 8).map((t) => `<div class="cog-div"><span>${esc(t.word)}</span><div><i class="${t.evidence >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(t.evidence) / maxEv * 50}%;${t.evidence >= 0 ? 'left:50%' : `right:50%`}"></i></div><em>${t.evidence > 0 ? '+' : ''}${t.evidence}</em></div>`).join('')}
      <p class="muted cog-cap">Attention (tf-idf weight): ${Object.entries(r.attention).map(([w, v]) => `<span class="chip static">${esc(w)} ${pct(v)}</span>`).join(' ')}</p></section>
    <section class="panel wide"><div class="panel-head"><h2>3. Search in the troubleshooting graph</h2>
      <div class="chips"><button class="chip" data-algo="bfs" aria-pressed="true">BFS</button><button class="chip" data-algo="dfs" aria-pressed="false">DFS</button></div></div>
      <p class="muted cog-cap">Start: <b>${esc(r.search.start)}</b>. Numbers show the order of expansion; the thick path is the answer. ${r.search.better === 'BFS' ? 'BFS found a shorter path than DFS.' : r.search.better === 'equal' ? 'Both found the same length.' : 'DFS was shorter here.'}</p>
      <div id="cogGraph"></div></section>
    <section class="panel"><div class="panel-head"><h2>4. Memory: ACT-R recall</h2></div>
      <p class="muted cog-cap">A = base-level (recency and use) + spreading from your words + category context.</p>
      <table class="cog-table"><thead><tr><th>Guide</th><th>B</th><th>Spread</th><th>A</th><th>P</th><th></th></tr></thead><tbody>${mem.items.map((m) =>
        `<tr><td>${esc(m.title)}</td><td>${m.base}</td><td>${m.spread}</td><td><b>${m.activation}</b></td><td>${pct(m.probability)}</td><td><button class="chip" data-helped="${m.id}">Helped</button></td></tr>`).join('')}</tbody></table>
      ${decayChart(mem)}</section>
    <section class="panel"><div class="panel-head"><h2>5. Decision: expected utility</h2></div>
      <p class="muted cog-cap">EU = p·U(correct) + (1−p)·U(wrong). Priority ${esc(r.decision.priority)} multiplies the cost of a wrong automatic route by ${r.decision.factor}.</p>
      ${eus.map((o) => `<div class="cog-div ${o.action === r.decision.best ? 'best' : ''}"><span>${esc(o.label)}</span><div><i class="${o.eu >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(o.eu) / euMax * 50}%;${o.eu >= 0 ? 'left:50%' : 'right:50%'}"></i></div><em>${o.eu}</em></div><p class="cog-calc">${esc(o.calc)}</p>`).join('')}</section>
    <section class="panel wide"><div class="panel-head"><h2>Show the math</h2></div>
      <p class="muted cog-cap">${esc(nb.formula)}. Laplace smoothing α = 1.</p>
      <div class="cog-scroll"><table class="cog-table"><thead><tr><th>Term</th>${cats.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
        <tr><td>ln P(class)</td>${cats.map((c) => `<td>${nb.log_prior[c]}</td>`).join('')}</tr>
        ${nb.table.map((t) => `<tr><td>ln P("${esc(t.word)}"|class)</td>${cats.map((c) => `<td>${t.loglik[c]}</td>`).join('')}</tr>`).join('')}
        <tr class="sum"><td>Score (sum)</td>${cats.map((c) => `<td><b>${nb.log_score[c]}</b></td>`).join('')}</tr>
        <tr class="sum"><td>Posterior (softmax)</td>${cats.map((c) => `<td><b>${pct(nb.posterior[c])}</b></td>`).join('')}</tr></tbody></table></div>
      <h3 class="cog-sub">Nearest tickets (cosine similarity on tf-idf)</h3>
      <ol class="cog-nn">${r.neighbours.map((n) => `<li><span class="chip static" style="border-color:${COG_COLORS[n.label]}">${esc(n.label)}</span> ${esc(n.text)} <em>sim ${n.similarity}</em></li>`).join('')}</ol></section>
  </div>`;
}

function decayChart(mem) {
  const W = 360, H = 150, L = 34, B = 22, xs = mem.hours;
  const all = mem.items.flatMap((m) => m.decay), lo = Math.min(...all), hi = Math.max(...all);
  const X = (i) => L + i * (W - L - 8) / (xs.length - 1), Y = (v) => 8 + (hi - v) / ((hi - lo) || 1) * (H - B - 8);
  return `<svg viewBox="0 0 ${W} ${H}" class="cog-svg" role="img" aria-label="Base-level activation decays with time">
    ${xs.map((x, i) => `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${x}h</text>`).join('')}
    <text x="2" y="14">${hi.toFixed(1)}</text><text x="2" y="${H - B}">${lo.toFixed(1)}</text>
    ${mem.items.map((m, k) => `<polyline fill="none" stroke="${['#3478f6', '#42c7a5', '#B9E8FF', '#00D5FF', '#f07178'][k]}" stroke-width="2" points="${m.decay.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}"><title>${esc(m.title)}</title></polyline>`).join('')}</svg>
    <p class="muted cog-cap">Base-level B if you do not read each guide again (colors follow table order).</p>`;
}

function cogGraph(s, name) {
  const run = s[name], nodes = Object.fromEntries(s.graph.nodes.map((n) => [n.id, n]));
  const adj = {}; s.graph.edges.forEach(([a, b]) => (adj[a] ||= []).push(b));
  const depth = { [s.start]: 0 }, q = [s.start];
  while (q.length) { const n = q.shift(); (adj[n] || []).forEach((m) => { if (!(m in depth)) { depth[m] = depth[n] + 1; q.push(m); } }); }
  const layers = {}; Object.keys(depth).forEach((n) => (layers[depth[n]] ||= []).push(n));
  const nl = Math.max(...Object.keys(layers)) + 1, rows = Math.max(...Object.values(layers).map((l) => l.length));
  const W = 640, H = Math.max(150, rows * 74 + 30), pos = {};
  Object.entries(layers).forEach(([d, l]) => l.forEach((n, i) => { pos[n] = [60 + d * ((W - 120) / Math.max(nl - 1, 1)), (H / (l.length + 1)) * (i + 1)]; }));
  const onPath = new Set(run.path), edgeOn = new Set(run.path.slice(1).map((n, i) => `${run.path[i]}>${n}`));
  const order = Object.fromEntries(run.expanded.map((n, i) => [n, i + 1]));
  const fill = { symptom: '#B9E8FF', cause: '#00D5FF', fix: '#42c7a5' };
  const edges = s.graph.edges.filter(([a, b]) => a in pos && b in pos).map(([a, b]) => `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" class="${edgeOn.has(`${a}>${b}`) ? 'on' : ''}"/>`).join('');
  const dots = Object.keys(pos).map((n) => `<g class="gn ${onPath.has(n) ? 'on' : ''} ${order[n] ? 'seen' : ''}" style="--d:${(order[n] || 0) * .18}s" transform="translate(${pos[n]})"><circle r="15" fill="${fill[nodes[n].type]}"/>${order[n] ? `<text y="4" text-anchor="middle" class="num">${order[n]}</text>` : ''}<text y="31" text-anchor="middle" class="lab">${esc(nodes[n].label.length > 22 ? nodes[n].label.slice(0, 21) + '…' : nodes[n].label)}</text></g>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="cog-svg cog-graph" role="img" aria-label="${name.toUpperCase()} search over the troubleshooting graph">${edges}${dots}</svg>
    <div class="cog-stats"><span>${name.toUpperCase()} expanded <b>${run.expanded_count}</b> nodes</span><span>path length <b>${run.steps}</b> steps</span><span>other algorithm: ${s[name === 'bfs' ? 'dfs' : 'bfs'].expanded_count} nodes, ${s[name === 'bfs' ? 'dfs' : 'bfs'].steps} steps</span>
    <span class="cog-key"><i style="background:#B9E8FF"></i>symptom <i style="background:#00D5FF"></i>cause <i style="background:#42c7a5"></i>fix</span></div>
    <ol class="cog-path">${run.path.map((n) => `<li>${esc(nodes[n].label)}</li>`).join('')}</ol>`;
}

function cogEvaluation(ev) {
  const names = Object.keys(ev.models);
  return `<section class="panel"><div class="panel-head"><h2>Evaluation of the algorithms</h2></div>
    <p class="muted cog-cap">${ev.n_train} training and ${ev.n_test} test tickets (stratified split), plus 5-fold cross-validation and 12 unseen hand-written tickets.</p>
    <div class="cog-grid">
      <div>${[['accuracy', 'Accuracy'], ['macro_f1', 'Macro F1'], ['cv_mean', '5-fold CV'], ['unseen_accuracy', 'Unseen set']].map(([k, label]) => `<h3 class="cog-sub">${label}</h3>${names.map((n) =>
        `<div class="cog-bar"><i style="width:${ev.models[n][k] * 100}%;background:#3478f6"></i><em>${esc(n)} ${pct(ev.models[n][k])}</em></div>`).join('')}`).join('')}
        <p class="muted cog-cap">Speed per ticket: ${names.map((n) => `${esc(n)} ${ev.models[n].ms_per_ticket} ms`).join(', ')}.</p></div>
      <div><div class="chips">${names.map((n, i) => `<button class="chip" data-cm="${esc(n)}" aria-pressed="${i === 0}">${esc(n)}</button>`).join('')}</div><div id="cogCm"></div></div></div></section>`;
}

function cogMatrix(ev, name) {
  const m = ev.models[name], c = ev.classes;
  return `<div class="cog-cm" style="--n:${c.length}"><span></span>${c.map((x) => `<b title="${esc(x)}">${esc(CM_SHORT(x))}</b>`).join('')}
    ${m.confusion.map((row, i) => { const s = row.reduce((a, b) => a + b, 0) || 1; return `<b title="${esc(c[i])}">${esc(CM_SHORT(c[i]))}</b>${row.map((v, j) => `<i style="--a:${v / s}" class="${i === j ? 'diag' : ''}">${v}</i>`).join('')}`; }).join('')}</div>
    <p class="muted cog-cap">Rows: true category. Columns: predicted. Accuracy ${pct(m.accuracy)}, macro F1 ${pct(m.macro_f1)}.</p>`;
}


/* smooth sparkline from a short numeric series (real ticket counts) */
function sparkline(data) {
  const W = 300, H = 56, max = Math.max(1, ...data), min = Math.min(...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - 8 - ((v - min) / (max - min || 1)) * (H - 20)]);
  const d = pts.reduce((acc, [x, y], i) => { if (!i) return `M${x},${y}`; const [px, py] = pts[i - 1], cx = (px + x) / 2; return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`; }, '');
  const id = `sp${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="sparkl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${W},${H} L0,${H}Z" fill="url(#${id})" style="color:var(--c)"/><path d="${d}" fill="none" stroke="var(--c)" stroke-width="2.5"/></svg>`;
}
/* a calm heartbeat line drawn twice so it can scroll seamlessly */
function pulsePath() {
  let d = 'M0,40';
  for (let k = 0; k < 4; k++) { const o = k * 100; d += ` L${o + 30},40 L${o + 38},30 L${o + 44},52 L${o + 52},14 L${o + 60},46 L${o + 66},40 L${o + 100},40`; }
  return d;
}
function openSupport() {
  const d = $('#drawer');
  d.innerHTML = `<div class="drawer-head"><h2 id="drawerTitle">Live Support</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('x')}</button></div>
    <p class="muted">Choose how you want help. Smart IT routes every report to the right department.</p>
    <div class="support-list">
      <a href="#/create" data-close>Report a new problem ${icon('chevron')}</a>
      <a href="#/tickets" data-close>Follow up on my tickets ${icon('chevron')}</a>
      <a href="#/knowledge" data-close>Browse quick fixes ${icon('chevron')}</a>
    </div>`;
  d.showModal();
  window.SmartBot?.gesture?.('Wave');
}

const views = {
  dashboard(el) {
    const day = 864e5, now = Date.now();
    const pending = (t) => t.status === 'Open' || t.status === 'In Progress';
    const resolved = (t) => t.status === 'Resolved' || t.status === 'Closed';
    const week = (f) => tickets.filter((t) => f(t) && now - new Date(t.createdAt) < 7 * day).length;
    const lastWeek = (f) => tickets.filter((t) => { const a = now - new Date(t.createdAt); return f(t) && a >= 7 * day && a < 14 * day; }).length;
    // 14-day series built from the real ticket dates
    const series = (f) => Array.from({ length: 14 }, (_, i) => tickets.filter((t) => f(t) && Math.floor((now - new Date(t.createdAt)) / day) === 13 - i).length);
    const cumulative = (arr) => arr.reduce((acc, v, i) => (acc.push(v + (acc[i - 1] || 0)), acc), []);
    const stats = [['t-total', 'ticket', 'Total Tickets', tickets.length, cumulative(series(() => true)), week(() => true) - lastWeek(() => true), week(() => true)],
      ['t-res', 'check', 'Resolved', tickets.filter(resolved).length, cumulative(series(resolved)), week(resolved) - lastWeek(resolved), week(resolved)],
      ['t-pend', 'clock', 'Pending', tickets.filter(pending).length, cumulative(series(pending)), week(pending) - lastWeek(pending), week(pending)]];
    const tone = (s) => (s === 'Open' ? 'st-open' : s === 'In Progress' ? 'st-progress' : resolved({ status: s }) ? 'st-resolved' : 'st-other');
    const ago = (d) => { const m = Math.max(1, Math.round((now - new Date(d)) / 6e4)); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
    const recent = [...tickets].sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt)).slice(0, 4);
    const first = esc(prefs.name.trim().split(/\s+/)[0] || 'there');
    const deco = (d = 0) => `<span class="led" style="--d:${d}s"></span><span class="corner tl"></span><span class="corner br"></span>`;
    el.innerHTML = `<div class="dash">
      <section class="glass dash-left" aria-label="Welcome">${deco(0)}
        <span class="ai-chip"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>AI Assistant Online</span>
        <h1>Welcome back,<br><span class="grad">${first}</span></h1>
        <p class="sub">I am your Smart IT Assistant. How can I help you today?</p>
        <form class="ask" id="askForm" role="search"><input id="askInput" name="q" maxlength="100" autocomplete="off" placeholder="Describe your issue..." aria-label="Describe your problem">
          <button type="button" class="mic-lang" id="askLang" data-quiet>EN</button><button type="button" class="mic" id="askMic" data-quiet aria-pressed="false" aria-label="Speak your problem" title="Speak your problem">${icon('mic')}</button>
          <button type="submit" aria-label="Start a ticket">${icon('arrow')}</button></form>
        <div class="ask-chips" role="group" aria-label="Example problems">${['Wi-Fi keeps dropping', 'Forgot my password', 'Printer not working'].map((q) => `<button type="button" data-ask="${q}">${q}</button>`).join('')}</div>
        <div class="actions3">
          <a class="act" style="--ac:#38bdf8" href="#/create" data-line="Tell me what went wrong and I will route it.">${icon('ticket')}<span>Create New Ticket</span><small>Report a problem</small></a>
          <a class="act" style="--ac:#a78bfa" href="#/knowledge" data-line="Want to try a quick fix first?">${icon('book')}<span>Knowledge Base</span><small>Fix it yourself</small></a>
          <button class="act" style="--ac:#34d399" type="button" id="supportBtn" data-line="I am here. Pick what you need.">${icon('headset')}<span>Live Support</span><small>Talk to a person</small></button>
        </div>
      </section>
      <div class="dash-center" aria-hidden="true"></div>
      <div class="dash-right">
        <section class="glass dash-card recent" aria-label="Recent tickets">${deco(1.5)}
          <header><h2>Recent Tickets</h2><a href="#/tickets">View All ${icon('arrow')}</a></header>
          ${recent.length ? `<ul>${recent.map((t) => `<li><button type="button" data-open="${esc(t.id)}" class="${tone(t.status)}" style="--cc:${CAT_COLOR[t.category] || '#7f93b3'}">
            <span class="sdot"></span><span class="t" title="${esc(t.title)}">${esc(t.title)}</span><span class="spill">${esc(t.status)}</span><span class="meta">${esc(t.id)} · <b class="mcat">${esc(t.category || 'Awaiting analysis')}</b></span><span class="ago">${ago(t.createdAt)}</span></button></li>`).join('')}</ul>`
            : `<p class="muted">No tickets yet. <a href="#/create">Create your first one</a>.</p>`}
        </section>
        <section class="glass dash-card status" aria-label="System status">${deco(3)}
          <header><h2>System Status</h2></header>
          <div class="ok"><span class="chk">${icon('check')}</span><div><strong data-sys="head">Checking services…</strong><small data-sys="sub">Contacting the help desk server</small></div></div>
          <dl class="sys-rows"><div><dt>Response</dt><dd data-sys="ms">…</dd></div><div><dt>Open tickets</dt><dd data-sys="open">…</dd></div><div><dt>Last check</dt><dd data-sys="at">…</dd></div></dl>
          <span class="pulse-line" aria-hidden="true"><svg viewBox="0 0 400 64" preserveAspectRatio="none"><defs><linearGradient id="pl" x1="0" x2="1"><stop offset="0" stop-color="#22e39b" stop-opacity=".2"/><stop offset=".5" stop-color="#22e39b"/><stop offset="1" stop-color="#22e39b" stop-opacity=".2"/></linearGradient></defs>
            <path d="${pulsePath()}" fill="none" stroke="url(#pl)" stroke-width="2.5"/></svg></span>
        </section>
      </div>
      <section class="glass dash-stats" aria-label="Ticket statistics">${deco(4.5)}${stats.map(([cls, ic, label, n, data, wk, nw]) => `
        <article class="stat2 ${cls}"><i class="edge" aria-hidden="true"></i><span class="ic">${icon(ic)}</span><strong data-count="${n}">0</strong><span class="lbl">${label}</span>
          <span class="trend">${wk > 0 ? `<span class="delta up">\u2191 ${wk}</span><span class="vs">vs last week</span>` : `<span class="delta flat">${nw}</span><span class="vs">new this week</span>`}</span>${sparkline(data)}</article>`).join('')}
      </section>
      <section class="glass dash-tag ai-core" aria-label="AI core, live">${deco(6)}
        <header><h2>AI Core</h2><span class="live"><i></i>LIVE</span></header>
        <canvas class="ai-graph" aria-hidden="true"></canvas>
        <p class="ai-feed" aria-live="off"><span class="k">Ready</span><span class="v">Waiting for the next ticket</span></p>
        <p class="ai-tag">Smart Support · Faster Solutions · Better Experience</p></section>
    </div>`;
    $$('[data-count]', el).forEach(countUp);
    aiCore($('.ai-core', el), tickets || []);
    sysStatus($('.dash-card.status', el));
    // the edge light needs each card's size (CSS keyframes cannot read it)
    const sizeStats = () => $$('.stat2', el).forEach((c) => { c.style.setProperty('--w', `${c.offsetWidth}px`); c.style.setProperty('--h', `${c.offsetHeight}px`); });
    sizeStats(); new ResizeObserver(sizeStats).observe($('.dash-stats', el));
    const statsBox = $('.dash-stats', el), cards = $$('.stat2', el);
    statsBox.addEventListener('pointermove', (e) => cards.forEach((c) => {
      const r = c.getBoundingClientRect(), dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      c.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`); c.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
      c.style.setProperty('--near', Math.max(0, 1 - Math.hypot(dx, dy) / 160).toFixed(3));
    }), { passive: true });
    statsBox.addEventListener('pointerleave', () => cards.forEach((c) => c.style.setProperty('--near', 0)));
    $$('[data-ask]', el).forEach((b) => { b.onclick = () => { const i = $('#askInput', el); i.value = b.dataset.ask; i.focus(); i.dispatchEvent(new Event('input', { bubbles: true })); }; });
    $('#askForm', el).onsubmit = (e) => { e.preventDefault(); const q = $('#askInput', el).value.trim(); location.hash = q ? `#/create?q=${encodeURIComponent(q)}` : '#/create'; };
    voiceAsk(el);
    $$('[data-open]', el).forEach((b) => { b.onclick = () => openTicket(b.dataset.open); });
    $('#supportBtn', el).onclick = openSupport;
  },

  create(el, params) {
    const preset = ISSUE_TYPES[params.get('type')] || '';
    const q = (params.get('q') || '').slice(0, 100), said = (params.get('d') || '').slice(0, 1000);
    el.innerHTML = `
      <div class="create">
        <header class="intro with-art"><div><h1>Tell us what went wrong</h1><p class="muted">The knowledge system works out the category and the department, so you do not have to.</p></div>${art('support')}</header>
        <form class="panel form" id="ticketForm" novalidate>
          <label>Ticket title<input name="title" maxlength="100" required placeholder="For example: Wi-Fi drops in the library" value="${esc(q)}"></label>
          <label>Issue description<textarea name="description" rows="5" maxlength="1000" required placeholder="What happened, when it started, and any error message you saw">${esc(said)}</textarea><small class="counter" aria-live="off">0 / 1000</small></label>
          <div class="row">
            <label>Issue type<select name="issueType"><option value="">Not sure</option>${ISSUE_TYPES.map((t) => `<option ${t === preset ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
            <label><span>Device or location <span class="muted">(optional)</span></span><input name="details" maxlength="120" placeholder="Windows laptop, Building B"></label>
          </div>
          <label class="owl-issue"><span>The exact problem <span class="muted">(from the ontology)</span></span><select name="issueId" disabled><option value="">Choose an issue type first</option></select></label>
          <fieldset><legend>Priority</legend><div class="segmented">${['Low', 'Medium', 'High', 'Critical'].map((p) => `<label class="${p.toLowerCase()}"><input type="radio" name="priority" value="${p}" ${p === 'Medium' ? 'checked' : ''}><span>${p}</span></label>`).join('')}</div></fieldset>
          <div class="form-foot"><button class="btn" type="submit">Submit Ticket</button></div>
        </form>
        <div id="stage" aria-live="polite"></div>
        <aside class="panel tips" id="tips"><h2>Report strength</h2><div class="strength"><span></span></div><ul>
          <li data-check="title">A short, clear title</li><li data-check="description">At least 15 characters of description</li>
          <li data-check="issueType">An issue type (optional)</li><li data-check="details">Your device or location (optional)</li></ul></aside>
      </div>`;
    const form = $('#ticketForm', el);
    form.description.oninput = () => { $('.counter', form).textContent = `${form.description.value.length} / 1000`; };
    if (said) form.description.oninput();
    form.oninput = (e) => { e.target.removeAttribute('aria-invalid'); $('.field-error', e.target.parentElement)?.remove(); };
    form.onsubmit = submitTicket;
    const TILE_ICONS = ['wifi', 'laptop', 'app', 'key', 'portal'];
    form.querySelector('.row').insertAdjacentHTML('beforebegin', `<div class="type-tiles" role="group" aria-label="Issue type">${ISSUE_TYPES.map((t, i) =>
      `<button type="button" class="type-tile" data-type="${esc(t)}" aria-pressed="${t === preset}">${icon(TILE_ICONS[i])}<span>${esc(t)}</span></button>`).join('')}</div>`);
    const syncTiles = () => $$('.type-tile', form).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === form.issueType.value)));
    $$('.type-tile', form).forEach((b) => { b.onclick = () => { form.issueType.value = form.issueType.value === b.dataset.type ? '' : b.dataset.type; form.issueType.dispatchEvent(new Event('input', { bubbles: true })); syncTiles(); }; });
    form.issueType.addEventListener('change', syncTiles);
    const fillIssues = async () => {
      const sel = form.issueId, type = form.issueType.value;
      const issues = type ? (await Api.ontologyIssues().catch(() => [])).filter((i) => i.issueType === type) : [];
      if (form.issueType.value !== type) return;
      sel.innerHTML = !type ? '<option value="">Choose an issue type first</option>'
        : `<option value="">Not sure: all ${esc(type)} solutions</option>${issues.map((i) => `<option value="${esc(i.id)}">${esc(i.label)} (${esc(i.id)})</option>`).join('')}`;
      sel.disabled = !type;
    };
    form.issueType.addEventListener('input', fillIssues); form.issueType.addEventListener('change', fillIssues); fillIssues();
    const rate = () => {
      const min = { title: 3, description: 15, issueType: 1, details: 2 };
      let done = 0;
      $$('[data-check]', el).forEach((li) => { const ok = form.elements[li.dataset.check].value.trim().length >= min[li.dataset.check]; li.classList.toggle('ok', ok); done += ok; });
      $('.strength span', el).style.transform = `scaleX(${done / 4})`;
    };
    form.addEventListener('input', rate); rate();
  },

  tickets(el, params) {
    el.innerHTML = `<header class="intro split"><div><h1>Your tickets</h1><p class="muted">Follow every request from submission to solution.</p></div>
        <span class="actions"><button class="btn ghost" type="button" id="clean">${icon('x')}Delete resolved and closed</button><button class="btn ghost" type="button" id="export">${icon('inbox')}Export CSV</button></span></header>
      <div class="tabs" role="group" aria-label="Quick status filter">${['', ...STATUSES].map((st) => `<button type="button" class="tab" data-status="${st}"><b>${tickets.filter((t) => !st || t.status === st).length}</b>${st || 'All tickets'}</button>`).join('')}</div>
      <section class="panel">
      <div class="filters">
        <label>Search<input type="search" id="fq" placeholder="ID, title or description" value="${esc(params.get('q') || '')}"></label>
        <label>Status<select id="fs"><option value="">All statuses</option>${STATUSES.map((s) => `<option>${s}</option>`).join('')}</select></label>
        <label>Category<select id="fc"><option value="">All categories</option>${CATEGORIES.map((s) => `<option>${s}</option>`).join('')}</select></label>
        <label>Sort by<select id="fo"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="prio">Priority</option></select></label>
      </div><p class="muted count" id="fn" aria-live="polite"></p><div id="list"></div></section>`;
    let shown = [];
    const draw = () => {
      const q = $('#fq').value.trim().toLowerCase(), s = $('#fs').value, c = $('#fc').value;
      const list = tickets.filter((t) => (!s || t.status === s) && (!c || t.category === c) &&
        `${t.id} ${t.title} ${t.description}`.toLowerCase().includes(q));
      const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 }, order = $('#fo').value;
      list.sort((a, b) => order === 'prio' ? rank[a.priority] - rank[b.priority] : (order === 'old' ? 1 : -1) * (new Date(a.createdAt) - new Date(b.createdAt)));
      shown = list;
      $$('.tab', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.status === s));
      $('#fn').textContent = `${list.length} of ${tickets.length} tickets`;
      $('#list').innerHTML = ticketTable(list);
    };
    $$('.filters input, .filters select', el).forEach((i) => { i.oninput = draw; });
    $$('.tab', el).forEach((b) => { b.onclick = () => { $('#fs').value = b.dataset.status; draw(); }; });
    $('#export').onclick = () => exportCsv(shown);
    $('#clean').onclick = async () => {
      const done = tickets.filter((t) => ['Resolved', 'Closed'].includes(t.status)).length;
      if (!done) { toast('No resolved or closed tickets to delete.', 'error'); return; }
      if (!confirm(`Delete ${done} resolved and closed ticket${done > 1 ? 's' : ''}? This cannot be undone.`)) return;
      try { const n = await Api.clearTickets(['Resolved', 'Closed']); await loadData(true); render(); toast(`${n} ticket${n === 1 ? '' : 's'} deleted`); }
      catch (err) { toast(err.message, 'error'); }
    };
    draw();
    if (params.get('open')) openTicket(params.get('open'));
  },

  knowledge(el, params) {
    el.innerHTML = `<header class="intro"><h1>Find a fix yourself</h1><p class="muted">Short troubleshooting guides for the most common problems.</p></header>
      <input class="kb-search" type="search" id="kq" placeholder="Search articles" aria-label="Search articles" value="${esc(params.get('q') || '')}">
      <div class="chips" role="group" aria-label="Filter by category">${['All', ...CATEGORIES].map((c, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-cat="${c}">${c} <small>${c === 'All' ? articles.length : articles.filter((a) => a.category === c).length}</small></button>`).join('')}</div>
      <div class="articles" id="articles"></div>`;
    let cat = 'All';
    const draw = () => {
      const q = $('#kq').value.trim().toLowerCase();
      const list = articles.filter((a) => (cat === 'All' || a.category === cat) && `${a.title} ${a.summary} ${a.steps.join(' ')}`.toLowerCase().includes(q));
      $('#articles').innerHTML = list.length ? list.map((a) => `<details class="card kb" style="--c:${CAT_COLOR[a.category] || '#5fc8ff'}" ${params.get('open') === a.title ? 'open' : ''}>
        <summary><i class="thumb orb-ic">${icon(CATEGORY_ART[a.category] || 'book')}</i><span><small>${esc(a.category)}</small><strong>${esc(a.title)}</strong><span class="muted">${esc(a.summary)}</span></span>${icon('chevron')}</summary>
        <ol class="steps">${a.steps.map((s, i) => `<li>${esc(s)}${a.owl ? ' ' + owlTag(a.owl.solutions[i]) : ''}</li>`).join('')}</ol>
        ${a.owl ? `<p class="owl-source">${icon('book')}<span>From the ontology: issue ${owlTag(a.owl.issue)}, solutions linked by <b>resolvedBy</b></span></p>` : ''}
        <div class="helpful"><span class="muted">${a.steps.length} steps. Did this solve it?</span><button type="button" class="chip" data-helped>Yes</button><a class="chip" href="#/create">No, open a ticket</a></div></details>`).join('')
        : `<div class="empty">${icon('book')}<h3>No article found</h3><p>Send the problem to support instead.</p><a class="btn" href="#/create">Create New Ticket</a></div>`;
    };
    $('#kq').oninput = draw;
    $$('.chip', el).forEach((b) => { b.onclick = () => { cat = b.dataset.cat; $$('.chip', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }; });
    draw();
  },

  async cognitive(el) {
    const EXAMPLES = ['The campus wifi keeps dropping in the library and the internet is very slow', 'I forgot my password and the account is locked',
      'Laptop overheating, the fan is loud and it shuts down', 'Matlab crashes every time I export a figure', 'Cannot upload my assignment pdf to the portal before the deadline', 'xqzv wlkj pfft'];
    el.innerHTML = `<header class="intro"><h1>Cognitive Lab</h1><p class="muted">Write a problem. The system classifies it with probability and distance, searches a troubleshooting graph, recalls guides from memory, decides what to do, and shows every calculation.</p></header>
      <section class="panel cog-form"><label>Describe the problem<textarea id="cogText" rows="3" placeholder="Example: my wifi drops every few minutes in the lab"></textarea></label>
        <div class="cog-row"><label>Priority<select id="cogPri"><option>Low</option><option selected>Medium</option><option>High</option><option>Critical</option></select></label>
        <label>Issue type you would choose<select id="cogType"><option value="">Not chosen</option>${['Wi-Fi or internet', 'Laptop or hardware', 'Software or installation', 'Account or password', 'University platform or portal'].map((t) => `<option>${t}</option>`).join('')}</select></label>
        <button class="btn" id="cogGo" type="button">Analyze</button></div>
        <div class="chips" role="group" aria-label="Examples">${EXAMPLES.map((x, i) => `<button type="button" class="chip" data-ex="${i}">${esc(i === EXAMPLES.length - 1 ? 'Random letters (unknown test)' : x.length > 38 ? x.slice(0, 36) + '...' : x)}</button>`).join('')}</div></section>
      <div id="cogOut"></div><div id="cogEval"></div>`;
    $$('[data-ex]', el).forEach((b) => { b.onclick = () => { $('#cogText').value = EXAMPLES[b.dataset.ex]; go(); }; });
    $('#cogGo').onclick = go;
    $('#cogText').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); };
    const out = $('#cogOut');

    async function go() {
      const text = $('#cogText').value.trim();
      if (!text) { toast('Write the problem first.', 'error'); return; }
      $('#cogGo').disabled = true;
      try {
        const r = await cog('analyze', { title: text, description: '', priority: $('#cogPri').value, issueType: $('#cogType').value });
        out.innerHTML = r.status === 'ok' ? cogResult(r) : `<section class="panel cog-warn"><h2>Not enough to go on</h2><p class="muted">${esc(r.message)}</p><p class="muted">Words seen: ${esc(r.tokens.join(', ') || 'none')}</p></section>`;
        if (r.status === 'ok') wireResult(r);
      } catch (err) { toast(err.message, 'error'); } finally { $('#cogGo').disabled = false; }
    }

    function wireResult(r) {
      const draw = (name) => { $('#cogGraph').innerHTML = cogGraph(r.search, name); $$('[data-algo]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.algo === name)); };
      $$('[data-algo]').forEach((b) => { b.onclick = () => draw(b.dataset.algo); });
      draw('bfs');
      $$('[data-helped]').forEach((b) => { b.onclick = async () => { try { await cog('feedback', { article: +b.dataset.helped }); b.textContent = 'Remembered'; b.disabled = true; toast('Memory strengthened for this guide'); } catch (e) { toast(e.message, 'error'); } }; });
      out.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
    }

    try {
      const ev = await cog('evaluation');
      $('#cogEval').innerHTML = cogEvaluation(ev);
      const cm = (name) => { $('#cogCm').innerHTML = cogMatrix(ev, name); };
      $$('[data-cm]').forEach((b) => { b.onclick = () => { $$('[data-cm]').forEach((x) => x.setAttribute('aria-pressed', x === b)); cm(b.dataset.cm); }; });
      cm(Object.keys(ev.models)[0]);
    } catch (err) { $('#cogEval').innerHTML = `<section class="panel"><p class="muted">${esc(err.message)}</p></section>`; }
  },

  settings(el) {
    const field = (label, name, type = 'text', ph = '') => `<label>${label}<input type="${type}" name="${name}" value="${esc(prefs[name])}" placeholder="${ph}" ${name === 'name' ? 'required' : ''}></label>`;
    const toggle = (key, title, desc) => `<label class="toggle"><span><strong>${title}</strong><small class="muted">${desc}</small></span><input type="checkbox" role="switch" data-pref="${key}" ${prefs[key] ? 'checked' : ''}></label>`;
    el.innerHTML = `<div class="settings">
      <section class="panel who"><span class="avatar big" data-initials></span><div><h2 data-name></h2><p class="muted" data-faculty></p></div>
        <dl><div><dt>Tickets</dt><dd>${tickets.length}</dd></div><div><dt>Resolved</dt><dd>${tickets.filter((t) => t.status === 'Resolved').length}</dd></div></dl>
        ${me && !CONFIG.USE_MOCK ? `<div class="who-acc"><small class="muted">${esc(me.email)} · ${isAdmin() ? 'support staff' : 'student'}</small><button class="btn ghost" type="button" id="signout">Sign out</button></div>` : ''}</section>
      <section class="panel"><h2>Student profile</h2><form class="form" id="profileForm">
        <div class="row">${field('Full name', 'name')}${field('University email', 'email', 'email')}</div>
        <div class="row">${field('Student ID', 'studentId', 'text', 'e.g. 20231234')}${field('Faculty', 'faculty')}</div>
        <div class="form-foot"><button class="btn" type="submit">Save profile</button></div></form></section>
      <section class="panel"><h2>Interface preferences</h2>
        ${toggle('compact', 'Compact density', 'Fit more rows on the screen.')}
        ${toggle('toasts', 'Success notifications', 'Errors are always shown.')}</section>
      ${CONFIG.USE_MOCK ? '<section class="panel"><h2>Demo data</h2><p class="muted">Remove the tickets you created while testing and restore the samples.</p><button class="btn ghost" type="button" id="reset">Reset demo tickets</button></section>' : ''}</div>`;
    applyPrefs();
    $('#signout')?.addEventListener('click', async () => { await Api.logout(); location.reload(); });
    $('#reset')?.addEventListener('click', async () => { Api.reset(); await loadData(true); toast('Demo tickets restored'); render(); });
    $('#profileForm').onsubmit = (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const data = Object.fromEntries(new FormData(e.target));
      data.name = data.name.trim() || DEFAULTS.name;
      Object.assign(prefs, data); savePrefs(); toast('Profile saved');
    };
    $$('[data-pref]', el).forEach((i) => { i.onchange = () => { prefs[i.dataset.pref] = i.checked; savePrefs(); toast('Preference saved'); }; });
  },
  future(el) {
    const PH = [
      { tag: 'Delivered', tone: 'done', when: 'Now · v1.0', title: 'An intelligent help desk', items: [
        ['brain', 'OWL ontology of issues, solutions and departments'], ['chart', 'Naive Bayes + kNN ensemble classifier, 98% accuracy'],
        ['graph', 'Troubleshooting graph searched with BFS and DFS'], ['robot', '3D assistant that reacts, thinks and answers'],
        ['mic', 'Voice input in Arabic and English'], ['lab', 'Cognitive Lab that shows every calculation'] ] },
      { tag: 'Next', tone: 'next', when: 'Phase 2 · next semester', title: 'Run the whole IT team on it', items: [
        ['users', 'Technician and admin console: assign, reply, close'], ['bell', 'Email and push notifications on every change'],
        ['clock', 'Response-time targets (SLA) with escalation'], ['chart', 'Reports: busiest issues, time to resolve, satisfaction'] ] },
      { tag: 'Planned', tone: 'plan', when: 'Phase 3', title: 'Everywhere on campus', items: [
        ['key', 'Sign in with the university Microsoft or Google account'], ['globe', 'Full Arabic interface, right to left'],
        ['phone', 'Mobile app and a lighter 2D mode for any device'], ['chat', 'Ask the robot from Teams or WhatsApp'] ] },
      { tag: 'Vision', tone: 'vision', when: 'Phase 4', title: 'A help desk that sees problems first', items: [
        ['spark', 'Answers written by an AI model, grounded in the ontology'], ['loop', 'Learns from every solved ticket and every "this solved it"'],
        ['radar', 'Detects outages early from a spike of similar tickets'], ['chip', 'Lab devices report their own faults and open tickets'] ] } ];
    const I = { brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V4zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0',
      chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2', graph: 'M6 6h.01M18 6h.01M12 18h.01M6 6l6 12 6-12M6 6h12', robot: 'M5 8h14v10H5zM12 8V4M9 13h.01M15 13h.01',
      mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm-7 9a7 7 0 0 0 14 0M12 19v3', lab: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
      users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 10a7 7 0 0 1 14 0m1-10a3 3 0 1 0 0-6m5 16a6 6 0 0 0-4-6', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zm4 4h4',
      clock: 'M12 7v5l3 3M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', key: 'M14 10a4 4 0 1 0-4 4l-6 6h3v-2h2v-2h2l1-1', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
      phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm3 17h2', chat: 'M4 5h16v11H9l-5 4z',
      spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z', loop: 'M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5',
      radar: 'M12 12l7-7M12 21a9 9 0 1 1 9-9M12 16a4 4 0 1 1 4-4', chip: 'M7 7h10v10H7zM10 2v3m4-3v3m-4 14v3m4-3v3M2 10h3m-3 4h3m14-4h3m-3 4h3' };
    const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg>`;
    el.innerHTML = `<header class="intro"><h1>Where Smart IT <span class="grad">goes next</span></h1>
        <p>What is working today, and the road from a smart help desk to one that sees problems before students do.</p></header>
      <div class="road-stats">${[['6', 'AI techniques working together'], ['98%', 'classification accuracy'], ['5', 'support departments routed automatically'], ['4', 'phases on the roadmap']]
        .map(([n, l]) => `<div class="rs"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
      <ol class="road">${PH.map((p, i) => `
        <li class="ph ${p.tone}" style="--i:${i}"><span class="ph-node"><i></i></span>
          <article class="ph-card"><header><span class="ph-tag">${p.tag}</span><span class="ph-when">${p.when}</span></header>
            <h2>${p.title}</h2><ul>${p.items.map(([k, t]) => `<li><span class="ph-ic">${ic(k)}</span>${t}</li>`).join('')}</ul></article></li>`).join('')}</ol>`;
  },
};

// Animations are always on. The helper stays so every animation has one place to be switched off.
function motionOff() { return false; }
function countUp(el) {
  const target = Number(el.dataset.count);
  if (motionOff()) { el.textContent = target; return; }
  const start = performance.now();
  const step = (now) => { const p = Math.min((now - start) / 700, 1); el.textContent = Math.round(target * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- ticket submission ---------- */
async function submitTicket(event) {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.busy) return; // ignore repeated clicks while a ticket is being sent
  const data = Object.fromEntries(new FormData(form));
  let firstBad = null;
  for (const [name, message] of [['title', 'Add a short title for the problem.'], ['description', 'Describe the problem in at least 15 characters.']]) {
    const input = form.elements[name];
    $('.field-error', input.parentElement)?.remove();
    data[name] = data[name].trim();
    if (data[name].length >= (name === 'title' ? 3 : 15)) continue;
    input.setAttribute('aria-invalid', 'true');
    input.insertAdjacentHTML('afterend', `<small class="field-error">${message}</small>`);
    firstBad = firstBad || input;
  }
  if (firstBad) { firstBad.focus(); return; }
  form.dataset.busy = '1';

  const stage = $('#stage');
  const messages = ['Analyzing your request...', 'Consulting the university knowledge system...', 'Finding the appropriate support department...'];
  form.hidden = true;
  $('#tips').hidden = true;
  stage.innerHTML = `<div class="panel loading"><div class="orb" aria-hidden="true"><i></i><i></i>${icon('logo')}</div>
    <p id="loadMsg">${messages[0]}</p><div class="progress" aria-hidden="true"><span></span></div>${inferencePath({ report: data.title }, 'running')}</div>`;
  let i = 0;
  const timer = setInterval(() => { const el = $('#loadMsg'); if (el && i < messages.length - 1) el.textContent = messages[++i]; }, 1200);
  try {
    // keep the animation on screen long enough to be readable, even if the server is fast
    const [response] = await Promise.all([Api.createTicket(data), new Promise((r) => setTimeout(r, motionOff() ? 600 : 3600))]);
    if (tickets) tickets = [response.ticket, ...tickets.filter((t) => t.id !== response.ticket.id)];
    renderNotifications();
    toast(`${response.ticket.id} submitted`);
    if (stage.isConnected && !motionOff()) {
      $('.loading', stage).innerHTML = `<svg class="success-mark" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23"/><path d="m15 27 8 8 15-17"/></svg><p>Ticket ${esc(response.ticket.id)} submitted</p>`;
      await new Promise((r) => setTimeout(r, 1300));
    }
    if (stage.isConnected) showResult(stage, data, response);
  } catch (err) {
    stage.innerHTML = '';
    form.hidden = false;
    $('#tips').hidden = false;
    delete form.dataset.busy;
    toast(`Ticket not sent. ${err.message}`, 'error');
  } finally { clearInterval(timer); }
}

function showResult(stage, data, { ticket, reasoning, isSample }) {
  const foot = `<a class="btn ghost" href="#/tickets?open=${encodeURIComponent(ticket.id)}">View ticket</a>
    <button class="btn ghost" type="button" id="another">Create another ticket</button>`;
  stage.innerHTML = !reasoning
    ? `<section class="panel result"><h2>Ticket ${esc(ticket.id)} received</h2><p class="muted">The ticket is saved, but the reasoner could not classify it${ticket.warning ? `: ${esc(ticket.warning)}` : ''}. A support agent will review it.</p><div class="actions">${foot}</div></section>`
    : `<section class="panel result">
      ${isSample ? `<p class="sample">${icon('alert')}<span><strong>Sample result.</strong> The reasoner is not connected, so this fixed example does not reflect what you typed. Your ticket is saved as pending.</span></p>` : ''}
      <div class="result-head"><h2>Ticket ${esc(ticket.id)}</h2><span id="resultStatus">${badge(ticket.status)}</span></div>
      ${inferencePath({ report: data.title, category: reasoning.category, department: reasoning.department, solution: 'Shown below' }, 'done')}
      <div class="inferred"><div><span>Detected issue category</span><strong>${esc(reasoning.category)}</strong></div>
        <div><span>Assigned support department</span><strong>${esc(reasoning.department)}</strong></div></div>
      <div class="solution"><h3>Suggested solution</h3>${solutionHtml(reasoning.solution)}</div>
      <div class="actions">${isSample ? '' : `<button class="btn success" type="button" data-resolve="${esc(ticket.id)}">${icon('check')}This solved it</button>`}${foot}</div>
    </section>`;
  $('#another').onclick = () => render();
  stage.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- top bar ---------- */
function renderNotifications() {
  if (!tickets) return;
  const items = tickets.slice(0, 4);
  $('#notifications').innerHTML = `<h2>Latest updates</h2>${items.map((t) => {
    const last = t.history?.at(-1);
    return `<a href="#/tickets?open=${encodeURIComponent(t.id)}"><strong>${esc(t.id)}: ${esc(last?.text || t.status)}</strong><small>${esc(t.title)}</small></a>`;
  }).join('') || '<p class="muted">No updates yet.</p>'}`;
  bellSig = items.map((t) => `${t.id}:${t.status}:${t.history?.length || 0}`).join('|');
  $('#bellDot').hidden = !items.length || localStorage.getItem('smartit.bellSeen') === bellSig;
  announceUpdate();
}
let bellSig = '';

function closePopovers() {
  $('#notifications').hidden = $('#searchResults').hidden = true;
  $('#bellBtn').setAttribute('aria-expanded', 'false');
}
$('#bellBtn').onclick = () => {
  const box = $('#notifications'), open = box.hidden;
  closePopovers();
  box.hidden = !open;
  $('#bellBtn').setAttribute('aria-expanded', open);
  localStorage.setItem('smartit.bellSeen', bellSig); $('#bellDot').hidden = true;
};
$('#globalSearch').oninput = (e) => {
  const norm = (v) => String(v).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '');   // "wifi" finds "Wi-Fi"
  const q = norm(e.target.value), box = $('#searchResults');
  if (!q || !tickets) { box.hidden = true; return; }
  const found = [
    ...tickets.filter((t) => norm(`${t.id} ${t.title} ${t.category || ''}`).includes(q)).slice(0, 4).map((t) => [`#/tickets?open=${encodeURIComponent(t.id)}`, t.title, t.id]),
    ...articles.filter((a) => norm(`${a.title} ${a.category} ${a.summary || ''}`).includes(q)).slice(0, 4).map((a) => [`#/knowledge?open=${encodeURIComponent(a.title)}`, a.title, `Article, ${a.category}`]),
  ];
  box.innerHTML = found.map(([href, title, meta]) => `<a href="${href}"><strong>${esc(title)}</strong><small>${esc(meta)}</small></a>`).join('') || '<p class="muted">No results.</p>';
  box.hidden = false;
};

/* ---------- navigation ---------- */
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  $('#menuBtn').setAttribute('aria-expanded', open);
}
$('#menuBtn').onclick = () => setMenu(!document.body.classList.contains('menu-open'));
$('#scrim').onclick = () => setMenu(false);
$('#collapseBtn').onclick = () => { prefs.collapsed = !prefs.collapsed; savePrefs(); setTimeout(moveIndicator, 260); };

function moveIndicator() {
  const active = $('.nav a[aria-current]');
  if (!active) return;
  Object.assign($('#navIndicator').style, { transform: `translateY(${active.offsetTop}px)`, height: `${active.offsetHeight}px` });
}

let currentRoute = '', renderId = 0;
async function renderNow(hero) {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const route = views[path] ? path : 'dashboard';
  const id = ++renderId, el = $('#view');
  const index = Object.keys(TITLES).indexOf(route);
  if (index !== (window.lastIndex || 0)) pageDir = index > (window.lastIndex || 0) ? 1 : -1;
  lastIndex = index;
  waveNav();
  const old = $('.view', el);
  if (old && !hero && !motionOff()) {
    // 3D page exit: the glass panel swings away into depth while the camera travels
    const dir = window.pageDir || 1;
    await old.animate({ opacity: [1, 0] }, { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished;
    if (id !== renderId) return;
  }
  currentRoute = route;
  setMenu(false); closePopovers();
  if ($('#drawer').open) $('#drawer').close();
  $('#pageTitle').textContent = TITLES[route];
  document.title = `${TITLES[route]} | Smart IT Help Desk`;
  $$('.nav a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.route === route));
  moveIndicator();
  if (!tickets) el.innerHTML = skeleton();
  try { await loadData(); } catch (err) {
    if (id !== renderId) return;
    el.innerHTML = `<div class="empty">${icon('alert')}<h3>Your data did not load</h3><p>${esc(err.message)}</p><button class="btn" type="button" id="retry">Try again</button></div>`;
    $('#retry').onclick = () => render();
    return;
  }
  if (id !== renderId) return; // the user navigated again while loading
  const view = document.createElement('div');
  view.className = 'view';
  el.replaceChildren(view);
  views[route](view, new URLSearchParams(query));
  if (hero) view.style.viewTransitionName = 'hero'; else stagger(view);
}

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('.status-form');
  if (!form) return;
  e.preventDefault();
  const button = $('button', form);
  if (button.disabled) return;
  button.disabled = true;
  try {
    const updated = await Api.updateStatus(form.dataset.id, form.elements.status.value);
    tickets = tickets.map((t) => (t.id === updated.id ? updated : t));
    toast(`${updated.id} is now ${updated.status}`);
    renderNotifications();
    await render();
    openTicket(updated.id);
  } catch (err) { button.disabled = false; toast(err.message, 'error'); }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search, .bell-wrap')) closePopovers();
  const row = e.target.closest('[data-ticket]');
  if (row) openTicket(row.dataset.ticket);
  const del = e.target.closest('[data-delete]');
  if (del && confirm('Delete this ticket and its history? This cannot be undone.')) {
    del.disabled = true;
    Api.deleteTicket(del.dataset.delete).then(async () => {
      $('#drawer').close(); await loadData(true); render(); toast('Ticket deleted');
    }).catch((err) => { del.disabled = false; toast(err.message, 'error'); });
  }
  const classify = e.target.closest('[data-classify]');
  if (classify) {
    classify.disabled = true; classify.textContent = 'Running the reasoner...';
    Api.classify(classify.dataset.classify).then(async (t) => {
      tickets = tickets.map((x) => (x.id === t.id ? t : x));
      toast(`${t.id} classified as ${t.category}`); await render(); openTicket(t.id);
    }).catch((err) => { classify.disabled = false; classify.textContent = 'Classify with the reasoner'; toast(err.message, 'error'); });
  }
  const resolve = e.target.closest('[data-resolve]');
  if (resolve) resolveTicket(resolve);
  const d = $('#drawer');
  if (e.target === d || e.target.closest('[data-close]')) d.close();
  // clicking a link to the current hash does not fire hashchange
  const link = e.target.closest('a[href^="#/"]');
  if (link) { closePopovers(); if (link.getAttribute('href') === location.hash) render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePopovers(); setMenu(false); } });
$('.skip').onclick = (e) => { e.preventDefault(); $('#view').focus(); };
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
window.addEventListener('resize', moveIndicator);
document.fonts?.ready.then(moveIndicator);

applyPrefs();
/* ---------- sign in ---------- */
function showAuth(message) {
  $('.auth')?.remove();
  document.body.classList.add('signed-out');
  const box = document.createElement('div');
  box.className = 'auth';
  // a calm, living backdrop: drifting light, a moving grid and rising specks (transform and opacity only, so it stays smooth)
  const specks = Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 53) % 100}%;--s:${3 + (i * 7) % 5}px;--d:${9 + (i * 5) % 9}s;--w:${-(i * 1.7).toFixed(1)}s"></i>`).join('');
  box.innerHTML = `<div class="auth-bg" aria-hidden="true"><span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span><span class="grid"></span><span class="specks">${specks}</span></div>
    <div class="auth-wrap">
    <form class="panel form auth-card" novalidate>
      <span class="auth-shine" aria-hidden="true"></span><span class="auth-led" aria-hidden="true"></span><i class="auth-corner tl" aria-hidden="true"></i><i class="auth-corner br" aria-hidden="true"></i>
      <span class="brand-mark auth-logo" style="--i:0"><svg aria-hidden="true"><use href="#i-logo"/></svg><i class="ring"></i><i class="ring r2"></i></span>
      <h1 style="--i:1">Smart <span class="grad">IT</span> Help Desk</h1>
      <p class="muted" id="authNote" style="--i:2">${esc(message || 'Sign in to send and follow your tickets.')}</p>
      <div class="segmented two" hidden role="group" aria-label="Sign in or create an account">
        <label><input type="radio" name="mode" value="login" checked><span>Sign in</span></label>
        <label><input type="radio" name="mode" value="register"><span>Create account</span></label></div>
      <div class="only-register"><label>Full name<span class="fld"><svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg><input name="name" autocomplete="name" maxlength="80" placeholder="Your full name"></span></label></div>
      <label style="--i:4">University email<span class="fld"><svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg><input name="email" type="email" autocomplete="email" required placeholder="name@university.edu"></span></label>
      <label style="--i:5">Password<span class="fld"><svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg><input name="password" type="password" autocomplete="current-password" minlength="6" required placeholder="At least 6 characters"><button type="button" class="eye" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg></button></span></label>
      <label class="remember" style="--i:6"><input type="checkbox" name="remember"><span>Remember me</span></label>
      <small class="field-error" id="authError" role="alert"></small>
      <button class="btn auth-btn" type="submit" style="--i:7"><span class="spin" aria-hidden="true"></span><span class="txt">Sign in</span><svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
      <p class="auth-switch" style="--i:8"><span class="sw-in">Don't have an account? <button type="button" data-mode="register">Create one</button></span><span class="sw-up">Already have an account? <button type="button" data-mode="login">Sign in</button></span></p>
    </form>
    <p class="auth-tip" aria-live="off"><span>Your report is classified by an ontology reasoner.</span><span>Follow every ticket from submission to solution.</span><span>Find quick fixes in the knowledge base.</span></p></div>`;
  document.body.append(box);
  const form = $('form', box), error = $('#authError', box), button = $('.auth-btn', form), label = $('.txt', button);
  const shake = () => { if (!motionOff()) form.animate([{ translate: '0' }, { translate: '-10px' }, { translate: '9px' }, { translate: '-6px' }, { translate: '3px' }, { translate: '0' }], { duration: 420, easing: 'ease-out' }); };

  // the card leans toward the pointer and a soft light follows it
  const wrap = $('.auth-wrap', box);
  let frame = 0;
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || motionOff() || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const r = form.getBoundingClientRect();
      form.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * 7}deg`);
      form.style.setProperty('--rx', `${(0.5 - ((e.clientY - r.top) / r.height)) * 6}deg`);
      form.style.setProperty('--mx', `${e.clientX - r.left}px`);
      form.style.setProperty('--my', `${e.clientY - r.top}px`);
      box.style.setProperty('--px', `${(e.clientX / innerWidth - 0.5) * 2}`);
      box.style.setProperty('--py', `${(e.clientY / innerHeight - 0.5) * 2}`);
    });
  });
  wrap.addEventListener('pointerleave', () => { form.style.setProperty('--rx', '0deg'); form.style.setProperty('--ry', '0deg'); });

  const sync = () => {
    const register = form.mode.value === 'register';
    form.classList.toggle('registering', register);
    label.textContent = register ? 'Create account' : 'Sign in';
    form.password.autocomplete = register ? 'new-password' : 'current-password';
    $('#authNote').textContent = register ? 'Create an account to start sending tickets.' : 'Sign in to send and follow your tickets.';
    error.textContent = '';
  };
  $$('[name=mode]', form).forEach((r) => r.addEventListener('change', sync));
  $$('[data-mode]', form).forEach((b) => b.addEventListener('click', () => { form.mode.value = b.dataset.mode; sync(); (b.dataset.mode === 'register' ? form.name : form.email).focus(); }));
  const eye = $('.eye', form);
  eye.onclick = () => { const show = form.password.type === 'password'; form.password.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', show); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
  const saved = localStorage.getItem('smartit.rememberEmail');
  if (saved) { form.email.value = saved; form.remember.checked = true; }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    if (!form.email.value.trim() || form.password.value.length < 6) { error.textContent = 'Enter your email and a password of at least 6 characters.'; shake(); return; }
    button.disabled = true; form.classList.add('busy'); error.textContent = '';
    try {
      const data = { email: form.email.value, password: form.password.value, name: form.name.value };
      me = await (form.mode.value === 'register' ? Api.register(data) : Api.login(data));
      form.classList.remove('busy'); form.classList.add('ok');
      if (form.remember.checked) localStorage.setItem('smartit.rememberEmail', form.email.value.trim()); else localStorage.removeItem('smartit.rememberEmail');
      label.textContent = `Welcome, ${me.name.split(' ')[0]}`;
      if (typeof window.__smartitPowerUp === 'function') {
        window.__smartitPowerUp();                        // lights off -> on, the robot wakes; the app is built behind the dark
        box.classList.add('leaving');
        document.body.classList.remove('signed-out');
        setTimeout(() => box.remove(), 700);
        start();
      } else {
        sessionStorage.setItem('smartit.playIntro', '1');
        setTimeout(() => location.reload(), 250);
      }
    } catch (err) {
      form.classList.remove('busy'); error.textContent = err.message; button.disabled = false; shake();
    }
  };
  (saved ? form.password : form.email).focus({ preventScroll: true });
}
window.addEventListener('auth-required', () => { if (!$('.auth')) showAuth('Your session ended. Sign in again.'); });

async function start() {
  applyPrefs();
  try { me = await Api.me(); } catch { me = null; }
  if (!me) { showAuth(); return; }
  if (!CONFIG.USE_MOCK) {
    prefs.name = me.name; prefs.email = me.email; savePrefs();
    if (isAdmin()) { TITLES.tickets = 'All Tickets'; $('[data-route=tickets] .label').textContent = 'All Tickets'; $('[data-route=tickets]').title = 'All Tickets'; }
  }
  applyPrefs();
  render();
}
start();

/* ---------- pointer motion (mouse only, off with reduced motion) ---------- */
(() => {
  const MAGNET = '.btn, .icon-btn, .chip, .topbar > .avatar, .nav a, .collapse-btn';
  const GLOW = '.stat, .quick a, details.card, .chip';
  const TILT = '.stat, .quick a';
  const clamp = (v, max) => Math.max(-max, Math.min(max, v));
  let pulled = null, tilted = null;

  const release = () => { if (pulled) pulled.style.translate = ''; pulled = null; };
  const flatten = () => { tilted?.style.removeProperty('--rx'); tilted?.style.removeProperty('--ry'); tilted = null; };

  let latest = null;
  const follow = () => {
    const e = latest;
    latest = null;
    const magnet = e.target.closest(MAGNET), glow = e.target.closest(GLOW), tilt = e.target.closest(TILT);

    for (const el of [magnet, glow]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    glow?.classList.add('glow');

    if (magnet !== pulled) release();
    if (tilt !== tilted) flatten();
    if (motionOff()) return;

    if (magnet) {
      const r = magnet.getBoundingClientRect();
      const [ox, oy] = (magnet.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
      const dx = e.clientX - (r.left - ox + r.width / 2), dy = e.clientY - (r.top - (oy || 0) + r.height / 2);
      magnet.style.translate = `${clamp(dx * 0.22, 10)}px ${clamp(dy * 0.35, 7)}px`;
      pulled = magnet;
    }
    if (tilt) {
      const r = tilt.getBoundingClientRect();
      tilt.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
      tilt.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 9}deg`);
      tilted = tilt;
    }
  };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!latest) requestAnimationFrame(follow);
    latest = e;
  });
  document.documentElement.addEventListener('pointerleave', () => { release(); flatten(); });

  document.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('.btn');
    if (!button || motionOff()) return;
    const r = button.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const wave = document.createElement('span');
    wave.className = 'ripple';
    Object.assign(wave.style, { width: `${size}px`, height: `${size}px`, left: `${e.clientX - r.left - size / 2}px`, top: `${e.clientY - r.top - size / 2}px` });
    button.append(wave);
    setTimeout(() => wave.remove(), 650);
  });

  const nav = $('.nav'), hover = document.createElement('span');
  hover.className = 'nav-hover';
  hover.setAttribute('aria-hidden', 'true');
  nav.prepend(hover);
  $$('a', nav).forEach((a) => a.addEventListener('pointerenter', () => { hover.style.transform = `translateY(${a.offsetTop}px)`; hover.style.opacity = 1; }));
  nav.addEventListener('pointerleave', () => { hover.style.opacity = 0; });
})();

/* Each kind of element enters from its own side. dir follows the sidebar order:
   1 = moving down the menu, -1 = moving back up. */
var pageDir, lastIndex;
function stagger(view) {
  if (motionOff()) return;
  const ease = 'cubic-bezier(.16,1,.3,1)';
  view.animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease-out' });
  // only the top-level blocks move, by a few pixels, so the page stays steady and light to draw
  [...view.children].slice(0, 10).forEach((el, i) => el.animate(
    [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
    { duration: 360, easing: ease, delay: Math.min(i * 40, 240), fill: 'backwards', composite: 'add' }));
  $('#pageTitle').animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease-out' });
}


/* ---------- the help desk assistant: an original screen-headed robot ---------- */
const ACTIONS = [
  ['wifi', 'Internet', '#/create?type=0', 'Wi-Fi acting up? Let us trace it.'],
  ['laptop', 'Hardware', '#/create?type=1', 'Laptop trouble? Tell me what it does.'],
  ['app', 'Software', '#/create?type=2', 'An app will not behave? Send me the error.'],
  ['key', 'Account', '#/create?type=3', 'Locked out? We can get you back in.'],
  ['ticket', 'My tickets', '#/tickets', 'Here is everything you have sent us.'],
  ['book', 'Guides', '#/knowledge', 'Want to try a quick fix first?'],
];
const greeting = () => `Hi ${prefs.name}, I am Smart IT. What is not working today?`;

function assistantStage(open, resolved) {
  return `<section class="hero stage" data-mood="smile">
    <div class="stage-text">
      <h1>Welcome back, <span data-name>${esc(prefs.name)}</span></h1>
      <p>Your university technical support, simplified.</p>
      <div class="speech" aria-hidden="true"><span id="speech"></span><i></i></div>
      <div class="pills">${ACTIONS.map(([ic, label, href, line], i) => `<a class="pill" style="--i:${i}" href="${href}" data-mood="${ic}" data-line="${line}">${icon(ic)}${label}</a>`).join('')}</div>
      <a class="btn" href="#/create">${icon('plus')}Create New Ticket</a>
    </div>
    <div class="scene">
      <div class="bubble" role="status" hidden></div>
      <span class="orbit" aria-hidden="true"><i></i><i></i><i></i></span>
      <div class="ring"></div><div class="ring two"></div>
      <div class="platform"><i></i><i></i></div><div class="contact"></div>
      <div class="bot" role="button" tabindex="0" aria-label="Talk to Smart IT">
        <span class="arm left"><i></i><b></b></span><span class="arm right"><i></i><b></b></span>
        <div class="head">
          <span class="layer back"></span><span class="layer mid"></span><span class="layer shell"></span>
          <span class="ear left"><i></i></span><span class="ear right"><i></i></span><span class="antenna"><b></b></span>
          <div class="face"><span class="glass"></span><span class="scan"></span><small class="hud">Smart IT <i></i> online</small>
            <span class="corners"></span><span class="cheek left"></span><span class="cheek right"></span>
            <div class="eyes"><b></b><b></b></div>
            <svg class="mouth" viewBox="0 0 60 24"><path d="M10 6q20 18 40 0"/></svg>
            <div class="mood">${ACTIONS.map(([ic]) => `<span data-icon="${ic}">${icon(ic)}</span>`).join('')}</div>
          </div>
        </div>
        <div class="neck"></div>
        <div class="torso"><span class="shoulder left"></span><span class="shoulder right"></span><span class="belt"></span><span class="thruster"></span><span class="bolt a"></span><span class="bolt b"></span><span class="core">${icon('logo')}</span><strong class="plate">Smart IT</strong><span class="meter"><i></i><i></i><i></i><i></i><i></i></span></div>
      </div>
      <span class="float-card one">${icon('inbox')}<b>${open}</b> open</span>
      <span class="float-card two">${icon('check')}<b>${resolved}</b> resolved</span>
      <span class="float-card three">${icon('clock')}Support on campus</span>
    </div>
  </section>`;
}

let typing;
function say(text) {
  const el = $('#speech');
  if (!el) return;
  clearInterval(typing);
  if (motionOff()) { el.textContent = text; return; }
  let n = 0;
  typing = setInterval(() => { el.textContent = text.slice(0, ++n); if (n >= text.length || !el.isConnected) clearInterval(typing); }, 24);
}

function startAssistant(view) {
  const stage = $('.stage', view);
  say(greeting());
  wireRobot(stage);
  idleLife(stage);
  $$('.pill', stage).forEach((pill) => {
    const on = () => { stage.dataset.mood = pill.dataset.mood; say(pill.dataset.line); };
    const off = () => { stage.dataset.mood = 'smile'; say(greeting()); };
    pill.addEventListener('pointerenter', on); pill.addEventListener('focus', on);
    pill.addEventListener('pointerleave', off); pill.addEventListener('blur', off);
  });
}

/* quiet idle behaviour: one greeting on arrival, then an occasional change of expression */
function idleLife(stage) {
  setTimeout(() => {
    if (!stage.isConnected || motionOff()) return;
    stage.classList.add('waving');
    setTimeout(() => stage.classList.remove('waving'), 2700);
  }, 1400);
  const faces = ['happy', 'wink', 'think', 'happy'];
  const tick = () => {
    if (!stage.isConnected) return;
    const busy = stage.dataset.voice || stage.dataset.face || stage.dataset.mood !== 'smile';
    if (!busy && !motionOff()) {
      stage.dataset.face = faces[Math.floor(Math.random() * faces.length)];
      stage.dataset.idle = '1';
      setTimeout(() => { if (stage.dataset.idle) { delete stage.dataset.idle; delete stage.dataset.face; } }, 1600);
    }
    setTimeout(tick, 9000 + Math.random() * 7000);
  };
  setTimeout(tick, 7000);
}

/* the head eases toward the mouse; the loop sleeps once it gets there */
(() => {
  let tx = 0, ty = 0, x = 0, y = 0, running = false;
  const frame = () => {
    const stage = $('.stage');
    if (!stage) { running = false; return; }
    x += (tx - x) * 0.09; y += (ty - y) * 0.09;
    stage.style.setProperty('--lx', x.toFixed(3));
    stage.style.setProperty('--ly', y.toFixed(3));
    running = Math.abs(tx - x) + Math.abs(ty - y) > 0.002;
    if (running) requestAnimationFrame(frame);
  };
  const aim = (nx, ny) => { tx = nx; ty = ny; if (!running) { running = true; requestAnimationFrame(frame); } };
  document.addEventListener('pointermove', (e) => {
    const head = $('.stage .head');
    if (!head || motionOff()) return;
    const r = head.getBoundingClientRect();
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    aim(clamp((e.clientX - r.left - r.width / 2) / (innerWidth * 0.4)), clamp((e.clientY - r.top - r.height / 2) / (innerHeight * 0.5)));
  });
  document.documentElement.addEventListener('pointerleave', () => aim(0, 0));
})();

/* ---------- extras ---------- */
function waveNav() {
  if (motionOff()) return;
  $$('.nav a').forEach((link, i) => link.animate(
    [{ transform: 'translateX(-36px)', opacity: 0 }, { transform: 'translateX(8px)', opacity: 1, offset: 0.65 }, { transform: 'translateX(0)', opacity: 1 }],
    { duration: 520, delay: i * 65, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
}

function progress(t) {
  const reached = t.status === 'Resolved' || t.status === 'Closed' ? 4 : t.status === 'In Progress' ? 3 : t.department ? 2 : 1;
  return `<ol class="progress-steps" aria-label="Ticket progress">${['Submitted', 'Assigned', 'In progress', 'Resolved']
    .map((label, i) => `<li class="${i < reached ? 'ok' : ''}" style="--i:${i}">${label}</li>`).join('')}</ol>`;
}

function exportCsv(list) {
  if (!list.length) { toast('No tickets to export.', 'error'); return; }
  // a leading quote stops spreadsheet apps from running text as a formula
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [['Ticket ID', 'Title', 'Category', 'Department', 'Priority', 'Status', 'Date'],
    ...list.map((t) => [t.id, t.title, t.category, t.department, t.priority, t.status, fmtDate(t.createdAt)])];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  link.download = 'my-tickets.csv';
  link.click();
  URL.revokeObjectURL(link.href);
  toast(`${list.length} tickets exported`);
}

document.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    try { await navigator.clipboard.writeText(copy.dataset.copy); toast('Ticket ID copied'); }
    catch { toast('Copy is not available in this browser.', 'error'); }
  }
  const helped = e.target.closest('[data-helped]');
  if (helped) { helped.closest('.helpful').innerHTML = '<span class="muted">Good to hear it is fixed.</span>'; }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('.comment');
  if (!form) return;
  e.preventDefault();
  const text = form.elements.text.value.trim();
  if (!text) return;
  try {
    const updated = await Api.addComment(form.dataset.id, text);
    tickets = tickets.map((t) => (t.id === updated.id ? updated : t));
    renderNotifications();
    openTicket(updated.id);
    toast('Comment added');
  } catch (err) { toast(err.message, 'error'); }
});

/* ---------- robot voice (Web Speech API) ---------- */
let botVoice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  botVoice = voices.find((v) => v.lang.startsWith('en') && /Google|Natural|Aria|Jenny|Guy|Daniel/i.test(v.name))
    || voices.find((v) => v.lang.startsWith('en'))
    || voices[0] || null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

let voiceId = 0;
function speakLine(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  if (botVoice) utter.voice = botVoice;
  utter.lang = 'en-US';
  utter.rate = 0.97;
  utter.pitch = 1.0;
  const id = ++voiceId;   // only the newest utterance may clear the state
  utter.onstart = () => { const s = $('.stage'); if (s) s.dataset.voice = 'on'; };
  utter.onend = utter.onerror = () => { const s = $('.stage'); if (s && id === voiceId) delete s.dataset.voice; };
  speechSynthesis.speak(utter);
}

/* ---------- robot personality: a new line, face and move on every click ---------- */
const LINES = [
  'What can I help you with?', 'Hi there! Need a hand?', 'Is the Wi-Fi giving you trouble?', 'Tell me what broke, I am listening.',
  'Forgot your password? It happens.', 'Have you tried turning it off and on?', 'Beep boop! Smart IT at your service.',
  'Copy the exact error message, it helps a lot.', 'Your laptop is acting strange? Let us look.', 'Good luck with your studies today!',
  'A clear title gets you help faster.', 'Check the guides, the fix may be one minute away.', 'Save your work before restarting.', 'I am happy you stopped by!',
];
const armUp = (side, deg) => [{ transform: `rotate(${side * 14}deg)` }, { transform: `rotate(${side * deg}deg)`, offset: 0.25 },
  { transform: `rotate(${side * (deg - 30)}deg)`, offset: 0.5 }, { transform: `rotate(${side * deg}deg)`, offset: 0.75 }, { transform: `rotate(${side * 14}deg)` }];
const MOVES = [
  { face: 'happy', parts: { '.arm.right': armUp(-1, 150) } },                                                   // wave
  { face: 'surprised', parts: { '.bot': [{ transform: 'none' }, { transform: 'scale(1.06,.9)' }, { transform: 'translateY(-70px) scale(.96,1.06)' }, { transform: 'scale(1.05,.93)' }, { transform: 'none' }] } }, // jump
  { face: 'wink', parts: { '.bot': [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)' }] } },       // spin
  { face: 'laugh', parts: { '.bot': ['0', '-9deg', '9deg', '-9deg', '9deg', '0'].map((r) => ({ transform: `rotate(${r})` })), '.arm.left': armUp(1, 110), '.arm.right': armUp(-1, 110) } }, // dance
  { face: 'love', parts: { '.arm.left': armUp(1, 160), '.arm.right': armUp(-1, 160), '.bot': [{ transform: 'none' }, { transform: 'translateY(-26px)' }, { transform: 'none' }] } }, // cheer
  { face: 'think', parts: { '.head': [{ rotate: '0deg' }, { rotate: '-14deg', offset: 0.25 }, { rotate: '-14deg', offset: 0.75 }, { rotate: '0deg' }], '.arm.right': armUp(-1, 120) } }, // think
  { face: 'happy', parts: { '.head': ['0 0', '0 20px', '0 -4px', '0 16px', '0 0'].map((t) => ({ translate: t })) } }, // nod
  { face: 'wink', parts: { '.bot': [{ transform: 'none' }, { transform: 'perspective(600px) rotateX(24deg)', offset: 0.4 }, { transform: 'perspective(600px) rotateX(24deg)', offset: 0.6 }, { transform: 'none' }] } }, // bow
];

let bag = [], moveIndex = 0, calm;
/* every line is said once before any of them comes back; the first click always offers help */
function nextLine() {
  if (!bag.length) bag = moveIndex ? LINES.map((_, i) => i).sort(() => Math.random() - 0.5) : [...LINES.keys()].slice(1).sort(() => Math.random() - 0.5).concat(0);
  return LINES[bag.pop()];
}
function wireRobot(stage) {
  const bot = $('.bot', stage), bubble = $('.bubble', stage);
  const act = () => {
    const line = nextLine();
    speakLine(line);
    const move = MOVES[moveIndex++ % MOVES.length];
    clearTimeout(calm);
    stage.dataset.mood = 'smile';
    stage.dataset.face = move.face;
    delete stage.dataset.idle;
    bubble.textContent = line;
    bubble.hidden = false;
    calm = setTimeout(() => { delete stage.dataset.face; bubble.hidden = true; }, 2600);
    if (motionOff()) return;
    bubble.animate([{ opacity: 0, transform: 'translate(-50%, 14px) scale(.7)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }],
      { duration: 350, easing: 'cubic-bezier(.22,1.4,.36,1)' });
    for (const [selector, frames] of Object.entries(move.parts)) {
      const el = selector === '.bot' ? bot : $(selector, stage);
      el.getAnimations().forEach((a) => a.id === 'act' && a.cancel());
      el.animate(frames, { duration: 1200, easing: 'ease-in-out' }).id = 'act';
    }
    sparks($('.scene', stage));
  };
  bot.addEventListener('click', act);
  bot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
}

function sparks(scene) {
  for (let i = 0; i < 12; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark';
    scene.append(dot);
    const angle = (i / 12) * Math.PI * 2, far = 120 + (i % 3) * 35;
    dot.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) scale(0)`, opacity: 0 }],
      { duration: 800, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => dot.remove();
  }
}

/* glass that answers the pointer: the panel tilts toward it and a soft glare follows it */
(() => {
  const SEL = '.dash-left, .dash-card, .dash-tag, .act';
  let cur = null, ev = null, raf = 0;
  const reset = (el) => { ['--tx', '--ty'].forEach((p) => el.style.removeProperty(p)); el.classList.remove('tilting'); };
  const apply = () => {
    raf = 0;
    const el = ev.target.closest?.(SEL);
    if (cur && cur !== el) reset(cur);
    cur = el;
    if (!el) return;
    if (!el.querySelector(':scope > .glare')) el.insertAdjacentHTML('beforeend', '<span class="glare" aria-hidden="true"></span>');
    const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    const k = el.matches('.act') ? 14 : el.matches('.stat2') ? 9 : 5;
    el.style.setProperty('--ty', `${((x - 0.5) * k).toFixed(2)}deg`); el.style.setProperty('--tx', `${((0.5 - y) * k * 0.8).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`); el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    el.classList.add('tilting');
  };
  addEventListener('pointermove', (e) => { ev = e; if (!raf) raf = requestAnimationFrame(apply); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (cur) reset(cur); cur = null; });
})();

/* hovering a ticket projects it as a hologram above the console (robot3d.js listens for smartit:ticket) */
(() => {
  let cur, wait;
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest?.('[data-open], [data-ticket]');
    const id = el ? el.dataset.open || el.dataset.ticket : null;
    if (id === cur) return;
    cur = id; clearTimeout(wait);
    const send = () => window.dispatchEvent(new CustomEvent('smartit:ticket', { detail: id ? (tickets || []).find((t) => t.id === id) || null : null }));
    if (id) wait = setTimeout(() => cur === id && send(), 550); else send();
  });
})();

/* 5. the card you click grows into the page it opens (View Transitions; other browsers keep the normal page swap) */
var heroSrc = null;   // var: render() can run before this line on first load
document.addEventListener('click', (e) => {
  const a = e.target.closest('.act[href^="#/"], .dash-card a[href^="#/"]');
  if (a) heroSrc = { el: a.closest('.act, .dash-card'), t: performance.now() };
}, true);
function render() {
  const h = heroSrc; heroSrc = null;
  if (h && performance.now() - h.t < 1000 && h.el.isConnected && document.startViewTransition) {
    h.el.style.viewTransitionName = 'hero';
    const vt = document.startViewTransition(() => renderNow(true));
    vt.finished.finally(() => { const v = $('#view .view'); if (v) v.style.viewTransitionName = ''; });
    return vt.updateCallbackDone.catch(() => {});
  }
  return renderNow(false);
}

/* 4. the newest ticket update since the last visit is handed to the 3D robot, which flies it in from the bell and reads it */
function announceUpdate() {
  let best = null, bestAt = 0;
  for (const t of tickets || []) { const h = t.history?.at(-1); const at = h ? Date.parse(h.at) || 0 : 0; if (h && at >= bestAt) { best = { t, h }; bestAt = at; } }
  if (!best) return;
  const key = `${best.t.id}|${best.h.at || best.h.text}`;
  if (localStorage.getItem('smartit.lastUpdate') === key) return;
  localStorage.setItem('smartit.lastUpdate', key);
  if (bestAt && Date.now() - bestAt < 20000) return;   // the visitor's own change a moment ago: nothing to announce
  const detail = { id: best.t.id, text: String(best.h.text || best.t.status).replace(/\.$/, ''), title: best.t.title };
  window.__smartitNotify = detail;   // kept until the 3D robot is ready
  window.dispatchEvent(new CustomEvent('smartit:notify', { detail }));
}

/* 2. talk to the robot: speech fills the ask bar, then opens a ticket with it (Web Speech API; Chrome and Edge send the audio to their speech service) */
function voiceAsk(root) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $('#askMic', root), langBtn = $('#askLang', root), input = $('#askInput', root);
  if (!mic) return;
  if (!SR) { mic.hidden = true; langBtn.hidden = true; return; }
  let lang = localStorage.getItem('smartit.voiceLang') || 'en-US', rec = null, heard = '', failed = false;
  const paint = () => { const ar = lang.startsWith('ar'); langBtn.textContent = ar ? 'ع' : 'EN'; langBtn.setAttribute('aria-label', `Speech language: ${ar ? 'Arabic' : 'English'}. Switch`); langBtn.title = ar ? 'Speaking Arabic' : 'Speaking English'; };
  paint();
  langBtn.onclick = () => { lang = lang.startsWith('ar') ? 'en-US' : 'ar-EG'; localStorage.setItem('smartit.voiceLang', lang); paint(); };
  const tell = (state, text = '') => window.dispatchEvent(new CustomEvent('smartit:listen', { detail: { state, text } }));
  mic.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1; heard = ''; failed = false;
    rec.onstart = () => { mic.classList.add('on'); mic.setAttribute('aria-pressed', 'true'); tell('start'); };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) heard += r[0].transcript; else interim += r[0].transcript; }
      const text = `${heard}${interim}`.trim(); input.value = text.slice(0, 100); tell('interim', text);
    };
    rec.onerror = (e) => { failed = true; tell('error', e.error); };
    rec.onend = () => {
      mic.classList.remove('on'); mic.setAttribute('aria-pressed', 'false'); rec = null;
      const text = heard.trim();
      if (failed) return;
      if (!text) { tell('end'); return; }
      tell('done', text);
      setTimeout(() => { location.hash = `#/create?q=${encodeURIComponent(text.slice(0, 100))}&d=${encodeURIComponent(text.slice(0, 1000))}`; }, 1200);
    };
    try { rec.start(); } catch { rec = null; }
  };
}

/* top bar: live clock and AI status chip beside the search */
(() => {
  const bell = document.querySelector('.topbar .bell-wrap'); if (!bell) return;
  const chip = document.createElement('div'); chip.className = 'tb-status'; chip.setAttribute('aria-hidden', 'true');
  chip.innerHTML = '<span class="tb-ai"><i></i>AI Core <b>online</b></span><span class="tb-sep"></span><span class="tb-time">--:--</span><span class="tb-date"></span>';
  bell.before(chip);
  const time = chip.querySelector('.tb-time'), date = chip.querySelector('.tb-date');
  const tick = () => { const d = new Date();
    time.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    date.textContent = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
  tick(); setInterval(tick, 5000);
})();

/* dashboard "AI Core" card: the ontology's five branches with signals flowing into the classifier, and a feed of its latest decisions */
function aiCore(card, tickets) {
  if (!card) return;
  const cv = card.querySelector('.ai-graph'), g = cv.getContext('2d'), feed = card.querySelector('.ai-feed');
  const CATS = [['Network', CAT_COLOR.Network], ['Hardware', CAT_COLOR.Hardware], ['Software', CAT_COLOR.Software], ['Account', CAT_COLOR.Account], ['Platform', CAT_COLOR['University Platform']]];
  const done = tickets.filter((t) => t.category && t.department).slice(-8).reverse();
  let hot = -1, hotT = 0, fi = 0;
  const showFeed = () => {
    if (!done.length) return;
    const t = done[fi++ % done.length]; hot = CATS.findIndex(([c]) => (t.category || '').toLowerCase().startsWith(c.toLowerCase().slice(0, 4))); hotT = performance.now();
    feed.innerHTML = `<span class="k">${t.id}</span><span class="v">${String(t.category).replace(/[<&]/g, '')} → ${String(t.department).replace(/[<&]/g, '')}</span>`;
    feed.classList.remove('in'); void feed.offsetWidth; feed.classList.add('in');
  };
  showFeed(); const feedTimer = setInterval(showFeed, 3200);
  const parts = Array.from({ length: 14 }, (_, i) => ({ e: i % 5, k: Math.random(), v: 0.25 + Math.random() * 0.35 }));
  let W = 0, H = 0, last = 0, raf = 0;
  const size = () => { const d = Math.min(2, (devicePixelRatio || 1) * (window.__fit || 1)); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); };
  const frame = (now) => {
    if (!cv.isConnected) { clearInterval(feedTimer); return; }
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return;   // 30 fps is plenty for a small card
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
    if (!W) size(); if (!W) return;
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.52, RX = W * 0.27, RY = H * 0.38, t = now / 1000;
    const pos = CATS.map((_, i) => { const a = -Math.PI / 2 + i * (Math.PI * 2 / 5) + Math.sin(t * 0.3) * 0.05; return [cx + Math.cos(a) * RX, cy + Math.sin(a) * RY]; });
    const heat = hot >= 0 ? Math.max(0, 1 - (now - hotT) / 2200) : 0;
    // edges between neighbouring branches (the ontology ring) and spokes to the core
    g.lineWidth = 1; g.strokeStyle = 'rgba(120,190,255,.18)'; g.beginPath(); pos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    pos.forEach(([x, y], i) => { const on = i === hot ? heat : 0; g.strokeStyle = on ? CATS[i][1] : 'rgba(120,190,255,.3)'; g.globalAlpha = 0.35 + on * 0.65; g.lineWidth = 1 + on * 1.6;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); });
    g.globalAlpha = 1;
    // signals travelling from each branch into the core
    for (const q of parts) { q.k += q.v * dt; if (q.k > 1) { q.k = 0; q.e = Math.floor(Math.random() * 5); }
      const [x, y] = pos[q.e], px = x + (cx - x) * q.k, py = y + (cy - y) * q.k;
      g.fillStyle = CATS[q.e][1]; g.globalAlpha = Math.sin(q.k * Math.PI); g.beginPath(); g.arc(px, py, 2.2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // the core: classifier rings
    const pul = 0.5 + 0.5 * Math.sin(t * 2.4);
    g.strokeStyle = 'rgba(120,210,255,.9)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 15 + pul * 2, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(120,210,255,.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, 24 + pul * 3, t * 1.4, t * 1.4 + 4.2); g.stroke();
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, 14); cg.addColorStop(0, '#fff'); cg.addColorStop(0.4, '#8fd8ff'); cg.addColorStop(1, 'rgba(40,140,255,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill();
    // branch nodes and their names
    g.font = '600 11.5px Inter, sans-serif'; g.textAlign = 'center';
    pos.forEach(([x, y], i) => { const on = i === hot ? heat : 0, r = 6 + on * 4;
      g.fillStyle = CATS[i][1]; g.shadowColor = CATS[i][1]; g.shadowBlur = 8 + on * 14; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0;
      // names sit beside their node, away from the core
      const right = i === 0 || x > cx + 1; g.textAlign = right ? 'left' : 'right';
      g.fillStyle = on > 0.05 ? '#fff' : 'rgba(210,228,250,.85)'; g.fillText(CATS[i][0], x + (right ? 1 : -1) * (r + 7), y + 4); });
  };
  new ResizeObserver(() => { W = 0; }).observe(cv);
  raf = requestAnimationFrame(frame);
}

/* keep the sidebar highlight on the active link when the sidebar's own layout settles or changes */
(() => { const nav = document.querySelector('.nav'); if (!nav) return;
  new ResizeObserver(() => moveIndicator()).observe(nav); document.fonts?.ready.then(moveIndicator); addEventListener('load', moveIndicator); })();


/* System Status card: measures the real round trip to the server (GET /api/me, read-only) every 20 s */
function sysStatus(card) {
  if (!card) return;
  const f = (k) => card.querySelector(`[data-sys="${k}"]`);
  const check = async () => {
    if (!card.isConnected) return clearInterval(timer);
    const t0 = performance.now(); let ok = false;
    try { const r = await fetch(`${CONFIG.API_BASE}/me`, { cache: 'no-store' }); ok = r.ok || r.status === 401; } catch { ok = false; }
    const ms = Math.round(performance.now() - t0), d = new Date();
    card.classList.toggle('down', !ok);
    f('head').textContent = ok ? 'All Systems Operational' : 'Server not responding';
    f('sub').textContent = ok ? 'Help desk services are responding' : 'Retrying every 20 seconds';
    f('ms').textContent = ok ? `${ms} ms` : 'offline';
    f('open').textContent = String((tickets || []).filter((x) => !['Resolved', 'Closed'].includes(x.status)).length);
    f('at').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const timer = setInterval(check, 20000); check();
}

/* a short burst of light from the button when a ticket is solved */
function celebrate(from) {
  if (motionOff()) return;
  const r = from.getBoundingClientRect(), z = window.__fit || 1, x0 = (r.left + r.width / 2) * z, y0 = (r.top + r.height / 2) * z;
  const cv = document.createElement('canvas'); cv.className = 'confetti'; cv.width = innerWidth; cv.height = innerHeight;
  document.body.append(cv); const g = cv.getContext('2d');
  const cols = ['#3ddc97', '#5fc8ff', '#ffffff', '#a78bfa', '#f5a524'];
  const P = Array.from({ length: 70 }, () => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 5 + Math.random() * 7;
    return { x: x0, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 3 + Math.random() * 4, c: cols[Math.random() * cols.length | 0], r: Math.random() * 6, w: (Math.random() - .5) * .3 }; });
  const t0 = performance.now();
  const step = (now) => { const k = (now - t0) / 1400; g.clearRect(0, 0, cv.width, cv.height);
    if (k >= 1) return cv.remove();
    for (const p of P) { p.vy += .22; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.w;
      g.save(); g.globalAlpha = 1 - k * k; g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
    requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* nothing animates while the tab is in the background */
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('tab-hidden', document.hidden));

/* the top bar gets a backing only once the page has scrolled */
(() => { const set = () => document.body.classList.toggle('scrolled', scrollY > 8); addEventListener('scroll', set, { passive: true }); addEventListener('hashchange', () => setTimeout(set, 50)); set(); })();
