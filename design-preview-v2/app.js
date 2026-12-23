/* QuotaCell app prototype — sample data only, no chain access. */
{
const RESERVE = 73, MIN_PAY = 61, MIN_DEPOSIT = 73, SETUP = 600, LOCKED_AFTER_CLOSE = 134;

/* ---------- Icons (one stroke set) ---------- */
const P = {
  home:'<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M17.5 14.5c2.2.3 3.6 2 4 4.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  wallet:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>',
  pocket:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>',
  up:'<path d="M7 17 17 7M9 7h8v8"/>',
  down:'<path d="M17 7 7 17M15 17H7V9"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  x:'<path d="M7 7l10 10M17 7 7 17"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pause:'<path d="M9 6v12M15 6v12"/>',
  play:'<path d="M8 5.5v13l10-6.5Z"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  chev:'<path d="m8 10 4 4 4-4"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16v.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  swap:'<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  sliders:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  store:'<path d="M4 9 5.5 4h13L20 9M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M4 9h16M9 20v-6h6v6"/>',
  close:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M9 11h6"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const I = (n, s) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${P[n] || ''}</svg>`;

/* ---------- Helpers ---------- */
const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString('en-US');
const ck = (n, cls = '') => `<span class="num ${cls}">${fmt(n)}</span>`;
const short = (a, h = 10, t = 6) => a.length > h + t + 1 ? a.slice(0, h) + '…' + a.slice(-t) : a;
const hex = () => '0x' + Array.from({length:64}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const pad = n => String(n).padStart(2, '0');
const clock = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const today = new Date();
const dayStr = d => {
  const t = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === today.toDateString()) return 'Today, ' + t;
  return d.toLocaleDateString('en-US', {month:'short', day:'numeric'}) + ', ' + t;
};
const ago = days => { const d = new Date(today); d.setDate(d.getDate() - days); return d; };
const at = (d, h, m) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };

/* ---------- Sample data (shaped like the public demo Pocket) ---------- */
const ADDR = {
  owner:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2k7lq0yxr4qhmnd8g9h2t4y7vz8w3c5s0dz',
  maya:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqf7m3a9x5c2l8u0q6n4r1k7w2y9e3t5j8p0h',
  tomas:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqt2v6b8n0m3c5x7z9l1k4j6h8g0f2d4s6a8q',
  host:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqd9h4k2s7t5v3w1x8y6z4a2c0e8g6i4k2m0o',
  design:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqw3e5r7t9y1u3i5o7p9a1s3d5f7g9h1j3k5l'
};
const mkPockets = () => [{
  id:'studio', name:'Studio operations', purpose:'Infrastructure bills and design contractor payouts', balance:739, shared:600, closed:false,
  owner:{name:'Ada Park', addr:ADDR.owner},
  sp:[
    {id:'a', name:'Maya Chen', title:'Ops lead', addr:ADDR.maya, limit:400, cap:150, used:180, active:true, payee:{name:'Hosting provider', addr:ADDR.host}},
    {id:'b', name:'Tomás Ruiz', title:'Project manager', addr:ADDR.tomas, limit:300, cap:100, used:81, active:true, payee:{name:'Design contractor', addr:ADDR.design}}
  ],
  activity:[
    {kind:'pay', who:'b', amount:75, date:at(today, 9, 12), state:'confirming', hash:hex()},
    {kind:'pay', who:'a', amount:61, date:at(ago(3), 11, 48), state:'confirmed', hash:hex(), block:18402117},
    {kind:'pay', who:'b', amount:81, date:at(ago(10), 14, 20), state:'confirmed', hash:hex(), block:18361554},
    {kind:'pay', who:'a', amount:119, date:at(ago(16), 9, 5), state:'confirmed', hash:hex(), block:18322903},
    {kind:'fund', who:'owner', amount:1000, date:at(ago(20), 10, 31), state:'confirmed', hash:hex(), block:18297740},
    {kind:'create', who:'owner', amount:SETUP, date:at(ago(20), 10, 14), state:'confirmed', hash:hex(), block:18297688}
  ]
}];

let S = {
  role:'owner', connected:true, outcome:'ok', pocket:'studio', view:'overview', filter:'all',
  pockets:mkPockets(), menu:false, switcher:false, modal:null, explain:{},
  c:null
};
const freshDraft = () => ({
  step:0, name:'Community grants', purpose:'Monthly payouts to two grant programmes', shared:1000,
  sp:[
    {name:'Kwame Mensah', payee:'Grants multisig', addr:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqg8r4n2t6w0y4u2i8o6p4a2s0d8f6', limit:600, cap:200, inv:'joined', wallet:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqk2m4n6b8v0c2x4z6l8k0j2h4g6'},
    {name:'Lina Haddad', payee:'Event venue', addr:'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqv7c9x1z3l5k7j9h1g3f5d7s9a1', limit:400, cap:100, inv:'none', wallet:''}
  ]
});
S.c = freshDraft();

const pk = () => S.pockets.find(p => p.id === S.pocket);
const reserveOf = p => p.balance > 0 ? RESERVE : 0;
function derive(p) {
  const sharedUsed = p.sp.reduce((a, s) => a + s.used, 0);
  const sharedLeft = Math.max(0, p.shared - sharedUsed);
  const funds = Math.max(0, p.balance - reserveOf(p));
  const personal = p.sp.filter(s => s.active).reduce((a, s) => a + Math.max(0, s.limit - s.used), 0);
  const opts = [['the shared limit', sharedLeft], ['the balance', funds], ["spenders' personal limits", personal]];
  const min = opts.reduce((m, o) => o[1] < m[1] ? o : m);
  return {sharedUsed, sharedLeft, funds, personal, avail:p.closed ? 0 : min[1], bind:min[0]};
}
function canPay(p, s) {
  const d = derive(p);
  const opts = [['your per-payment cap', s.cap], ['your personal limit', Math.max(0, s.limit - s.used)], ['the shared limit', d.sharedLeft], ["the Pocket's balance", d.funds]];
  const min = opts.reduce((m, o) => o[1] < m[1] ? o : m);
  return {max:(!s.active || p.closed) ? 0 : min[1], bind:min[0], opts};
}
const who = (p, id) => id === 'owner' ? {name:p.owner.name, initial:p.owner.name[0], cls:'o'} :
  (s => ({name:s.name, initial:s.name[0], cls:s.id === 'b' ? 'b' : '', s}))(p.sp.find(s => s.id === id));
/* Names and purposes live on the owner's device only. The public sees the Pocket by its on-chain id. */
const pocketId = p => short((p.activity.find(a => a.kind === 'create') || {hash:'0x' + p.id.padEnd(8, '0')}).hash, 6, 4);
const title = p => S.role === 'visitor' ? 'Pocket ' + pocketId(p) : p.name;
/* Names are labels the owner typed. A spender's invite carries their own name and payee label, nothing about the other slot. */
const known = (p, s) => S.role === 'owner' || (S.role === 'spender' && s === p.sp[0]);
const visitorName = (p, s) => known(p, s) ? s.name : 'Spender ' + (p.sp.indexOf(s) + 1);
const firstOf = (p, s) => known(p, s) ? s.name.split(' ')[0] : 'Spender ' + (p.sp.indexOf(s) + 1);
const payeeOf = (p, s) => known(p, s) ? s.payee.name : short(s.payee.addr, 8, 4);
const avOf = (p, s) => known(p, s) ? esc(s.name[0]) : p.sp.indexOf(s) + 1;
const GUEST = 'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqy4n7c2b9v6m1x3z5k8j0h2g4f6d8s0';
const me = p => S.role === 'owner' ? {name:p.owner.name, addr:p.owner.addr, role:'Owner'} : S.role === 'spender' ? {name:p.sp[0].name, addr:p.sp[0].addr, role:'Spender'} : S.connected ? {name:'Your wallet', addr:GUEST, role:'Not in this Pocket'} : null;

/* ---------- Routing ---------- */
const VIEWS = ['overview', 'activity', 'people', 'create'];
function route() {
  const h = location.hash.slice(1);
  if (h === 'spender' || h === 'visitor' || h === 'owner') { S.role = h; S.connected = h !== 'visitor'; S.view = 'overview'; }
  else S.view = VIEWS.includes(h) ? h : 'overview';
  if (S.view === 'create' && S.role !== 'owner') { S.role = 'owner'; S.connected = true; }
  S.menu = false; S.switcher = false;
  const m = S.modal;
  if (m && !(m.type === 'tx' && !m.done && !m.fail && !m.slow)) S.modal = null;
  render();
  $('view').focus({preventScroll:true});
  window.scrollTo(0, 0);
}
const go = v => { if (location.hash.slice(1) === v) route(); else location.hash = v; };

/* ---------- Shell ---------- */
function renderShell() {
  const p = pk();
  const pending = p.activity.filter(a => a.state === 'confirming' && (S.role === 'owner' || (S.role === 'spender' && a.who === p.sp[0].id))).length;
  const items = [['overview', 'Overview', 'home'], ['activity', 'Activity', 'list'], ['people', 'People & limits', 'users'], ['create', 'New Pocket', 'plus']];
  const visible = S.role === 'owner' ? items : items.slice(0, 3);
  $('side-nav').innerHTML = visible.map(([v, l, i]) => `<a href="#${v}" ${S.view === v ? 'aria-current="page"' : ''}>${I(i)}${l}${v === 'activity' && pending ? `<span class="count">${pending}</span>` : ''}</a>`).join('');
  $('bnav').className = 'bnav' + (visible.length === 3 ? ' three' : '');
  $('bnav').innerHTML = visible.map(([v, l, i]) => `<a href="#${v}" ${S.view === v ? 'aria-current="page"' : ''}>${I(i)}${l.replace(' & limits', '')}</a>`).join('');
  const canSwitch = S.role === 'owner';
  $('pocket-switch').disabled = !canSwitch;
  $('side-chev').innerHTML = canSwitch ? I('chev') : '';
  $('side-ico').innerHTML = I('pocket');
  $('side-name').textContent = title(p);
  $('side-role').textContent = (S.role === 'owner' ? 'Owner' : S.role === 'spender' ? 'Spender' : 'Public view') + (p.closed ? ' · Closed' : ` · ${fmt(p.balance)} CKB`);
  $('side-pockets').innerHTML = S.role === 'owner' && S.pockets.length > 1 ? `<p class="lbl">Your Pockets</p>${S.pockets.map(x => `<button class="pk" type="button" data-pocket="${x.id}" aria-current="${x.id === S.pocket}"><i class="${x.closed ? 'off' : x.balance === 0 ? 'wait' : ''}"></i><div><b>${esc(x.name)}</b><span>${x.closed ? 'Closed' : fmt(x.balance) + ' CKB'}</span></div></button>`).join('')}` : '';
  const m = me(p);
  $('acct-slot').innerHTML = S.connected && m
    ? `<button class="acct" type="button" id="acct-btn" aria-expanded="${S.menu}" aria-haspopup="menu"><span class="av sm ${S.role === 'owner' ? 'o' : ''}">${esc(m.name[0])}</span><div><b>${esc(m.name)}</b><span>${short(m.addr, 8, 4)}</span></div></button>`
    : S.view === 'overview' ? '' : `<button class="btn primary sm" type="button" id="connect-btn">${I('wallet', 16)}Connect wallet</button>`;
  for (const b of document.querySelectorAll('#ctl-role button')) b.setAttribute('aria-pressed', b.dataset.v === S.role);
  for (const b of document.querySelectorAll('#ctl-out button')) b.setAttribute('aria-pressed', b.dataset.v === S.outcome);
  $('proto-chev').innerHTML = I('chev', 18);
  $('proto-ico').innerHTML = I('sliders', 17);
}

/* ---------- Views ---------- */
let lastBoard = '';
const firstPaint = key => { const f = key !== lastBoard; lastBoard = key; return f; };
const cap1 = t => t[0].toUpperCase() + t.slice(1);

/* The shared limit as cells: the same object people met on the landing page */
function board(p, d, opts = {}) {
  const unit = p.shared <= 800 ? 10 : Math.ceil(p.shared / 80 / 10) * 10, n = Math.ceil(p.shared / unit);
  const vis = S.role === 'visitor';
  const seq = [];
  p.sp.forEach(s => { for (let i = 0; i < Math.round(s.used / unit); i++) seq.push((s.id === 'b' ? 't' : 'm') + (s.active || p.closed ? '' : ' off')); });
  const pend = p.closed ? [] : p.activity.filter(a => a.state === 'confirming' && a.kind === 'pay');
  const pendAmt = pend.reduce((t, a) => t + a.amount, 0);
  for (let i = 0; i < Math.round(pendAmt / unit); i++) seq.push('p');
  const used = Math.min(seq.length, n), leftCells = n - used;
  const funded = p.closed ? leftCells : Math.min(leftCells, Math.floor(d.funds / unit));
  const cls = Array.from({length:n}, (_, i) => (i < used ? seq[i] : i < used + funded ? '' : 'u') + (p.closed ? ' gone' : ''));
  const anim = firstPaint(p.id + S.role + S.view + (p.closed ? 'c' : '') + (p.balance ? '' : 'e'));
  const cells = cls.map((c, i) => `<i class="c ${c}${anim ? ' pop' : ''}" style="--d:${(i * 14)}ms"></i>`).join('');
  const unfunded = p.closed ? 0 : (leftCells - funded) * unit;
  const name = s => esc(firstOf(p, s));
  const lg = p.closed ? `${p.sp.map(s => `<span><i class="c ${s.id === 'b' ? 't' : 'm'}"></i>${name(s)} spent ${fmt(s.used)}</span>`).join('')}<span class="end">Closed. No more payments.</span>` : [
    ...p.sp.map(s => `<span><i class="c ${s.id === 'b' ? 't' : 'm'}${s.active ? '' : ' off'}"></i>${name(s)} ${fmt(s.used)}${s.active ? '' : ' · paused'}</span>`),
    pendAmt ? `<span><i class="c p"></i>Confirming ${fmt(pendAmt)}</span>` : '',
    unfunded > 0 ? `<span><i class="c u"></i>Not funded ${fmt(unfunded)}</span>` : '',
    `<span class="end"><b class="num">${fmt(d.sharedLeft)}</b>&nbsp;left of ${fmt(p.shared)}</span>`].join('');
  return `<div class="board"><p class="cap"><span>Shared limit · lifetime</span><span>1 cell = ${unit} CKB</span></p>
    <div class="cells" role="img" aria-label="Shared limit: ${fmt(d.sharedUsed)} of ${fmt(p.shared)} CKB used${pendAmt ? `, ${fmt(pendAmt)} confirming` : ''}">${cells}</div>
    <div class="lg">${lg}</div></div>`;
}

function activityRows(p, list, opts = {}) {
  const vis = S.role === 'visitor';
  const row = a => {
    const w = who(p, a.who), pay = a.kind === 'pay', s = w.s;
    const first = w.name.split(' ')[0];
    const title = pay ? `${firstOf(p, s)} paid ${payeeOf(p, s)}`
      : a.kind === 'fund' ? `${vis ? 'Owner' : first} added money`
      : a.kind === 'create' ? 'Pocket created'
      : a.kind === 'pause' ? `Spending paused for ${a.target}`
      : a.kind === 'resume' ? `Spending resumed for ${a.target}`
      : a.kind === 'raise' ? 'Limits raised'
      : a.kind === 'close' ? 'Pocket closed'
      : a.kind === 'late' ? 'Late deposit arrived'
      : a.kind === 'recover' ? 'Swept back to the owner' : 'Update';
    const inflow = a.kind === 'fund' || a.kind === 'late';
    const pin = pay ? (s.id === 'b' ? 'b' : 'a') : inflow ? 'in' : 'o';
    const sign = pay || a.kind === 'recover' ? '−' : inflow ? '+' : '';
    const amt = a.amount ? `<span class="${inflow ? 'pos' : a.kind === 'create' ? 'mute' : ''}">${sign}${fmt(a.amount)}<small>CKB</small></span>` : '';
    const st = a.state === 'confirming' ? '<span class="chip warn"><i></i>Confirming</span>' : a.state === 'failed' ? '<span class="chip bad"><i></i>Not sent</span>' : '';
    const sub = a.kind === 'create' ? 'Setup deposit · outside the balance' : a.kind === 'close' ? 'Returned to the owner' : a.kind === 'late' ? 'Sent after closing' : a.kind === 'recover' ? 'Late deposit recovered' : pay && a.state === 'confirming' ? 'Waiting for a block' : '';
    const bal = opts.running ? `<span class="bal">${run.has(a) && a.kind !== 'create' ? fmt(run.get(a)) : '—'}</span>` : '';
    return `<button class="arow${opts.running ? ' run' : ''}" type="button" data-tx="${p.activity.indexOf(a)}"><span class="when">${opts.byDay ? clock(a.date).slice(0, 5) : dayStr(a.date)}</span><span class="pin ${pin}"></span><span><b>${esc(title)}</b><span class="meta">${sub}<span class="mob">${sub ? ' · ' : ''}${opts.byDay && a.state !== 'confirming' ? clock(a.date).slice(0, 5) : dayStr(a.date)}</span></span>${a.state === 'confirming' ? '<div class="pending-strip"><span></span></div>' : ''}</span><span class="amt">${amt}${st ? '<br>' + st : ''}</span>${bal}</button>`;
  };
  const run = opts.running ? runningBalance(p) : null;
  const pend = list.filter(a => a.state === 'confirming'), done = list.filter(a => a.state !== 'confirming');
  if (!list.length) return `<div class="act"><p class="empty">Nothing here yet.</p></div>`;
  const head = opts.running ? `<div class="ahead"><span>Time</span><span></span><span>Description</span><span>Amount</span><span>Balance after</span></div>` : '';
  if (opts.byDay) {
    const days = [];
    done.forEach(a => { const k = a.date.toDateString(), g = days.find(x => x.k === k); g ? g.list.push(a) : days.push({k, d:a.date, list:[a]}); });
    const label = d => d.toDateString() === today.toDateString() ? 'Today' : d.toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'});
    return `<div class="act">${head}${pend.length ? `<h3>In progress</h3>${pend.map(row).join('')}` : ''}${days.map(g => `<h3>${label(g.d)}</h3>${g.list.map(row).join('')}`).join('')}</div>`;
  }
  return `<div class="act">${pend.length ? `<h3>In progress</h3>${pend.map(row).join('')}` : ''}${done.length ? `${opts.label === false ? '' : `<h3>${opts.label || 'Completed'}</h3>`}${done.slice(0, opts.limit || 99).map(row).join('')}` : ''}</div>`;
}

/* Balance after each confirmed entry, worked backwards from today's balance */
function runningBalance(p) {
  const out = new Map();
  let bal = p.balance + (p.late || 0);
  for (const a of p.activity) {
    if (a.state !== 'confirmed') continue;
    out.set(a, bal);
    bal = a.kind === 'pay' ? bal + a.amount : a.kind === 'fund' || a.kind === 'late' ? bal - a.amount
      : a.kind === 'recover' ? bal + a.amount : a.kind === 'close' ? Math.max(0, a.amount - 466) : a.kind === 'create' ? 0 : bal;
  }
  return out;
}

function spenderCol(p, s) {
  const left = Math.max(0, s.limit - s.used), cp = canPay(p, s), vis = S.role === 'visitor', own = S.role === 'owner' && !p.closed;
  const status = p.closed ? '<span class="chip"><i></i>Closed</span>' : s.active ? '<span class="chip good"><i></i>Can spend</span>' : '<span class="chip"><i></i>Paused</span>';
  return `<article class="sp ${s.active ? '' : 'paused'}">
    <div class="row1"><span class="av ${s.id === 'b' ? 'b' : ''}">${vis ? p.sp.indexOf(s) + 1 : esc(s.name[0])}</span><div><b>${esc(visitorName(p, s))}</b><span>${vis ? short(s.addr, 8, 4) : esc(s.title)}</span></div>${status}</div>
    <div class="left"><strong class="num">${fmt(left)}<small>CKB left</small></strong><span>${fmt(s.used)} of ${fmt(s.limit)} spent</span></div>
    <div class="meter"><span class="${s.id === 'b' ? 'b' : 'a'}" style="width:${Math.min(100, s.used / s.limit * 100)}%"></span></div>
    <dl>
      <dt>Can pay right now</dt><dd>${s.active && !p.closed ? fmt(cp.max) + ' CKB' : '—'}</dd>
      <dt>Largest single payment</dt><dd>${fmt(s.cap)} CKB</dd>
      <dt>Pays only</dt><dd>${vis ? '' : esc(s.payee.name)}<code>${short(s.payee.addr, 12, 6)}</code></dd>
    </dl>
    ${own ? `<div class="acts"><button class="toggle" type="button" role="switch" aria-checked="${s.active}" data-act="${s.active ? 'pause' : 'raise'}" data-sp="${s.id}"><span class="sw ${s.active ? '' : 'off'}"></span>${s.active ? 'Spending on' : 'Paused · tap to resume'}</button><button class="linkbtn" type="button" data-act="raise">Raise limits</button></div>` : ''}
  </article>`;
}

/* Spenders as a list, like a budget table: limit used, cap, payee, what they can pay now */
function spenderTable(p) {
  const vis = S.role === 'visitor', own = S.role === 'owner' && !p.closed;
  const rows = p.sp.map(s => {
    const cp = canPay(p, s), left = Math.max(0, s.limit - s.used), pct = Math.min(100, s.used / s.limit * 100), b = s.id === 'b';
    const status = own ? `<button class="toggle" type="button" role="switch" aria-checked="${s.active}" data-act="${s.active ? 'pause' : 'raise'}" data-sp="${s.id}" aria-label="${s.active ? 'Pause' : 'Resume'} ${esc(s.name)}"><span class="sw ${s.active ? '' : 'off'}"></span>${s.active ? 'On' : 'Paused'}</button>`
      : p.closed ? '<span class="chip"><i></i>Closed</span>' : s.active ? '<span class="chip good"><i></i>Can spend</span>' : '<span class="chip"><i></i>Paused</span>';
    return `<tr class="${s.active || p.closed ? '' : 'paused'}">
      <td class="nm"><div class="who"><span class="av ${b ? 'b' : ''}">${avOf(p, s)}</span><div><b>${esc(visitorName(p, s))}</b><span>${!known(p, s) || !s.title ? short(s.addr, 8, 4) : esc(s.title)}</span></div></div></td>
      <td class="st" data-l="">${status}</td>
      <td class="wide" data-l="Personal limit"><div class="spent"><span><b>${fmt(s.used)}</b> of ${fmt(s.limit)} spent</span>${p.closed ? '' : `<span>${fmt(left)} left</span>`}</div><div class="meter"><span class="${b ? 'b' : 'a'}" style="width:${pct}%"></span></div></td>
      <td data-l="Pays only">${known(p, s) ? `<span class="t">${esc(s.payee.name)}</span>` : ''}<code>${short(s.payee.addr, 8, 4)}</code></td>
      ${p.closed ? '' : `<td class="r" data-l="Per payment">${fmt(s.cap)}</td>`}
      ${p.closed ? '' : `<td class="r" data-l="Can pay now">${!s.active ? '—' : p.balance === 0 ? '<span class="chip warn"><i></i>Needs funds</span>' : `<b style="font-weight:500">${fmt(cp.max)}</b>`}</td>`}
    </tr>`;
  }).join('');
  return `<section class="panel"><header class="ph2"><h2>Spenders</h2>${S.role === 'owner' ? `<div class="end"><a href="#people">People &amp; limits ${I('arrow')}</a></div>` : ''}</header>
    <div class="tscroll"><table class="stable"><thead><tr><th>Spender</th><th>${own ? 'Spending' : 'Status'}</th><th>${p.closed ? 'Spent' : 'Personal limit'}</th><th>Pays only</th>${p.closed ? '' : '<th class="r">Per payment</th><th class="r">Can pay now</th>'}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

function aboutPanel(p) {
  const c = p.activity.find(a => a.kind === 'create'), vis = S.role === 'visitor';
  const created = c ? c.date.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '—';
  return `<section class="panel"><header class="ph2"><h2>About this Pocket</h2></header><dl class="kv">
    <div><dt>Owner</dt><dd>${vis ? `<code>${short(p.owner.addr, 8, 4)}</code>` : esc(p.owner.name)}</dd></div>
    <div><dt>Shared limit</dt><dd>${fmt(p.shared)} CKB<small>Lifetime, both spenders</small></dd></div>
    <div><dt>Created</dt><dd>${created}</dd></div>
    <div><dt>Setup deposit</dt><dd>${SETUP} CKB<small>${p.closed ? `466 returned · ${LOCKED_AFTER_CLOSE} locked` : '466 back on close'}</small></dd></div>
    <div><dt>Network</dt><dd>Pudge testnet</dd></div>
    ${c ? `<div><dt>On chain</dt><dd><a href="https://testnet.explorer.nervos.org/transaction/${c.hash}" target="_blank" rel="noreferrer">${short(c.hash, 6, 4)} ${I('ext')}</a></dd></div>` : ''}
  </dl></section>`;
}

/* Owner actions. The primary one is the action that would raise "available" right now. */
function ownerActs(primary, skip = '') {
  const b = {fund:[`${I('plus', 16)}Add money`, 'fund'], raise:[`${I('sliders', 16)}Raise limits`, 'raise']};
  const order = primary === 'fund' ? ['fund', 'raise'] : ['raise', 'fund'];
  return `<div class="acts">${order.filter(k => k !== skip).map((k, i) => `<button class="btn ${i === 0 && k === primary ? 'primary' : 'secondary'}" type="button" data-act="${b[k][1]}">${b[k][0]}</button>`).join('')}<button class="btn secondary" type="button" data-act="share">${I('link', 16)}Share</button><button class="btn ghost" type="button" data-act="close">Close Pocket</button></div>`;
}

function headOf(p, sub, acts = '') {
  return `<div class="page-head"><div><h1>${esc(title(p))}</h1><p class="sub">${sub}</p></div>${acts}</div>`;
}

function vOverview() {
  const p = pk(), d = derive(p), pend = p.activity.find(a => a.state === 'confirming');
  if (S.role === 'spender') return vSpender(p, d, pend);
  const vis = S.role === 'visitor';
  if (p.balance === 0 && !p.closed && !vis) return vEmpty(p);
  const ex = S.explain;
  const why = d.avail === d.sharedLeft ? `Capped by <b>the shared limit</b>.`
    : d.bind === 'the balance' ? `Capped by <b>the balance</b>. Add money to unlock ${fmt(Math.min(d.sharedLeft, d.personal) - d.funds)} more.`
    : (() => { const off = p.sp.filter(s => !s.active), on = p.sp.filter(s => s.active), nm = s => esc(S.role === 'visitor' ? visitorName(p, s) : s.name.split(' ')[0]);
        if (!on.length) return `<b>Every spender is paused.</b>`;
        if (off.length) return `Capped by <b>${on.map(nm).join(' and ')}'s limit</b>. ${off.map(nm).join(' and ')} is paused.`;
        return `Capped by <b>spenders' personal limits</b>.`; })();
  const acts = vis ? `<div class="acts"><button class="btn secondary" type="button" data-act="share">${I('link', 16)}Copy link</button></div>`
    : p.closed ? '' : ownerActs(d.bind === 'the balance' ? 'fund' : 'raise');
  const status = p.closed ? '<span class="chip"><i></i>Closed</span>' : '<span class="chip good"><i></i>Active</span>';
  const pw = pend && who(p, pend.who);
  return `${headOf(p, `${status}<span>${vis ? 'Public view' : esc(p.purpose)}</span>`, acts)}
  ${vis ? (S.connected
    ? `<div class="live info"><span class="dot"></span><div><b>This wallet isn't part of this Pocket.</b></div><a class="btn primary sm" href="#create">Make your own Pocket</a></div>`
    : `<div class="live info"><span class="dot"></span><div><b>Names and purpose are private.</b> <span>Balances and limits are public on chain.</span></div><button class="btn primary sm" type="button" data-act="connect">Connect wallet</button></div>`) : ''}
  ${pend && !vis ? `<div class="live"><span class="dot"></span><div><b>${pend.kind === 'pay' ? `${esc(pw.name.split(' ')[0])}'s ${fmt(pend.amount)} CKB payment is confirming` : pend.kind === 'fund' ? `Your ${fmt(pend.amount)} CKB deposit is confirming` : 'Your change is confirming'}</b> <span>· sent ${dayStr(pend.date).replace('Today, ', '')}</span></div><button class="btn ghost sm" type="button" data-tx="${p.activity.indexOf(pend)}">Track</button></div>` : ''}
  ${p.closed ? vClosed(p, d) : `
  <section class="inst" aria-labelledby="avail-l"><div class="wrap">
    <div>
      <p class="k" id="avail-l">Available to spend now</p>
      <p class="big num">${fmt(d.avail)}<small>CKB</small></p>
      <p class="why">${why}</p>
      <dl class="facts">
        <div><dt>Balance</dt><dd>${fmt(p.balance)}<small>CKB</small></dd></div>
        <div><dt>Held by network <button class="tip" type="button" data-explain="reserve" aria-expanded="${!!ex.reserve}" aria-label="Why is CKB held back?">${I('info')}</button></dt><dd>${fmt(reserveOf(p))}<small>CKB</small></dd></div>
        <div><dt>Confirming</dt><dd>${fmt(p.activity.filter(a => a.state === 'confirming' && a.kind === 'pay').reduce((t, a) => t + a.amount, 0))}<small>CKB</small></dd></div>
      </dl>
      ${ex.reserve ? `<p class="explain">Every CKB cell must hold enough CKB for its own storage. These ${RESERVE} CKB return to the owner on close.</p>` : ''}
    </div>
    ${board(p, d)}
  </div></section>`}
  <div class="stack">
  ${spenderTable(p)}
  <div class="duo">
    <section class="panel"><header class="ph2"><h2>Recent activity</h2><div class="end"><a href="#activity">See all ${I('arrow')}</a></div></header>${activityRows(p, p.activity, {limit:5, label:false})}</section>
    ${aboutPanel(p)}
  </div></div>`;
}

function vSpender(p, d) {
  const s = p.sp[0], c = canPay(p, s), left = Math.max(0, s.limit - s.used);
  const mine = p.activity.filter(a => a.who === s.id);
  const rows = [['Largest single payment', s.cap, 'your per-payment cap'], ['Your limit left', left, 'your personal limit'], ['Shared limit left', d.sharedLeft, 'the shared limit'], ['Pocket balance', d.funds, "the Pocket's balance"]];
  const scale = Math.max(1, ...rows.map(r => r[1]));
  const win = s.active && !p.closed ? c.bind : '';
  const anim = firstPaint(p.id + 'spender' + S.view);
  const why = p.closed ? 'This Pocket is closed. No more payments can be made from it.'
    : !s.active ? `${esc(p.owner.name)} paused payments from your wallet. Past payments aren't affected. Ask them to turn it back on.`
    : `in one payment. Capped by <b>${c.bind}</b>.`;
  return `${headOf(p, `<span class="chip brand"><i></i>You can spend here</span><span>Owned by ${esc(p.owner.name)}</span>`)}
  <section class="inst ${s.active && !p.closed ? '' : 'deny'}" aria-labelledby="pay-l"><div class="wrap">
    <div>
      <p class="k" id="pay-l">${s.active && !p.closed ? 'You can pay up to' : 'Your spending is paused'}</p>
      <p class="big num">${fmt(c.max)}<small>CKB</small></p>
      <p class="why">${why}</p>
      <div class="cta"><button class="btn white" type="button" data-act="pay" ${c.max < MIN_PAY ? 'disabled' : ''}>Pay ${esc(s.payee.name)} ${I('arrow', 17)}</button></div>
    </div>
    <div>
      <p class="k" style="margin-bottom:22px">The smallest rule wins</p>
      <div class="rules-wrap">
        <div class="rules">${rows.map(([k, v, key]) => `<div class="rl ${key === win ? 'win' : ''}"><span>${k}</span><div class="tr"><span style="width:${v / scale * 100}%${anim ? ';animation:grow 1.1s cubic-bezier(.2,.8,.2,1) both' : ''}"></span></div><em>${fmt(v)}</em></div>`).join('')}</div>
        ${win ? `<div class="track-zone"><span class="line" style="--x:${c.max / scale * 100}%" data-l="Most you can pay · ${fmt(c.max)}"></span></div>` : ''}
      </div>
    </div>
  </div></section>
  <div class="sh"><h2>Payee</h2></div>
  <div class="payee panel"><div><b>${esc(s.payee.name)}</b><code>${short(s.payee.addr, 18, 8)}</code></div><p>${I('lock')}<span>Set by ${esc(p.owner.name)}. No other address works.</span></p></div>
  <div class="sh"><h2>Your payments</h2><p>${fmt(s.used)} of ${fmt(s.limit)} CKB spent</p></div>
  ${activityRows(p, mine, {label:false})}`;
}

