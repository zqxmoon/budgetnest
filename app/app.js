// BudgetNest app: state, hash routing, views and tools.
// Everything runs in the browser with no network: state lives in
// localStorage under one key, seeded from data.js on first run.

const STORE_KEY = 'budgetnest-state-v1';

// ---------- state ----------
function freshState() {
  const months = {};
  MONTH_ORDER.forEach(function (m) {
    months[m] = SAMPLE_MONTHS[m].transactions.map(function (t) {
      return { id: t.id, date: t.date, name: t.name, category: t.category, amount: t.amount, kind: t.kind };
    });
  });
  return {
    month: FIRST_MONTH,
    months: months,
    budgets: Object.assign({}, DEFAULT_BUDGETS),
    goals: DEFAULT_GOALS.map(function (g) { return Object.assign({}, g); }),
    bills: DEFAULT_BILLS.map(function (b) { return Object.assign({}, b); }),
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.months || !parsed.budgets) return freshState();
    return parsed;
  } catch (e) {
    return freshState();
  }
}

let state = loadState();

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked; site still works in memory */ }
}

// ---------- helpers ----------
function money(n) {
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function money2(n) {
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function monthLabel(key) {
  return (SAMPLE_MONTHS[key] || { label: key }).label;
}
function monthTxns(key) {
  return state.months[key] || [];
}
function monthTotals(key) {
  let income = 0;
  let spending = 0;
  monthTxns(key).forEach(function (t) {
    if (t.kind === 'income') income += t.amount; else spending += t.amount;
  });
  return { income: income, spending: spending, saved: income - spending };
}
function categorySpending(key) {
  const out = {};
  monthTxns(key).forEach(function (t) {
    if (t.kind !== 'expense') return;
    out[t.category] = (out[t.category] || 0) + t.amount;
  });
  return out;
}
function fmtDate(iso) {
  const parts = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[Number(parts[1]) - 1] + ' ' + Number(parts[2]);
}
function daysUntil(iso, fromIso) {
  const a = new Date(fromIso + 'T00:00:00');
  const b = new Date(iso + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}
function uid(prefix) {
  return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
}
function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function shortMonth(key) {
  return monthLabel(key).split(' ')[0].slice(0, 3);
}

// ---------- routing ----------
function currentRoute() {
  const hash = location.hash || '#/';
  const parts = hash.slice(2).split('/');
  return { page: parts[0] || '', arg: parts[1] || '' };
}
function go(hash) { location.hash = hash; }

const NAV = [
  { page: '', label: 'Dashboard', hash: '#/' },
  { page: 'transactions', label: 'Transactions', hash: '#/transactions' },
  { page: 'planner', label: 'Budget planner', hash: '#/planner' },
  { page: 'goals', label: 'Savings goals', hash: '#/goals' },
  { page: 'bills', label: 'Bills & reminders', hash: '#/bills' },
  { page: 'calculator', label: 'Calculators', hash: '#/calculator' },
];

function monthSwitcher() {
  const idx = MONTH_ORDER.indexOf(state.month);
  const prev = idx > 0 ? MONTH_ORDER[idx - 1] : null;
  const next = idx < MONTH_ORDER.length - 1 ? MONTH_ORDER[idx + 1] : null;
  return '<div class="month-switcher" role="group" aria-label="Choose month">' +
    '<button type="button" data-month="' + (prev || '') + '"' + (prev ? '' : ' disabled') + ' aria-label="Previous month">‹ Prev</button>' +
    '<strong>' + escHtml(monthLabel(state.month)) + '</strong>' +
    '<button type="button" data-month="' + (next || '') + '"' + (next ? '' : ' disabled') + ' aria-label="Next month">Next ›</button>' +
    '</div>';
}

// ---------- shared bits ----------
function txnRow(t) {
  const cat = categoryOf(t.category);
  const sign = t.kind === 'income' ? '+' : '−';
  return '<li class="txn">' +
    '<span class="txn-dot" style="background:' + cat.color + '"></span>' +
    '<span class="txn-main"><span class="txn-name">' + escHtml(t.name) + '</span>' +
    '<span class="txn-meta">' + fmtDate(t.date) + ' · ' + escHtml(cat.label) + '</span></span>' +
    '<span class="txn-amount ' + t.kind + '">' + sign + money(t.amount) + '</span>' +
    '<button type="button" class="icon-btn" data-edit-txn="' + t.id + '" aria-label="Edit ' + escHtml(t.name) + '">Edit</button>' +
    '<button type="button" class="icon-btn danger" data-del-txn="' + t.id + '" aria-label="Delete ' + escHtml(t.name) + '">Delete</button>' +
    '</li>';
}

function txnFormHTML(prefill) {
  const p = prefill || {};
  const catOptions = CATEGORIES.filter(function (c) { return c.id !== 'income'; }).map(function (c) {
    return '<option value="' + c.id + '"' + (p.category === c.id ? ' selected' : '') + '>' + c.label + '</option>';
  }).join('');
  return '<form id="txn-form" class="card form-card">' +
    '<h3>' + (p.id ? 'Edit transaction' : 'Add a transaction') + '</h3>' +
    '<input type="hidden" name="id" value="' + (p.id || '') + '">' +
    '<label>Description <input name="name" required maxlength="80" value="' + escHtml(p.name || '') + '" placeholder="e.g. GreenMart weekly shop"></label>' +
    '<div class="form-row">' +
    '<label>Amount ($) <input name="amount" type="number" min="0.01" step="0.01" required value="' + (p.amount || '') + '" placeholder="0.00"></label>' +
    '<label>Date <input name="date" type="date" required value="' + (p.date || state.month + '-01') + '"></label>' +
    '</div><div class="form-row">' +
    '<label>Type <select name="kind"><option value="expense"' + (p.kind !== 'income' ? ' selected' : '') + '>Expense</option><option value="income"' + (p.kind === 'income' ? ' selected' : '') + '>Income</option></select></label>' +
    '<label>Category <select name="category">' + catOptions + '</select></label>' +
    '</div>' +
    '<div class="form-actions"><button type="submit" class="btn primary">' + (p.id ? 'Save changes' : 'Add transaction') + '</button>' +
    (p.id ? '<button type="button" class="btn" data-cancel-edit>Cancel</button>' : '') + '</div>' +
    '</form>';
}

// ---------- views ----------
function viewDashboard() {
  const t = monthTotals(state.month);
  const rate = t.income > 0 ? Math.round((t.saved / t.income) * 100) : 0;
  const byCat = categorySpending(state.month);
  const donutEntries = Object.keys(byCat).map(function (id) {
    return { label: categoryOf(id).label, value: byCat[id], color: categoryOf(id).color };
  }).sort(function (a, b) { return b.value - a.value; });
  const legend = donutEntries.map(function (e) {
    const pct = t.spending > 0 ? Math.round((e.value / t.spending) * 100) : 0;
    return '<li><span class="swatch" style="background:' + e.color + '"></span>' + escHtml(e.label) +
      '<span class="legend-amount">' + money(e.value) + ' · ' + pct + '%</span></li>';
  }).join('');
  const recent = monthTxns(state.month).slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 6);
  const rows = MONTH_ORDER.map(function (m) {
    const mt = monthTotals(m);
    return { label: shortMonth(m), income: mt.income, spending: mt.spending };
  });
  const upcoming = state.bills.filter(function (b) { return !b.paid; }).slice(0, 4);
  const goal = state.goals[0];
  const goalPct = Math.round((goal.saved / goal.target) * 100);
  const today = '2026-11-27';
  const incomeCount = monthTxns(state.month).filter(function (x) { return x.kind === 'income'; }).length;
  const expenseCount = monthTxns(state.month).filter(function (x) { return x.kind === 'expense'; }).length;
  // Honest one-line read of the plan: name the category furthest over its
  // limit, or the one closest to it when everything is inside the plan.
  const planRows = Object.keys(state.budgets).map(function (id) {
    const spent = byCat[id] || 0;
    const limit = state.budgets[id];
    return { id: id, spent: spent, limit: limit, pct: limit > 0 ? (spent / limit) * 100 : 0 };
  });
  const overRows = planRows.filter(function (r) { return r.pct > 100; }).sort(function (a, b) { return b.pct - a.pct; });
  let planNote;
  if (overRows.length) {
    const worst = overRows[0];
    planNote = escHtml(categoryOf(worst.id).label) + ' is ' + money(worst.spent - worst.limit) + ' over its ' + money(worst.limit) +
      ' limit — the one category to rein in this month. Everything else is inside its limit.';
  } else {
    const closest = planRows.slice().sort(function (a, b) { return b.pct - a.pct; })[0];
    planNote = 'Every category is inside its limit. ' + escHtml(categoryOf(closest.id).label) + ' is closest, at ' +
      Math.round(closest.pct) + '% of its ' + money(closest.limit) + ' limit.';
  }

  return '<section class="hero">' +
    '<div><p class="eyebrow">The Harper household · ' + escHtml(monthLabel(state.month)) + '</p>' +
    '<h1>Every dollar has a job.</h1>' +
    '<p class="lede">BudgetNest keeps the household’s money in one calm place: what came in, what went out, what is left for the things that matter.</p></div>' +
    monthSwitcher() +
    '</section>' +
    '<section class="stat-grid" aria-label="Month summary">' +
    '<article class="stat"><span class="stat-label">Income</span><strong class="stat-value income">' + money(t.income) + '</strong><span class="stat-note">' + incomeCount + ' income entries this month</span></article>' +
    '<article class="stat"><span class="stat-label">Spending</span><strong class="stat-value">' + money(t.spending) + '</strong><span class="stat-note">' + expenseCount + ' expenses this month</span></article>' +
    '<article class="stat highlight"><span class="stat-label">Left over</span><strong class="stat-value">' + money(t.saved) + '</strong><span class="stat-note">Savings rate ' + rate + '% of income</span></article>' +
    '<article class="stat"><span class="stat-label">Top goal · ' + escHtml(goal.name) + '</span><strong class="stat-value">' + goalPct + '%</strong>' + progressBar(goalPct, '#2e6b4f') + '<span class="stat-note">' + money(goal.saved) + ' of ' + money(goal.target) + '</span></article>' +
    '</section>' +
    '<section class="grid-2">' +
    '<article class="card"><h2>Where the money went</h2>' +
    '<div class="donut-wrap">' + donutChart(donutEntries, 220, 'Spent', money(t.spending)) +
    '<ul class="legend">' + legend + '</ul></div></article>' +
    '<article class="card"><h2>Income vs spending</h2>' + barsChart(rows, 220) +
    '<p class="chart-legend"><span class="swatch" style="background:#2e6b4f"></span>Income <span class="swatch" style="background:#e8a13c"></span>Spending</p>' +
    '<p class="card-note">Three months in a row the household spent less than it earned — the surplus goes straight to the emergency fund and the holiday jar.</p></article>' +
    '</section>' +
    '<section class="grid-2">' +
    '<article class="card"><h2>Recent transactions</h2><ul class="txn-list">' + recent.map(txnRow).join('') + '</ul>' +
    '<p class="card-link"><a href="#/transactions">See all transactions →</a></p></article>' +
    '<article class="card"><h2>Coming up</h2><ul class="bill-list">' +
    upcoming.map(function (b) {
      const d = daysUntil(b.due, today);
      return '<li><span><strong>' + escHtml(b.name) + '</strong><span class="muted">Due ' + fmtDate(b.due) + ' · ' + (d === 0 ? 'today' : 'in ' + d + ' days') + '</span></span><strong>' + money(b.amount) + '</strong></li>';
    }).join('') + '</ul>' +
    '<p class="card-link"><a href="#/bills">All bills &amp; reminders →</a></p>' +
    '<h2 class="subhead">Plan this month</h2><p class="card-note">' + planNote + '</p>' +
    '<p class="card-link"><a href="#/planner">Open the budget planner →</a></p></article>' +
    '</section>';
}

function viewTransactions() {
  const filter = window.__txnFilter || { kind: 'all', category: 'all', q: '' };
  let list = monthTxns(state.month).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
  if (filter.kind !== 'all') list = list.filter(function (t) { return t.kind === filter.kind; });
  if (filter.category !== 'all') list = list.filter(function (t) { return t.category === filter.category; });
  if (filter.q) {
    const q = filter.q.toLowerCase();
    list = list.filter(function (t) { return t.name.toLowerCase().indexOf(q) !== -1; });
  }
  const catOptions = ['<option value="all">All categories</option>'].concat(CATEGORIES.map(function (c) {
    return '<option value="' + c.id + '"' + (filter.category === c.id ? ' selected' : '') + '>' + c.label + '</option>';
  })).join('');
  const editId = window.__editTxnId || null;
  const prefill = editId ? monthTxns(state.month).find(function (t) { return t.id === editId; }) : null;
  return '<section class="page-head"><div><h1>Transactions</h1><p class="lede">Every dollar in and out for ' + escHtml(monthLabel(state.month)) + '. Add, edit or delete anything — it saves on this device.</p></div>' + monthSwitcher() + '</section>' +
    '<div class="filter-bar" role="search">' +
    '<label>Type <select id="f-kind"><option value="all"' + (filter.kind === 'all' ? ' selected' : '') + '>All</option><option value="income"' + (filter.kind === 'income' ? ' selected' : '') + '>Income</option><option value="expense"' + (filter.kind === 'expense' ? ' selected' : '') + '>Expenses</option></select></label>' +
    '<label>Category <select id="f-cat">' + catOptions + '</select></label>' +
    '<label>Search <input id="f-q" type="search" placeholder="Search descriptions…" value="' + escHtml(filter.q) + '"></label>' +
    '</div>' +
    '<div class="grid-2 wide-left">' +
    '<article class="card"><h2>' + list.length + ' transactions</h2><ul class="txn-list">' +
    (list.length ? list.map(txnRow).join('') : '<li class="empty">Nothing matches those filters. Try clearing the search.</li>') +
    '</ul></article>' +
    '<div>' + txnFormHTML(prefill || undefined) +
    '<article class="card tip"><h3>A habit that works</h3><p>Log spending the day it happens. The Harpers check this page every Sunday night — five minutes, and the month never surprises them.</p></article></div>' +
    '</div>';
}

function viewPlanner() {
  const byCat = categorySpending(state.month);
  const rows = Object.keys(state.budgets).map(function (id) {
    const spent = byCat[id] || 0;
    const limit = state.budgets[id];
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const left = limit - spent;
    const status = pct > 100 ? 'over' : pct > 85 ? 'near' : 'ok';
    const statusText = pct > 100 ? 'Over by ' + money(-left) : left >= 0 ? money(left) + ' left' : '';
    return { id: id, spent: spent, limit: limit, pct: pct, status: status, statusText: statusText };
  }).sort(function (a, b) { return b.pct - a.pct; });
  const totalLimit = rows.reduce(function (s, r) { return s + r.limit; }, 0);
  const totalSpent = rows.reduce(function (s, r) { return s + r.spent; }, 0);
  return '<section class="page-head"><div><h1>Budget planner</h1><p class="lede">Set a monthly limit for each category and watch it fill up. Limits are yours to change — the plan should fit the household, not the other way round.</p></div>' + monthSwitcher() + '</section>' +
    '<section class="stat-grid"><article class="stat"><span class="stat-label">Planned spending</span><strong class="stat-value">' + money(totalLimit) + '</strong><span class="stat-note">Across ' + rows.length + ' categories</span></article>' +
    '<article class="stat"><span class="stat-label">Spent so far</span><strong class="stat-value">' + money(totalSpent) + '</strong><span class="stat-note">' + Math.round((totalSpent / totalLimit) * 100) + '% of the plan used</span></article>' +
    '<article class="stat"><span class="stat-label">Still to spend</span><strong class="stat-value income">' + money(Math.max(0, totalLimit - totalSpent)) + '</strong><span class="stat-note">Within the plan</span></article>' +
    '<article class="stat"><span class="stat-label">Categories over limit</span><strong class="stat-value">' + rows.filter(function (r) { return r.status === 'over'; }).length + '</strong><span class="stat-note">of ' + rows.length + ' categories</span></article></section>' +
    '<article class="card"><h2>Category limits — ' + escHtml(monthLabel(state.month)) + '</h2><ul class="plan-list">' +
    rows.map(function (r) {
      const cat = categoryOf(r.id);
      return '<li class="plan-row"><span class="plan-label"><span class="swatch" style="background:' + cat.color + '"></span>' + escHtml(cat.label) + '</span>' +
        '<span class="plan-bar">' + progressBar(Math.min(100, r.pct), r.status === 'over' ? '#b3402e' : cat.color) + '</span>' +
        '<span class="plan-numbers">' + money(r.spent) + ' / ' + money(r.limit) + '</span>' +
        '<span class="plan-status ' + r.status + '">' + r.statusText + '</span>' +
        '<label class="plan-edit">Limit $ <input type="number" min="0" step="10" value="' + r.limit + '" data-budget="' + r.id + '" aria-label="Monthly limit for ' + escHtml(cat.label) + '"></label>' +
        '</li>';
    }).join('') + '</ul>' +
    '<p class="card-note">Limits update as soon as you change a number. Housing is fixed at the rent; everything else is a target, not a rule.</p></article>';
}

function viewGoals() {
  const totalSaved = state.goals.reduce(function (s, g) { return s + g.saved; }, 0);
  const totalTarget = state.goals.reduce(function (s, g) { return s + g.target; }, 0);
  return '<section class="page-head"><div><h1>Savings goals</h1><p class="lede">Money with a name gets saved faster. ' + money(totalSaved) + ' is already set aside across ' + state.goals.length + ' goals — ' + Math.round((totalSaved / totalTarget) * 100) + '% of the way there.</p></div></section>' +
    '<section class="goal-grid">' +
    state.goals.map(function (g) {
      const pct = Math.round((g.saved / g.target) * 100);
      const remaining = g.target - g.saved;
      return '<article class="card goal-card"><h2>' + escHtml(g.name) + '</h2>' +
        '<p class="goal-amounts"><strong>' + money(g.saved) + '</strong> of ' + money(g.target) + '</p>' +
        progressBar(pct, '#2e6b4f') +
        '<p class="goal-pct">' + pct + '% funded · ' + money(Math.max(0, remaining)) + ' to go</p>' +
        '<p class="card-note">' + escHtml(g.note) + '</p>' +
        '<form class="goal-add" data-goal="' + g.id + '"><label>Add savings $ <input type="number" name="amount" min="1" step="1" required placeholder="50"></label><button type="submit" class="btn primary">Add to goal</button></form>' +
        '</article>';
    }).join('') + '</section>' +
    '<div class="grid-2"><article class="card"><h2>Start a new goal</h2>' +
    '<form id="goal-form" class="stack-form"><label>Goal name <input name="name" required maxlength="60" placeholder="e.g. New washing machine"></label>' +
    '<div class="form-row"><label>Target amount ($) <input name="target" type="number" min="1" step="10" required placeholder="1000"></label>' +
    '<label>Already saved ($) <input name="saved" type="number" min="0" step="10" value="0"></label></div>' +
    '<label>Why it matters <input name="note" maxlength="120" placeholder="One line to keep you going"></label>' +
    '<button type="submit" class="btn primary">Create goal</button></form></article>' +
    '<article class="card tip"><h2>How the Harpers save</h2><p>Payday rule: on the 1st, ' + money(900) + ' moves to goals before anything else is spent — ' + money(500) + ' to the emergency fund, ' + money(250) + ' to the holiday jar, ' + money(150) + ' to the car fund. What is left is the month’s real budget.</p><p>Small wins count: every refund, rebate and birthday cheque goes straight to a goal instead of vanishing into the weekly shop.</p></article></div>';
}

function viewBills() {
  const today = '2026-11-27';
  const unpaid = state.bills.filter(function (b) { return !b.paid; });
  const paid = state.bills.filter(function (b) { return b.paid; });
  const unpaidTotal = unpaid.reduce(function (s, b) { return s + b.amount; }, 0);
  function billRow(b) {
    const d = daysUntil(b.due, today);
    const when = d < 0 ? 'Overdue by ' + (-d) + ' days' : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : 'Due in ' + d + ' days';
    return '<li class="bill-row' + (b.paid ? ' paid' : '') + '"><span class="bill-main"><strong>' + escHtml(b.name) + '</strong>' +
      '<span class="muted">' + escHtml(b.recurring) + ' · ' + when + ' · ' + fmtDate(b.due) + '</span></span>' +
      '<strong>' + money(b.amount) + '</strong>' +
      (b.paid
        ? '<button type="button" class="btn small" data-unpay-bill="' + b.id + '">Mark unpaid</button>'
        : '<button type="button" class="btn primary small" data-pay-bill="' + b.id + '">Mark paid</button>') +
      '</li>';
  }
  return '<section class="page-head"><div><h1>Bills &amp; reminders</h1><p class="lede">Everything due before Christmas, in one list. Mark a bill paid and it drops out of the total — no more wondering whether the electricity was covered.</p></div></section>' +
    '<section class="stat-grid"><article class="stat"><span class="stat-label">Still to pay</span><strong class="stat-value">' + money(unpaidTotal) + '</strong><span class="stat-note">' + unpaid.length + ' bills outstanding</span></article>' +
    '<article class="stat"><span class="stat-label">Next bill</span><strong class="stat-value">' + (unpaid[0] ? escHtml(unpaid[0].name) : 'None') + '</strong><span class="stat-note">' + (unpaid[0] ? fmtDate(unpaid[0].due) + ' · ' + money(unpaid[0].amount) : 'All clear') + '</span></article>' +
    '<article class="stat"><span class="stat-label">Paid this round</span><strong class="stat-value income">' + money(paid.reduce(function (s, b) { return s + b.amount; }, 0)) + '</strong><span class="stat-note">' + paid.length + ' bills settled</span></article>' +
    '<article class="stat"><span class="stat-label">Monthly recurring</span><strong class="stat-value">' + money(state.bills.reduce(function (s, b) { return s + b.amount; }, 0)) + '</strong><span class="stat-note">Fixed costs, every month</span></article></section>' +
    '<article class="card"><h2>Upcoming bills</h2><ul class="bill-list full">' + (unpaid.length ? unpaid.map(billRow).join('') : '<li class="empty">Nothing outstanding — every bill is paid.</li>') + '</ul></article>' +
    (paid.length ? '<article class="card"><h2>Paid</h2><ul class="bill-list full">' + paid.map(billRow).join('') + '</ul></article>' : '') +
    '<article class="card"><h2>Add a bill</h2><form id="bill-form" class="stack-form"><div class="form-row">' +
    '<label>Bill name <input name="name" required maxlength="60" placeholder="e.g. Car tax"></label>' +
    '<label>Amount ($) <input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"></label></div>' +
    '<div class="form-row"><label>Due date <input name="due" type="date" required value="2026-12-05"></label>' +
    '<label>Repeats <select name="recurring"><option>Monthly</option><option>Quarterly</option><option>Yearly</option><option>One-off</option></select></label></div>' +
    '<button type="submit" class="btn primary">Add bill</button></form></article>';
}

function viewCalculator() {
  return '<section class="page-head"><div><h1>Calculators</h1><p class="lede">Two quick answers for the questions every household asks: how fast can we get there, and how much does the debt really cost?</p></div></section>' +
    '<div class="grid-2">' +
    '<article class="card"><h2>What-if savings</h2><p class="card-note">How long until a goal is funded if you put aside the same amount every month?</p>' +
    '<form id="calc-save" class="stack-form">' +
    '<label>Goal amount ($) <input name="target" type="number" min="1" step="10" required value="3000"></label>' +
    '<div class="form-row"><label>Already saved ($) <input name="saved" type="number" min="0" step="10" value="1850"></label>' +
    '<label>Monthly deposit ($) <input name="monthly" type="number" min="1" step="10" required value="250"></label></div>' +
    '<label>Annual interest (%) <input name="rate" type="number" min="0" max="20" step="0.1" value="4"></label>' +
    '<button type="submit" class="btn primary">Work it out</button></form>' +
    '<div id="calc-save-out" class="calc-out" aria-live="polite"></div></article>' +
    '<article class="card"><h2>Debt payoff</h2><p class="card-note">How long until a balance is gone, and what the interest adds up to?</p>' +
    '<form id="calc-debt" class="stack-form">' +
    '<label>Balance owed ($) <input name="balance" type="number" min="1" step="10" required value="2400"></label>' +
    '<div class="form-row"><label>Annual interest rate (%) <input name="apr" type="number" min="0" max="60" step="0.1" required value="19.9"></label>' +
    '<label>Monthly payment ($) <input name="payment" type="number" min="1" step="10" required value="200"></label></div>' +
    '<button type="submit" class="btn primary">Work it out</button></form>' +
    '<div id="calc-debt-out" class="calc-out" aria-live="polite"></div></article>' +
    '</div>' +
    '<article class="card tip"><h2>The rule of thumb</h2><p>Pay yourself first: move savings on payday, before the month starts spending it for you. And pay more than the minimum on any card — even $25 extra a month can cut years and hundreds of dollars of interest off a balance.</p></article>';
}

// ---------- render + events ----------
const VIEWS = {
  '': viewDashboard,
  'transactions': viewTransactions,
  'planner': viewPlanner,
  'goals': viewGoals,
  'bills': viewBills,
  'calculator': viewCalculator,
};

function render() {
  const route = currentRoute();
  const fn = VIEWS[route.page] || viewDashboard;
  const view = document.getElementById('view');
  view.innerHTML = fn();
  document.querySelectorAll('nav a').forEach(function (a) {
    a.classList.toggle('active', a.getAttribute('data-page') === route.page);
  });
  window.scrollTo(0, 0);
}

function rerender() { saveState(); render(); }

document.addEventListener('click', function (ev) {
  const monthBtn = ev.target.closest('[data-month]');
  if (monthBtn && monthBtn.getAttribute('data-month')) {
    state.month = monthBtn.getAttribute('data-month');
    rerender();
    return;
  }
  const del = ev.target.closest('[data-del-txn]');
  if (del) {
    const list = monthTxns(state.month);
    const idx = list.findIndex(function (t) { return t.id === del.getAttribute('data-del-txn'); });
    if (idx !== -1 && window.confirm('Delete this transaction?')) {
      list.splice(idx, 1);
      rerender();
    }
    return;
  }
  const edit = ev.target.closest('[data-edit-txn]');
  if (edit) {
    window.__editTxnId = edit.getAttribute('data-edit-txn');
    go('#/transactions');
    render();
    const form = document.getElementById('txn-form');
    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const cancel = ev.target.closest('[data-cancel-edit]');
  if (cancel) { window.__editTxnId = null; render(); return; }
  const pay = ev.target.closest('[data-pay-bill]');
  if (pay) {
    const b = state.bills.find(function (x) { return x.id === pay.getAttribute('data-pay-bill'); });
    if (b) { b.paid = true; rerender(); }
    return;
  }
  const unpay = ev.target.closest('[data-unpay-bill]');
  if (unpay) {
    const b = state.bills.find(function (x) { return x.id === unpay.getAttribute('data-unpay-bill'); });
    if (b) { b.paid = false; rerender(); }
    return;
  }
  const reset = ev.target.closest('[data-reset]');
  if (reset) {
    if (window.confirm('Reset BudgetNest to the sample household data? Your changes will be lost.')) {
      state = freshState();
      window.__txnFilter = { kind: 'all', category: 'all', q: '' };
      window.__editTxnId = null;
      rerender();
    }
  }
});

document.addEventListener('change', function (ev) {
  const budgetInput = ev.target.closest('[data-budget]');
  if (budgetInput) {
    const v = Number(budgetInput.value);
    if (Number.isFinite(v) && v >= 0) {
      state.budgets[budgetInput.getAttribute('data-budget')] = v;
      rerender();
    }
    return;
  }
  if (ev.target.id === 'f-kind' || ev.target.id === 'f-cat') {
    window.__txnFilter = window.__txnFilter || { kind: 'all', category: 'all', q: '' };
    if (ev.target.id === 'f-kind') window.__txnFilter.kind = ev.target.value;
    if (ev.target.id === 'f-cat') window.__txnFilter.category = ev.target.value;
    render();
  }
});

document.addEventListener('input', function (ev) {
  if (ev.target.id === 'f-q') {
    window.__txnFilter = window.__txnFilter || { kind: 'all', category: 'all', q: '' };
    window.__txnFilter.q = ev.target.value;
    const list = document.querySelector('#view .txn-list');
    if (list) {
      const filter = window.__txnFilter;
      let rows = monthTxns(state.month).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
      if (filter.kind !== 'all') rows = rows.filter(function (t) { return t.kind === filter.kind; });
      if (filter.category !== 'all') rows = rows.filter(function (t) { return t.category === filter.category; });
      if (filter.q) {
        const q = filter.q.toLowerCase();
        rows = rows.filter(function (t) { return t.name.toLowerCase().indexOf(q) !== -1; });
      }
      list.innerHTML = rows.length ? rows.map(txnRow).join('') : '<li class="empty">Nothing matches those filters. Try clearing the search.</li>';
      const heading = document.querySelector('#view .card h2');
      if (heading) heading.textContent = rows.length + ' transactions';
    }
  }
});

document.addEventListener('submit', function (ev) {
  ev.preventDefault();
  const form = ev.target;
  if (form.id === 'txn-form') {
    const data = new FormData(form);
    const id = String(data.get('id') || '');
    const txn = {
      id: id || uid('t'),
      date: String(data.get('date')),
      name: String(data.get('name')).trim(),
      category: String(data.get('category')),
      amount: Math.round(Number(data.get('amount')) * 100) / 100,
      kind: String(data.get('kind')),
    };
    if (txn.kind === 'income') txn.category = 'income';
    const list = monthTxns(state.month);
    if (id) {
      const idx = list.findIndex(function (t) { return t.id === id; });
      if (idx !== -1) list[idx] = txn;
    } else {
      list.push(txn);
      const m = txn.date.slice(0, 7);
      if (m !== state.month && state.months[m]) { state.month = m; }
    }
    window.__editTxnId = null;
    rerender();
    return;
  }
  if (form.id === 'goal-form') {
    const data = new FormData(form);
    state.goals.push({
      id: uid('g'),
      name: String(data.get('name')).trim(),
      target: Number(data.get('target')),
      saved: Number(data.get('saved')) || 0,
      note: String(data.get('note') || '').trim() || 'A new goal — small steps, every month.',
    });
    rerender();
    return;
  }
  if (form.id === 'bill-form') {
    const data = new FormData(form);
    state.bills.push({
      id: uid('b'),
      name: String(data.get('name')).trim(),
      amount: Math.round(Number(data.get('amount')) * 100) / 100,
      due: String(data.get('due')),
      recurring: String(data.get('recurring')),
      paid: false,
    });
    state.bills.sort(function (a, b) { return a.due.localeCompare(b.due); });
    rerender();
    return;
  }
  if (form.classList.contains('goal-add')) {
    const data = new FormData(form);
    const g = state.goals.find(function (x) { return x.id === form.getAttribute('data-goal'); });
    const amount = Number(data.get('amount'));
    if (g && Number.isFinite(amount) && amount > 0) {
      g.saved = Math.round((g.saved + amount) * 100) / 100;
      rerender();
    }
    return;
  }
  if (form.id === 'calc-save') {
    const data = new FormData(form);
    const target = Number(data.get('target'));
    const saved = Number(data.get('saved')) || 0;
    const monthly = Number(data.get('monthly'));
    const rate = (Number(data.get('rate')) || 0) / 100 / 12;
    const out = document.getElementById('calc-save-out');
    const remaining = target - saved;
    if (remaining <= 0) {
      out.innerHTML = '<p class="calc-result">Already there — ' + money(saved) + ' covers the ' + money(target) + ' goal.</p>';
      return;
    }
    let balance = saved;
    let months = 0;
    while (balance < target && months < 1200) {
      balance = balance * (1 + rate) + monthly;
      months++;
    }
    if (months >= 1200) {
      out.innerHTML = '<p class="calc-result">More than 100 years at that rate — try a bigger monthly deposit.</p>';
      return;
    }
    const interest = Math.max(0, balance - saved - monthly * months);
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    const when = years > 0 ? years + ' year' + (years > 1 ? 's' : '') + (remMonths ? ' and ' + remMonths + ' months' : '') : months + ' months';
    out.innerHTML = '<p class="calc-result">You will reach <strong>' + money(target) + '</strong> in <strong>' + when + '</strong> (' + months + ' deposits of ' + money(monthly) + ').</p>' +
      '<p>Interest earned along the way: about <strong>' + money2(interest) + '</strong>. Total deposited: ' + money(monthly * months) + '.</p>';
    return;
  }
  if (form.id === 'calc-debt') {
    const data = new FormData(form);
    const balance0 = Number(data.get('balance'));
    const apr = (Number(data.get('apr')) || 0) / 100 / 12;
    const payment = Number(data.get('payment'));
    const out = document.getElementById('calc-debt-out');
    if (apr > 0 && payment <= balance0 * apr) {
      out.innerHTML = '<p class="calc-result">That payment never covers the interest — the balance would grow. Pay more than ' + money2(balance0 * apr) + ' a month to make progress.</p>';
      return;
    }
    let balance = balance0;
    let months = 0;
    let interest = 0;
    while (balance > 0 && months < 1200) {
      const i = balance * apr;
      interest += i;
      balance = balance + i - payment;
      months++;
    }
    if (months >= 1200) {
      out.innerHTML = '<p class="calc-result">More than 100 years at that payment — raise the monthly payment.</p>';
      return;
    }
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    const when = years > 0 ? years + ' year' + (years > 1 ? 's' : '') + (remMonths ? ' and ' + remMonths + ' months' : '') : months + ' months';
    out.innerHTML = '<p class="calc-result">Debt-free in <strong>' + when + '</strong> (' + months + ' payments).</p>' +
      '<p>Total interest paid: <strong>' + money2(interest) + '</strong> on a ' + money(balance0) + ' balance. Paying ' + money(payment + 50) + ' a month instead would save real money — try it.</p>';
  }
});

window.addEventListener('hashchange', render);
render();