function vEmpty(p) {
  const d = derive(p);
  const need = Math.min(p.shared, p.sp.reduce((t, s) => t + s.limit, 0)) + RESERVE;
  return `${headOf(p, `<span class="chip warn"><i></i>Needs funds</span><span>${esc(p.purpose)}</span>`, ownerActs('fund', 'fund'))}
  <section class="inst"><div class="wrap">
    <div>
      <p class="k">Available to spend now</p>
      <p class="big num">0<small>CKB</small></p>
      <p class="why">Add <b>${fmt(need)} CKB</b> to unlock everything. ${RESERVE} of it is held by the network.</p>
      <div class="cta"><button class="btn white" type="button" data-act="fund">${I('plus', 17)}Add money</button></div>
    </div>
    ${board(p, d)}
  </div></section>
  <div class="stack">${spenderTable(p)}
  <div class="duo"><section class="panel"><header class="ph2"><h2>Activity</h2></header>${activityRows(p, p.activity)}</section>${aboutPanel(p)}</div></div>`;
}

function vClosed(p, d) {
  const c = p.activity.find(a => a.kind === 'close');
  const back = c ? c.amount : 0;
  return `<section class="inst deny" aria-labelledby="closed-l"><div class="wrap">
    <div>
      <p class="k" id="closed-l">Closed · returned to ${esc(S.role === 'visitor' ? 'the owner' : p.owner.name)}</p>
      <p class="big num">${fmt(back)}<small>CKB</small></p>
      <p class="why">No more payments. <b>${LOCKED_AFTER_CLOSE} CKB</b> stays locked with the closed record.</p>
      <dl class="facts">
        <div><dt>Balance returned</dt><dd>${fmt(Math.max(0, back - 466))}<small>CKB</small></dd></div>
        <div><dt>Setup released</dt><dd>466<small>CKB</small></dd></div>
        <div><dt>Stays locked</dt><dd>${LOCKED_AFTER_CLOSE}<small>CKB</small></dd></div>
      </dl>
      ${p.late ? `<div class="late"><span class="dot"></span><div><b>${fmt(p.late)} CKB arrived after closing.</b> <span>${S.role === 'owner' ? 'Only you can sweep it back.' : 'Only the owner can sweep it back.'}</span></div>${S.role === 'owner' ? `<button class="btn white sm" type="button" data-act="recover">Sweep back ${I('arrow', 15)}</button>` : ''}</div>`
        : ''}
    </div>
    ${board(p, d)}
  </div></section>`;
}

function vActivity() {
  const p = pk();
  const f = S.filter;
  const list = p.activity.filter(a => f === 'all' || (f === 'pay' && a.kind === 'pay') || (f === 'fund' && a.kind === 'fund') || (f === 'admin' && !['pay', 'fund'].includes(a.kind)) || (f === a.who));
  const chips = [['all', 'All'], ['pay', 'Payments'], ['fund', 'Money in'], ['admin', 'Changes'], ...(S.role === 'visitor' ? [] : p.sp.map(s => [s.id, firstOf(p, s)]))];
  const sum = (k, st = 'confirmed') => p.activity.filter(a => k.includes(a.kind) && a.state === st).reduce((t, a) => t + a.amount, 0);
  const out = sum(['pay']), pending = sum(['pay'], 'confirming'), inn = sum(['fund', 'late']);
  return `<div class="page-head"><div><h1>Activity</h1></div></div>
  <dl class="sum">
    <div><dt>Balance</dt><dd>${fmt(p.balance + (p.late || 0))}<small>CKB</small></dd></div>
    <div><dt>Money in</dt><dd>${fmt(inn)}<small>CKB</small></dd></div>
    <div><dt>Paid out</dt><dd>${fmt(out)}<small>CKB</small></dd></div>
    ${pending ? `<div><dt>Confirming</dt><dd class="warn">${fmt(pending)}<small>CKB</small></dd></div>` : ''}
  </dl>
  <div class="filters" role="group" aria-label="Filter activity">${chips.map(([v, l]) => `<button type="button" data-filter="${v}" aria-pressed="${f === v}">${l}</button>`).join('')}</div>
  ${activityRows(p, list, {byDay:true, running:true})}`;
}

function vPeople() {
  const p = pk(), vis = S.role === 'visitor', own = S.role === 'owner' && !p.closed;
  const card = s => {
    const b = s.id === 'b', left = Math.max(0, s.limit - s.used);
    const pays = p.activity.filter(a => a.who === s.id && a.kind === 'pay' && a.state === 'confirmed');
    const status = p.closed ? '<span class="chip"><i></i>Closed</span>' : s.active ? '<span class="chip good"><i></i>Can spend</span>' : '<span class="chip"><i></i>Paused</span>';
    const act = !own ? '' : s.active ? `<button class="btn secondary sm" type="button" data-act="pause" data-sp="${s.id}">${I('pause', 15)}Pause</button>` : `<button class="btn primary sm" type="button" data-act="raise" data-sp="${s.id}">${I('play', 15)}Resume</button>`;
    return `<section class="panel person ${s.active || p.closed ? '' : 'paused'}">
      <header class="ph2"><span class="av ${b ? 'b' : ''}">${avOf(p, s)}</span><div class="pn"><h2>${esc(visitorName(p, s))}</h2><code>${short(s.addr, 10, 6)}</code></div><div class="end">${status}${act}</div></header>
      <div class="pbody">
        <div class="lim"><div class="spent"><span><b>${fmt(s.used)}</b> of ${fmt(s.limit)} CKB spent</span>${p.closed ? '' : `<span>${fmt(left)} left</span>`}</div><div class="meter"><span class="${b ? 'b' : 'a'}" style="width:${Math.min(100, s.used / s.limit * 100)}%"></span></div></div>
        <dl class="kv">
          <div><dt>Per payment</dt><dd>Up to ${fmt(s.cap)} CKB</dd></div>
          <div><dt>Pays only</dt><dd>${known(p, s) ? esc(s.payee.name) : ''}<small><code>${short(s.payee.addr, 12, 6)}</code></small></dd></div>
          <div><dt>Payments</dt><dd>${pays.length}${pays.length ? `<small>Last ${dayStr(pays[0].date)}</small>` : ''}</dd></div>
        </dl>
      </div></section>`;
  };
  return `<div class="page-head"><div><h1>People &amp; limits</h1></div>${own ? `<div class="acts"><button class="btn primary" type="button" data-act="raise">${I('sliders', 16)}Raise limits</button></div>` : ''}</div>
  <section class="panel owner-row"><div class="who"><span class="av o">${vis ? 'O' : esc(p.owner.name[0])}</span><div><b>${vis ? 'Owner' : esc(p.owner.name)}</b><code>${short(p.owner.addr, 10, 6)}</code></div></div>
    <dl><div><dt>Role</dt><dd>Owner · full control</dd></div><div><dt>Shared limit</dt><dd>${fmt(p.shared)} CKB · lifetime</dd></div></dl></section>
  <div class="people">${p.sp.map(card).join('')}</div>
  <p class="note">${I('info')}<span>Limits only go up. To tighten one, pause the spender.</span></p>`;
}

/* ---------- Create wizard ---------- */
const STEPS = ['Basics', 'Spenders', 'Limits', 'Review'];
function draftErrors(c) {
  const e = {};
  if (!c.name.trim()) e.name = 'Give the Pocket a name.';
  if (!(c.shared >= MIN_PAY)) e.shared = `At least ${MIN_PAY} CKB.`;
  c.sp.forEach((s, i) => {
    if (!(s.cap >= MIN_PAY)) e['cap' + i] = `Payments start at ${MIN_PAY} CKB.`;
    else if (s.cap > s.limit) e['cap' + i] = `Can't be more than the personal limit (${fmt(s.limit)}).`;
    if (s.limit > c.shared) e['limit' + i] = `Can't be more than the shared limit (${fmt(c.shared)}).`;
    if (!s.limit) e['limit' + i] = 'Set a personal limit.';
    if (!s.payee.trim()) e['payee' + i] = 'Name the payee.';
    if (!/^ckt1[0-9a-z]{20,}$/.test(s.addr.trim())) e['addr' + i] = 'Enter a CKB testnet address starting with ckt1.';
    if (s.inv !== 'joined') e['inv' + i] = 'Waiting for this spender to join.';
  });
  return e;
}
const stepKeys = [['name'], ['payee0', 'payee1', 'addr0', 'addr1', 'inv0', 'inv1'], ['shared', 'cap0', 'cap1', 'limit0', 'limit1'], []];
const stepOk = (c, i) => { const e = draftErrors(c); return !stepKeys[i].some(k => e[k]); };

function numField(id, label, val, err, help) {
  return `<label class="field" for="${id}">${label}<span class="input"><input id="${id}" inputmode="decimal" value="${esc(val)}" data-f="${id}"><span class="unit">CKB</span></span>${err ? `<span class="error">${err}</span>` : help ? `<span class="help">${help}</span>` : ''}</label>`;
}
function vCreate() {
  const c = S.c, e = draftErrors(c), st = c.step;
  const stepper = `<nav class="stepper" aria-label="Steps">${STEPS.map((l, i) => `<button type="button" data-step="${i}" class="${i < st ? 'done' : ''}" ${i === st ? 'aria-current="step"' : ''} ${i > st && !STEPS.slice(0, i).every((_, j) => stepOk(c, j)) ? 'disabled' : ''}><em>${i + 1}</em>${l}</button>`).join('')}</nav>`;
  let body = '';
  if (st === 0) body = `<h2>What is this Pocket for?</h2><p class="lead">Only you and your spenders see these.</p>
    <div class="fgrid"><label class="field" for="f-name">Pocket name<span class="input"><input id="f-name" data-f="name" value="${esc(c.name)}" maxlength="40" placeholder="e.g. Studio operations"></span>${e.name ? `<span class="error">${e.name}</span>` : ''}</label>
    <label class="field" for="f-purpose">Purpose <span class="help">optional</span><span class="input"><input id="f-purpose" data-f="purpose" value="${esc(c.purpose)}" maxlength="80"></span></label>
    <div class="field">Owner<div class="invite"><span class="av sm o">A</span><div><b>Ada Park · you</b><p><code>${short(ADDR.owner, 14, 6)}</code></p></div><span class="chip good"><i></i>Connected</span></div><span class="help">Adds money, pauses, raises limits, closes.</span></div></div>`;
  if (st === 2) body = `<h2>Set the limits</h2><p class="lead">One shared limit for both, plus a personal limit and per-payment cap each. Topping up never resets them.</p>
    <div class="fgrid">${numField('shared', 'Shared limit', c.shared, e.shared, 'Lifetime total for both spenders.')}
    ${c.sp.map((s, i) => `<div class="slot"><div class="sh2"><span class="av sm ${i ? 'b' : ''}">${esc(s.name[0] || i + 1)}</span><b>${esc(s.name || 'Spender ' + (i + 1))}</b></div><div class="fgrid two">${numField('limit' + i, 'Personal limit', s.limit, e['limit' + i])}${numField('cap' + i, 'Per-payment cap', s.cap, e['cap' + i])}</div></div>`).join('')}</div>`;
  if (st === 1) body = `<h2>Who can spend?</h2><p class="lead">Two spenders, each with their own wallet and one payee.</p>
    <div class="fgrid">${c.sp.map((s, i) => `<div class="slot"><div class="sh2"><span class="av sm ${i ? 'b' : ''}">${esc(s.name[0] || i + 1)}</span><b>${esc(s.name || 'Spender ' + (i + 1))}</b>${s.inv === 'joined' ? '<span class="chip good"><i></i>Joined</span>' : s.inv === 'waiting' ? '<span class="chip warn"><i></i>Waiting for reply</span>' : '<span class="chip"><i></i>Not invited</span>'}</div>
      <div class="fgrid two"><label class="field" for="f-sname${i}">Name<span class="input"><input id="f-sname${i}" data-f="sname${i}" value="${esc(s.name)}" maxlength="32"></span></label>
      <label class="field" for="f-payee${i}">Payee name<span class="input"><input id="f-payee${i}" data-f="payee${i}" value="${esc(s.payee)}" maxlength="32"></span>${e['payee' + i] ? `<span class="error">${e['payee' + i]}</span>` : ''}</label></div>
      <label class="field" for="f-addr${i}">Payee address<span class="input"><input id="f-addr${i}" data-f="addr${i}" value="${esc(s.addr)}" spellcheck="false" autocapitalize="off" style="font-family:var(--mono);font-size:14px"></span>${e['addr' + i] ? `<span class="error">${e['addr' + i]}</span>` : '<span class="help">The only address they can pay.</span>'}</label>
      ${s.inv === 'joined' ? `<div class="invite">${I('wallet')}<div><b>Wallet connected</b><p><code>${short(s.wallet, 14, 6)}</code></p></div><button class="btn ghost sm" type="button" data-inv="reset" data-i="${i}">Replace</button></div>`
        : s.inv === 'waiting' ? `<div class="invite">${I('clock')}<div><b>Invite sent</b><p>Paste the reply code they send back.</p></div><button class="btn secondary sm" type="button" data-inv="copy" data-i="${i}">${I('copy', 16)}Copy link again</button><button class="btn primary sm" type="button" data-inv="join" data-i="${i}">Paste reply</button></div>`
        : `<div class="invite">${I('link')}<div><b>Send an invite link</b><p>It carries their name and payee label. They connect a wallet and reply.</p></div><button class="btn primary sm" type="button" data-inv="copy" data-i="${i}">${I('copy', 16)}Copy invite link</button></div>`}
    </div>`).join('')}</div>`;
  if (st === 3) body = `<h2>Review and create</h2><p class="lead">One signature. Limits can go up later, never down.</p>
    <div class="rows"><div><span>Pocket</span><b>${esc(c.name)}</b></div><div><span>Shared limit</span><b>${fmt(c.shared)} CKB</b></div>
    ${c.sp.map((s, i) => `<div><span>${esc(s.name)}</span><b>${fmt(s.limit)} personal · ${fmt(s.cap)} per payment<code>Pays only ${esc(s.payee)} · ${short(s.addr, 10, 6)}</code></b></div>`).join('')}
    <div><span>From your wallet now</span><b>${SETUP} CKB + network fee</b></div></div>
    <div class="note">${I('info')}<span>You'll add money after it's created.</span></div>`;
  const okHere = stepOk(c, st);
  const foot = `<div class="wfoot">${st ? `<button class="btn ghost" type="button" data-step="${st - 1}">Back</button>` : '<a class="btn ghost" href="#overview">Cancel</a>'}
    ${st < 3 ? `<button class="btn primary" type="button" data-step="${st + 1}" ${okHere ? '' : 'disabled'}>Continue</button>` : `<button class="btn primary" type="button" data-act="create" ${Object.keys(e).length ? 'disabled' : ''}>${I('wallet', 18)}Create in wallet</button>`}</div>`;
  const tot = Math.max(c.shared, 1);
  const unit = tot <= 800 ? 10 : Math.ceil(tot / 80 / 10) * 10, nC = Math.min(100, Math.ceil(tot / unit));
  const nm = (s, i) => esc(s.name.split(' ')[0] || 'Spender ' + (i + 1));
  const kc = Math.round(Math.min(c.sp[0].limit, tot) / unit), lc = Math.round(Math.min(c.sp[1].limit, tot) / unit);
  const kind = i => { const k = i < kc, l = i >= nC - lc; return k && l ? 'both' : k ? 'm' : l ? 't' : 'u'; };
  const prev = Array.from({length:nC}, (_, i) => `<i class="c ${kind(i)}"></i>`).join('');
  const overlap = Math.max(0, kc + lc - nC), gap = Math.max(0, nC - kc - lc);
  const story = overlap ? `Their limits overlap by ${fmt(overlap * unit)} CKB. Whoever spends first uses that part up.`
    : gap ? `${fmt(gap * unit)} CKB of the shared limit is out of reach: their personal limits don't add up to it.`
    : `Their personal limits split the shared limit exactly.`;
  const summary = `<aside class="summary" aria-label="Summary"><h3>Preview</h3><p class="pname">${esc(c.name || 'Untitled Pocket')}</p>
    <p class="help" style="margin-top:14px">Shared limit · ${fmt(c.shared)} CKB for the life of the Pocket</p>
    <div class="cells">${prev}</div>
    <div class="lg"><span><i class="c m"></i>${nm(c.sp[0], 0)}</span><span><i class="c t"></i>${nm(c.sp[1], 1)}</span>${overlap ? '<span><i class="c both"></i>Either</span>' : ''}${gap ? '<span><i class="c u"></i>Out of reach</span>' : ''}<span class="end">1 cell = ${unit} CKB</span></div>
    <p class="story">${story}</p>
    <div class="who-rows">${c.sp.map((s, i) => `<div><i class="c ${i ? 't' : 'm'}"></i><div><b>${nm(s, i)} can spend up to ${fmt(s.limit)} CKB</b><span>At most ${fmt(s.cap)} CKB per payment · only to ${esc(s.payee || 'their payee')}</span></div></div>`).join('')}</div>
    <div class="cost"><h3>Setup deposit</h3><p class="big num">${SETUP} <small style="font:400 14px var(--font);opacity:.6">CKB</small></p><div class="bar"><span style="width:${466 / 6}%"></span><span style="width:${134 / 6}%"></span></div><div class="legend"><span><i style="background:#3CCB8A"></i>466 back when you close</span><span><i style="background:rgb(255 255 255 / .3)"></i>${LOCKED_AFTER_CLOSE} stays locked</span></div></div></aside>`;
  return `<div class="page-head"><div><h1>New Pocket</h1><p class="sub"><span class="chip"><i></i>Draft, saved on this device</span><span>One signature creates it</span></p></div></div>
  <div class="wizard"><section class="wz">${stepper}${body}${foot}</section>${summary}</div>`;
}

/* ---------- Modals ---------- */
function dlg(title, lead, body, foot, opts = {}) {
  return `<div class="scrim" data-scrim><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh"><h2 id="dlg-t">${title}</h2>${opts.noClose ? '' : `<button class="x" type="button" data-close aria-label="Close">${I('x', 18)}</button>`}</div>${lead ? `<p class="lead">${lead}</p>` : ''}${body}${foot ? `<div class="dfoot">${foot}</div>` : ''}</div></div>`;
}
let shownModal = null;
function renderModal() {
  const m = S.modal, p = pk(), L = $('layer');
  if (!m) { L.innerHTML = ''; shownModal = null; return; }
  let h = '';
  if (m.type === 'wallet') {
    const ws = [['UTXO Global Wallet', 'Verified for every Pocket action', '#3A63F0', 'U', '<span class="chip good"><i></i>Verified</span>', ''], ['Khie', 'Browser signer via relay', '#111827', 'K', '<span class="chip brand"><i></i>Supported</span>', ''], ['JoyID, MetaMask, OKX…', 'These sign differently and can’t control a Pocket yet', '#8790A6', '…', '', 'disabled']];
    h = dlg('Connect a wallet', 'QuotaCell never sees your keys.',
      `<div class="wlist">${ws.map(([n, d, c, l, chip, dis], i) => `<button class="wallet" type="button" data-wallet="${i}" ${dis}><span class="logo" style="background:${c}">${l}</span><div><b>${n}</b><span>${d}</span></div>${chip}</button>`).join('')}</div>
      <div class="note">${I('shield')}<span>Pockets need a standard CKB key (secp256k1). Make sure your wallet is set to <b>CKB testnet</b>.</span></div>`, '');
  }
  if (m.type === 'connecting') h = dlg('Approve in UTXO Global', 'Check the wallet window and approve the connection request.', `<div class="tl">${tStep('now', 'Waiting for your wallet', 'Nothing is signed by connecting.', '')}</div>`, `<button class="btn ghost" type="button" data-close>Cancel</button>`);
  if (m.type === 'pay') {
    const s = p.sp[0], c = canPay(p, s), v = m.amount, n = +v;
    const err = v === '' ? '' : !(n >= MIN_PAY) ? `Payments start at ${MIN_PAY} CKB.` : n > c.max ? `That's more than ${c.bind} allows (${fmt(c.max)} CKB).` : '';
    h = dlg(`Pay ${esc(s.payee.name)}`, '', `
      <label class="field" for="pay-amt">Amount<span class="input big"><input id="pay-amt" inputmode="decimal" value="${esc(v)}" placeholder="0" autocomplete="off"><span class="unit">CKB</span></span>${err ? `<span class="error" id="pay-err">${err}</span>` : `<span class="help" id="pay-err">You can pay ${fmt(MIN_PAY)}–${fmt(c.max)} CKB.</span>`}</label>
      <div class="quick">${[MIN_PAY, 100, c.max].filter((x, i, a) => x <= c.max && a.indexOf(x) === i).map(x => `<button type="button" data-quick="${x}">${fmt(x)}${x === c.max ? ' · max' : ''}</button>`).join('')}</div>
      <div class="rows" style="margin-top:20px"><div><span>To</span><b>${esc(s.payee.name)}<code>${short(s.payee.addr, 12, 6)}</code></b></div>
      <div><span>Your personal limit after</span><b>${fmt(Math.max(0, s.limit - s.used - (n || 0)))} CKB left</b></div>
      <div><span>Shared limit after</span><b>${fmt(Math.max(0, derive(p).sharedLeft - (n || 0)))} CKB left</b></div>
      <div><span>Network fee</span><b>about 0.001 CKB</b></div></div>`,
      `<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" data-go="pay" ${err || v === '' ? 'disabled' : ''}>Review in wallet</button>`);
  }
  if (m.type === 'fund') {
    const v = m.amount, n = +v, err = v === '' ? '' : !(n >= MIN_DEPOSIT) ? `Add at least ${MIN_DEPOSIT} CKB. That's what one fund cell needs.` : '';
    const d = derive(p), cap = Math.min(d.sharedLeft, d.personal), short_ = Math.max(0, cap - d.funds);
    const add = err || v === '' ? 0 : n, after = Math.min(cap, Math.max(0, p.balance + add - RESERVE));
    const capBy = cap === d.sharedLeft ? 'the shared limit' : "the spenders' personal limits";
    const unlock = short_ > 0 ? Math.max(MIN_DEPOSIT, Math.ceil(cap + RESERVE - p.balance)) : 0;
    const quick = [...(unlock ? [unlock] : []), 100, 500, 1000].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
    const verdict = !p.sp.some(s => s.active)
      ? `<div class="note warn">${I('alert')}<span><b>Every spender is paused.</b> Nobody can spend it yet.</span></div>`
      : short_ === 0
      ? `<div class="note warn">${I('alert')}<span><b>This won't raise what spenders can use.</b> ${cap1(capBy)} caps it at ${fmt(cap)} CKB.<br><button class="linkbtn" type="button" data-act="raise">Raise limits instead</button></span></div>`
      : `<div class="note">${I('info')}<span>${add >= unlock ? `<b>Covers everything their limits allow.</b>` : `<b>Add ${fmt(unlock)} CKB to unlock everything.</b>`} Limits don't reset.</span></div>`;
    h = dlg('Add money', 'Spenders use it within their limits.', `
      <label class="field" for="fund-amt">Amount<span class="input big"><input id="fund-amt" inputmode="decimal" value="${esc(v)}" placeholder="0" autocomplete="off"><span class="unit">CKB</span></span>${err ? `<span class="error">${err}</span>` : `<span class="help">Minimum ${MIN_DEPOSIT} CKB.</span>`}</label>
      <div class="quick">${quick.map(x => `<button type="button" data-quick="${x}">${fmt(x)}${x === unlock ? ' · unlocks all' : ''}</button>`).join('')}</div>
      <div class="rows" style="margin-top:26px"><div><span>Balance after</span><b>${fmt(p.balance + add)} CKB</b></div><div class="total"><span>Spenders can use</span><b>${after > d.avail ? `${fmt(d.avail)} → ${fmt(after)} CKB` : `${fmt(d.avail)} CKB${add ? ', no change' : ''}`}</b></div><div><span>Network fee</span><b>about 0.001 CKB</b></div></div>
      ${verdict}`,
      `<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" data-go="fund" ${err || v === '' ? 'disabled' : ''}>Review in wallet</button>`);
  }
  if (m.type === 'pause') {
    const s = p.sp.find(x => x.id === m.sp);
    h = dlg(`Pause ${esc(s.name.split(' ')[0])}?`, 'No new payments until you resume. Past payments stay.',
      `<div class="rows"><div><span>Spent so far</span><b>${fmt(s.used)} CKB</b></div><div><span>Personal limit left</span><b>${fmt(s.limit - s.used)} CKB</b></div></div>`,
      `<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" data-go="pause">Pause in wallet</button>`);
  }
  if (m.type === 'raise') {
    const paused = p.sp.filter(s => !s.active), add = k => Math.max(0, +m[k] || 0);
    const nShared = p.shared + add('shared');
    const sim = {...p, shared:nShared, sp:p.sp.map(s => ({...s, limit:s.limit + add(s.id), active:s.active || !!m.resume[s.id]}))};
    const now = derive(p), next = derive(sim);
    const changed = add('shared') > 0 || p.sp.some(s => add(s.id) > 0) || paused.some(s => m.resume[s.id]);
    const over = Object.fromEntries(sim.sp.filter(s => s.limit > nShared).map(s => [s.id, `Can't be more than the shared limit (${fmt(nShared)} CKB). Raise that too.`]));
    const bad = Object.keys(over).length > 0;
    const to = (a, b) => b > a ? `<b class="up">${fmt(a)} → ${fmt(b)} CKB</b>` : `Now ${fmt(a)} CKB`;
    const fld = (id, label, val, a, b, err) => `<label class="field" for="r-${id}">${label}<span class="input"><span class="unit">+</span><input id="r-${id}" inputmode="decimal" value="${esc(val)}" placeholder="0" autocomplete="off"><span class="unit">CKB</span></span>${err ? `<span class="error">${err}</span>` : `<span class="help">${to(a, b)}</span>`}</label>`;
    const capNote = next.bind === 'the balance' && next.avail < Math.min(next.sharedLeft, next.personal) ? `<div class="note warn">${I('alert')}<span><b>The balance caps this at ${fmt(next.avail)} CKB.</b> Add money too.</span></div>` : '';
    h = dlg('Raise limits', 'Limits only go up. Enter how much to add.', `<div class="fgrid">
      ${fld('shared', 'Shared limit', m.shared, p.shared, nShared, '')}
      <div class="fgrid two">${p.sp.map(s => fld(s.id, `${esc(s.name.split(' ')[0])}'s personal limit`, m[s.id], s.limit, s.limit + add(s.id), over[s.id])).join('')}</div>
      ${paused.length ? `<div>${paused.map(s => `<label class="check"><input type="checkbox" id="r-res-${s.id}" ${m.resume[s.id] ? 'checked' : ''}><div><b>Turn ${esc(s.name.split(' ')[0])}'s spending back on</b><p>Paused now. What they already spent still counts.</p></div></label>`).join('')}</div>` : ''}</div>
      <div class="rows" style="margin-top:26px"><div class="total"><span>Spenders can use</span><b>${next.avail !== now.avail ? `${fmt(now.avail)} → ${fmt(next.avail)} CKB` : `${fmt(now.avail)} CKB${changed ? ', no change' : ''}`}</b></div><div><span>Network fee</span><b>about 0.001 CKB</b></div></div>
      ${capNote}`,
      `<button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="button" data-go="raise" ${changed && !bad ? '' : 'disabled'}>Review in wallet</button>`);
  }
  if (m.type === 'close') {
    const back = p.balance + 466;
    h = dlg('Close this Pocket?', 'This can\'t be undone.', `
      <div class="rows"><div><span>Balance returned to you</span><b>${fmt(p.balance)} CKB</b></div><div><span>Setup deposit returned</span><b>466 CKB</b></div><div><span>Stays locked with the closed record</span><b>${LOCKED_AFTER_CLOSE} CKB</b></div><div class="total"><span>You receive</span><b>${fmt(back)} CKB</b></div></div>
      <label class="check"><input type="checkbox" id="close-ok" ${m.ok ? 'checked' : ''}><div><b>${p.sp.map(s => esc(s.name.split(' ')[0])).join(' and ')} will lose access</b></div></label>`,
      `<button class="btn ghost" type="button" data-close>Keep Pocket</button><button class="btn danger" type="button" data-go="close" ${m.ok ? '' : 'disabled'}>Close in wallet</button>`);
  }
  if (m.type === 'tx') h = txDialog(m);
  if (m.type === 'detail') {
    const a = p.activity[m.i], w = who(p, a.who), vis = S.role === 'visitor';
    const nm = w.s ? visitorName(p, w.s) : vis ? 'Owner' : w.name;
    const t = a.kind === 'pay' ? `${nm} paid ${payeeOf(p, w.s)}` : a.kind === 'fund' ? `${nm} added money` : a.kind === 'create' ? 'Pocket created' : a.kind === 'close' ? 'Pocket closed' : a.kind === 'late' ? 'Late deposit arrived' : a.kind === 'recover' ? 'Swept back to the owner' : 'Pocket updated';
    h = dlg(esc(t), '', `${a.amount ? `<p class="bigamt">${fmt(a.amount)} <span>CKB</span></p>` : ''}
      <div class="tl" style="margin-top:14px">${tStep('done', 'Signed', a.kind === 'late' ? 'By a wallet outside this Pocket' : `In ${a.who === 'owner' ? 'the owner’s' : firstOf(p, w.s) + '’s'} wallet`, dayStr(a.date))}${tStep('done', 'Sent to Pudge', 'Accepted by the network', '')}${a.state === 'confirming' ? tStep('now', 'Confirming', 'Usually under a minute. This updates on its own.', '') : a.state === 'failed' ? tStep('fail', 'Not sent', 'Nothing left the Pocket.', '') : tStep('done', 'Confirmed', `Block ${fmt(a.block || 0)}`, '')}</div>
      <div class="hash"><code>${short(a.hash, 14, 10)}</code><a href="https://testnet.explorer.nervos.org/transaction/${a.hash}" target="_blank" rel="noreferrer">Explorer ${I('ext', 14)}</a></div>
      ${a.kind === 'pay' ? `<div class="rows" style="margin-top:16px"><div><span>To</span><b>${known(p, w.s) ? esc(w.s.payee.name) : ''}<code>${short(w.s.payee.addr, 12, 6)}</code></b></div></div>` : ''}`,
      `<button class="btn secondary" type="button" data-close>Done</button>`);
  }
  if (m.type === 'switch') {
    h = dlg('Your Pockets', '', `<div class="wlist">${S.pockets.map(x => `<button class="wallet" type="button" data-pocket="${x.id}"><span class="logo" style="background:var(--ink)">${I('pocket')}</span><div><b>${esc(title(x))}</b><span>${x.closed ? 'Closed' : fmt(x.balance) + ' CKB · ' + (S.role === 'owner' ? 'Owner' : S.role === 'spender' ? 'Spender' : 'Public view')}</span></div>${x.id === S.pocket ? '<span class="chip brand"><i></i>Open</span>' : ''}</button>`).join('')}</div>`,
      S.role === 'owner' ? `<a class="btn primary" href="#create" data-close>${I('plus', 18)}New Pocket</a>` : '');
  }
  const old = L.querySelector('.dialog');
  if (old && m === shownModal) {
    /* Same dialog, new numbers: swap its contents in place so it doesn't replay its entrance or lose the caret */
    const a = document.activeElement, id = a && L.contains(a) ? a.id : '', sel = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, top = old.scrollTop;
    const t = document.createElement('div'); t.innerHTML = h;
    old.innerHTML = t.querySelector('.dialog').innerHTML;
    old.scrollTop = top;
    const n = id && $(id); if (n) { n.focus({preventScroll:true}); if (sel) try { n.setSelectionRange(sel[0], sel[1]); } catch {} }
    return;
  }
  shownModal = m;
  L.innerHTML = h;
  const f = L.querySelector('input:not([type=checkbox]),[data-wallet]:not([disabled]),.btn.primary,.btn.secondary');
  if (f && !m.keepFocus) f.focus();
}

/* ---------- Transactions ---------- */
function tStep(state, title, text, time) {
  const n = {done:I('check', 16), fail:I('x', 16), warn:I('clock', 16), now:'', todo:''}[state];
  return `<div class="ts ${state}"><span class="dot">${n}</span><div><b>${title}</b>${text ? `<p>${text}</p>` : ''}</div><time>${time || ''}</time></div>`;
}
const TX_TITLES = {pay:'Payment', fund:'Adding money', pause:'Pausing spending', raise:'Updating limits', close:'Closing Pocket', create:'Creating Pocket', recover:'Sweeping back'};
function txDialog(m) {
  const labels = [['Reviewed', 'Amount and destination checked against the Pocket'], ['Approve in your wallet', 'Check the details in UTXO Global'], ['Sent to Pudge', 'The network is checking the Pocket rules'], ['Confirmed', '']];
  const st = labels.map(([t, d], i) => {
    if (m.fail && i === m.at) return tStep('fail', 'Declined in your wallet', 'Nothing was signed or sent.', m.t[i]);
    if (m.slow && i === 3 && m.at === 3) return tStep('warn', 'Taking longer than usual', 'Pudge usually confirms in under a minute. It’s safe to close this — we’ll keep checking.', '');
    if (i < m.at || (i === 3 && m.done)) return tStep('done', i === 3 ? 'Confirmed' : i === 1 ? 'Approved in your wallet' : i === 2 ? 'Sent to Pudge' : t, i === 3 ? `Block ${fmt(m.block)}` : i === 1 ? 'Signed in UTXO Global' : i === 2 ? 'Accepted by the network' : d, m.t[i]);
    if (i === m.at && !m.fail) return tStep('now', t, d, '');
    return tStep('todo', t, '', '');
  }).join('');
  const amountLine = m.amount ? `<p class="bigamt">${fmt(m.amount)} <span>CKB${m.to ? ' to ' + esc(m.to) : ''}</span></p>` : '';
  const result = m.done ? `<div class="result ok">${I('check')}<div><b>${m.okText}</b><p>${m.okSub}</p></div></div>`
    : m.fail ? `<div class="result bad">${I('alert')}<div><b>Not sent</b><p>You declined the request, so nothing left your wallet or the Pocket. You can try again.</p></div></div>`
    : m.slow && m.at === 3 ? `<div class="result warn">${I('clock')}<div><b>Still confirming</b><p>It’s in Activity with a live status. You don’t need to send it again.</p></div></div>` : '';
  const hash = m.at >= 3 ? `<div class="hash"><code>${short(m.hash, 14, 10)}</code><a href="https://testnet.explorer.nervos.org/transaction/${m.hash}" target="_blank" rel="noreferrer">Explorer ${I('ext', 14)}</a></div>` : '';
  const busy = !m.done && !m.fail && !(m.slow && m.at === 3);
  const foot = m.done ? `<button class="btn primary" type="button" data-close>${m.kind === 'create' ? 'Open Pocket' : 'Done'}</button>`
    : m.fail ? `<button class="btn ghost" type="button" data-close>Close</button><button class="btn primary" type="button" data-retry>Try again</button>`
    : m.slow && m.at === 3 ? `<button class="btn primary" type="button" data-close>Close and keep tracking</button>`
    : `<button class="btn ghost" type="button" disabled>Working…</button>`;
  return dlg(TX_TITLES[m.kind], '', `${amountLine}<div class="tl" aria-live="polite">${st}</div>${hash}${result}`, foot, {noClose:busy});
}
let txTimer = 0;
function runTx(kind, data) {
  clearTimeout(txTimer);
  const t0 = new Date();
  const m = S.modal = {type:'tx', kind, at:1, t:[clock(t0)], hash:hex(), block:18400000 + Math.floor(Math.random() * 90000), ...data, keepFocus:true};
  const outcome = S.outcome;
  renderModal();
  const step = (fn, ms) => new Promise(r => { txTimer = setTimeout(() => { if (S.modal !== m) return; fn(); renderModal(); r(); }, ms); });
  (async () => {
    if (outcome === 'declined') { await step(() => { m.fail = true; m.t[1] = clock(new Date()); }, 1800); return; }
    await step(() => { m.at = 2; m.t[1] = clock(new Date()); }, 1600);
    await step(() => { m.at = 3; m.t[2] = clock(new Date()); }, 1100);
    const pocket = pk();
    if (outcome === 'slow') {
      await step(() => { m.slow = true; }, 2600);
      const rec = record(pocket, m, 'confirming');
      setTimeout(() => { apply(pocket, m); rec.state = 'confirmed'; rec.block = m.block; toast(m.okText); render(); }, 9000);
      return;
    }
    await step(() => { m.done = true; m.t[3] = clock(new Date()); apply(pocket, m); record(pocket, m, 'confirmed'); }, 2400);
    render();
  })();
}
function record(p, m, state) {
  const map = {pay:'a', fund:'owner', pause:'owner', raise:'owner', close:'owner', create:'owner', recover:'owner'};
  const rec = {kind:m.kind, who:map[m.kind], amount:m.amount || (m.kind === 'close' ? p.balance + 466 : m.kind === 'create' ? SETUP : 0), date:new Date(), state, hash:m.hash, block:m.block, target:m.target};
  if (m.kind === 'create') { const np = m.newPocket; np.activity.unshift({...rec, state:'confirmed'}); return rec; }
  p.activity.unshift(rec);
  return rec;
}
function apply(p, m) {
  if (m.kind === 'pay') { p.sp[0].used += m.amount; p.balance -= m.amount; }
  if (m.kind === 'fund') p.balance += m.amount;
  if (m.kind === 'pause') p.sp.find(s => s.id === m.sp).active = false;
  if (m.kind === 'raise') { p.shared += m.r.shared; p.sp.forEach(s => { s.limit += m.r[s.id]; if (m.r.resume[s.id]) s.active = true; }); }
  if (m.kind === 'close') { p.closed = true; p.balance = 0; lateDeposit(p); }
  if (m.kind === 'recover') { p.late = 0; }
  if (m.kind === 'create') { S.pockets.push(m.newPocket); }
}
const OK = {
  pay:m => [`Paid ${fmt(m.amount)} CKB to ${m.to}`, 'The Pocket rules checked every limit before it went through.'],
  fund:m => [`Added ${fmt(m.amount)} CKB`, 'Spenders can use it within their limits. Limits did not reset.'],
  pause:m => [`${m.target}'s spending is paused`, 'They can no longer make payments from this Pocket.'],
  raise:() => ['Limits updated', 'The new limits apply to the next payment.'],
  close:() => ['Pocket closed', 'Funds and 466 CKB of the setup deposit are back in your wallet.'],
  recover:m => [`Swept ${fmt(m.amount)} CKB back`, 'It is in your wallet. The closed record stays as it was.'],
  create:m => [`${m.newPocket.name} is live`, 'Next, add money so your spenders can start.']
};
/* After a close, someone who still has the old address sends money to it. The owner can sweep it back. */
function lateDeposit(p) {
  setTimeout(() => {
    if (!p.closed || p.late) return;
    p.late = MIN_DEPOSIT;
    p.activity.unshift({kind:'late', who:'owner', amount:MIN_DEPOSIT, date:new Date(), state:'confirmed', hash:hex(), block:18450000 + Math.floor(Math.random() * 9000)});
    toast(`${MIN_DEPOSIT} CKB arrived at the closed Pocket`);
    render();
  }, 6000);
}
function startTx(kind, data) {
  const m = {kind, ...data};
  const [a, b] = OK[kind](m);
  runTx(kind, {...data, okText:a, okSub:b});
}

/* ---------- Toasts ---------- */
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${I('check')}<b></b>`;
  el.querySelector('b').textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

/* ---------- Render ---------- */
function render() {
  renderShell();
  const v = S.view;
  $('view').innerHTML = v === 'activity' ? vActivity() : v === 'people' ? vPeople() : v === 'create' ? vCreate() : vOverview();
  document.title = 'QuotaCell app prototype';
  renderModal();
  if (S.menu) {
    const p = pk(), m = me(p);
    const el = document.createElement('div');
    el.className = 'menu'; el.setAttribute('role', 'menu');
    el.innerHTML = `<div class="who"><b>${esc(m.name)} · ${m.role}</b><code>${short(m.addr, 16, 8)}</code></div><button type="button" role="menuitem" data-act="copy-addr">${I('copy')}Copy address</button><button type="button" role="menuitem" data-act="connect">${I('swap')}Switch wallet</button><button type="button" role="menuitem" class="danger" data-act="disconnect">${I('out')}Disconnect</button>`;
    $('view').appendChild(el);
  }
  try { window.claude?.hot?.snapshot?.(() => ({role:S.role, outcome:S.outcome, c:S.c})); } catch {}
}

/* ---------- Events ---------- */
const num = v => v.replace(/[^0-9.]/g, '');
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,[data-scrim]');
  if (!t) { if (S.menu) { S.menu = false; render(); } return; }
  const d = t.dataset, p = pk();
  if (t.hasAttribute('data-scrim') && e.target === t && S.modal && S.modal.type !== 'tx') { S.modal = null; renderModal(); return; }
  if (t.hasAttribute('data-scrim')) return;
  if (t.id === 'acct-btn') { S.menu = !S.menu; render(); return; }
  if (t.id === 'connect-btn' || d.act === 'connect') { S.menu = false; S.modal = {type:'wallet'}; render(); return; }
  if (t.id === 'pocket-switch') { S.modal = {type:'switch'}; renderModal(); return; }
  if (S.menu && !t.closest('.menu')) { S.menu = false; }
  if (t.hasAttribute('data-close')) {
    const m = S.modal; S.modal = null;
    if (m?.type === 'tx' && m.kind === 'create' && m.done) { S.pocket = m.newPocket.id; S.c = freshDraft(); go('overview'); return; }
    render(); return;
  }
  if (t.hasAttribute('data-retry')) { const m = S.modal; S.outcome = 'ok'; runTx(m.kind, {amount:m.amount, to:m.to, okText:m.okText, okSub:m.okSub, sp:m.sp, target:m.target, r:m.r, newPocket:m.newPocket}); renderShell(); return; }
  if (d.wallet) {
    S.modal = {type:'connecting'}; renderModal();
    setTimeout(() => { if (S.modal?.type !== 'connecting') return; S.modal = null; S.connected = true; toast(S.role === 'visitor' ? 'Connected. This wallet isn’t part of this Pocket.' : 'Connected · UTXO Global'); render(); }, 1500);
    return;
  }
  if (d.pocket) { S.pocket = d.pocket; S.modal = null; go('overview'); return; }
  if (d.tx !== undefined) { S.modal = {type:'detail', i:+d.tx}; renderModal(); return; }
  if (d.filter) { S.filter = d.filter; render(); return; }
  if (d.explain) { S.explain[d.explain] = !S.explain[d.explain]; render(); return; }
  if (d.quick) { S.modal.amount = d.quick; renderModal(); return; }
  if (d.step !== undefined) { S.c.step = +d.step; render(); window.scrollTo(0, 0); return; }
  if (d.inv) {
    const s = S.c.sp[+d.i];
    if (d.inv === 'copy') { try { navigator.clipboard?.writeText(`https://quotacell.app/join#${hex().slice(2, 18)}`).catch(() => {}); } catch {} s.inv = 'waiting'; toast('Invite link copied'); }
    if (d.inv === 'join') { s.inv = 'joined'; s.wallet = 'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq' + hex().slice(2, 42); toast(`${s.name.split(' ')[0] || 'Spender'} joined`); }
    if (d.inv === 'reset') { s.inv = 'none'; s.wallet = ''; }
    render(); return;
  }
  const act = d.act, go2 = d.go;
  if (act === 'pay') { S.modal = {type:'pay', amount:''}; renderModal(); return; }
  if (act === 'fund') { S.modal = {type:'fund', amount:''}; renderModal(); return; }
  if (act === 'pause') { S.modal = {type:'pause', sp:d.sp}; renderModal(); return; }
  if (act === 'raise') { S.modal = {type:'raise', shared:'', a:'', b:'', resume:Object.fromEntries(p.sp.map(s => [s.id, d.sp === s.id]))}; renderModal(); return; }
  if (act === 'close') { S.modal = {type:'close', ok:false}; renderModal(); return; }
  if (act === 'share') { try { navigator.clipboard?.writeText(location.href.split('#')[0] + '#visitor').catch(() => {}); } catch {} toast('Pocket link copied'); return; }
  if (act === 'copy-addr') { try { navigator.clipboard?.writeText(me(p).addr).catch(() => {}); } catch {} S.menu = false; toast('Address copied'); render(); return; }
  if (act === 'disconnect') { S.connected = false; S.menu = false; S.role = 'visitor'; toast('Wallet disconnected'); go('overview'); return; }
  if (act === 'create') {
    const c = S.c, id = 'p' + Date.now();
    const np = {id, name:c.name.trim(), purpose:c.purpose.trim() || 'Shared spending', balance:0, shared:c.shared, closed:false, owner:{name:'Ada Park', addr:ADDR.owner},
      sp:c.sp.map((s, i) => ({id:i ? 'b' : 'a', name:s.name || 'Spender ' + (i + 1), title:'', addr:s.wallet, limit:s.limit, cap:s.cap, used:0, active:true, payee:{name:s.payee, addr:s.addr}})), activity:[]};
    startTx('create', {newPocket:np}); return;
  }
  if (go2 === 'pay') { const n = +S.modal.amount; startTx('pay', {amount:n, to:p.sp[0].payee.name}); return; }
  if (go2 === 'fund') { startTx('fund', {amount:+S.modal.amount}); return; }
  if (go2 === 'pause') { const s = p.sp.find(x => x.id === S.modal.sp); startTx('pause', {sp:s.id, target:s.name.split(' ')[0]}); return; }
  if (go2 === 'raise') { const m = S.modal; startTx('raise', {r:{shared:+m.shared || 0, a:+m.a || 0, b:+m.b || 0, resume:m.resume}}); return; }
  if (go2 === 'close') { startTx('close', {amount:p.balance + 466}); return; }
  if (act === 'recover') { startTx('recover', {amount:p.late}); return; }
  if (S.menu === false && document.querySelector('.menu')) render();
});
document.addEventListener('input', e => {
  const t = e.target, m = S.modal;
  if (t.id === 'pay-amt' || t.id === 'fund-amt') {
    m.amount = num(t.value);
    const pos = t.selectionStart;
    renderModal();
    const n = $(t.id); n.focus(); try { n.setSelectionRange(pos, pos); } catch {}
    return;
  }
  if (t.id?.startsWith('r-')) {
    if (t.type === 'checkbox') { m.resume[t.id.slice(6)] = t.checked; m.keepFocus = true; renderModal(); return; }
    m[t.id.slice(2)] = num(t.value); renderModal(); return;
  }
  if (t.id === 'close-ok') { m.ok = t.checked; m.keepFocus = true; renderModal(); return; }
  const f = t.dataset.f;
  if (!f) return;
  const c = S.c;
  if (f === 'name') c.name = t.value;
  else if (f === 'purpose') c.purpose = t.value;
  else if (f === 'shared') c.shared = +num(t.value) || 0;
  else if (/^(limit|cap)\d$/.test(f)) c.sp[+f.slice(-1)][f.slice(0, -1)] = +num(t.value) || 0;
  else if (/^sname\d$/.test(f)) c.sp[+f.slice(-1)].name = t.value;
  else if (/^payee\d$/.test(f)) c.sp[+f.slice(-1)].payee = t.value;
  else if (/^addr\d$/.test(f)) c.sp[+f.slice(-1)].addr = t.value.trim();
  const id = t.id, pos = t.selectionStart;
  render();
  const n = $(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} }
});
document.addEventListener('change', e => { if (e.target.id === 'close-ok') { S.modal.ok = e.target.checked; S.modal.keepFocus = true; renderModal(); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (S.menu) { S.menu = false; render(); return; }
  if (S.modal && !(S.modal.type === 'tx' && !S.modal.done && !S.modal.fail && !S.modal.slow)) { S.modal = null; render(); }
});
$('ctl-role').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.role = b.dataset.v; S.connected = S.role !== 'visitor'; if (S.view === 'create' && S.role !== 'owner') S.view = 'overview'; S.pocket = 'studio'; go(S.view === 'create' ? 'create' : S.role === 'owner' ? 'overview' : S.role); });
$('ctl-out').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.outcome = b.dataset.v; renderShell(); });
if (matchMedia('(max-width:900px)').matches) $('proto').open = false;
addEventListener('hashchange', route);

/* Pending payment from the sample data confirms on its own, to show live updates */
setTimeout(() => {
  const p = S.pockets.find(x => x.id === 'studio'), a = p.activity.find(x => x.state === 'confirming' && x.who === 'b');
  if (!a || p.closed) return;
  a.state = 'confirmed'; a.block = 18431902; p.sp[1].used += a.amount; p.balance -= a.amount;
  toast(`${firstOf(p, p.sp[1])}'s ${a.amount} CKB payment confirmed`);
  render();
}, 8000);

const boot = d => { if (d && d.role) { S.role = d.role; S.outcome = d.outcome || 'ok'; if (d.c) S.c = d.c; S.connected = S.role !== 'visitor'; } route(); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
