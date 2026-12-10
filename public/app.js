// Wiremit Transfers Web UI
// Strict CSP-compliant: no inline scripts, and all dynamic values are rendered
// with textContent to prevent XSS.

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const MIN_CENTS = 1000;
const MAX_CENTS = 100000;

const state = {
  customer: null,
  recipients: new Map(),
  statusFilter: '',
};

const els = {
  loginView: document.getElementById('login-view'),
  appView: document.getElementById('app-view'),
  userBar: document.getElementById('user-bar'),
  userName: document.getElementById('user-name'),
  userEmail: document.getElementById('user-email'),
  loginForm: document.getElementById('login-form'),
  loginEmail: document.getElementById('login-email'),
  loginPasscode: document.getElementById('login-passcode'),
  loginError: document.getElementById('login-error'),
  logoutBtn: document.getElementById('logout-btn'),
  transferForm: document.getElementById('transfer-form'),
  recipientSelect: document.getElementById('recipient-select'),
  amountInput: document.getElementById('amount-input'),
  quoteAmount: document.getElementById('quote-amount'),
  quoteFee: document.getElementById('quote-fee'),
  quoteTotal: document.getElementById('quote-total'),
  transferFeedback: document.getElementById('transfer-feedback'),
  sendBtn: document.getElementById('send-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  listFeedback: document.getElementById('list-feedback'),
  transfersBody: document.getElementById('transfers-body'),
};

function parseCents(raw) {
  const text = String(raw || '').trim();
  if (!AMOUNT_PATTERN.test(text)) return null;
  const [dollars, cents = ''] = text.split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
}

function formatUsd(cents) {
  const dollars = Math.floor(cents / 100);
  const rem = String(cents % 100).padStart(2, '0');
  return `$${dollars}.${rem}`;
}

function calculateFeeCents(amountCents) {
  const pct = Math.floor((amountCents * 3 + 50) / 100);
  return Math.max(pct, 200);
}

function showAlert(el, message, type = 'error') {
  el.textContent = message;
  el.className = `alert alert-${type}`;
}

function hideAlert(el) {
  el.textContent = '';
  el.className = 'alert hidden';
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = Array.isArray(data.details) ? `: ${data.details.join('; ')}` : '';
    const err = new Error((data.error || 'Request failed') + details);
    err.status = res.status;
    throw err;
  }
  return data;
}

function updateQuotePreview() {
  const cents = parseCents(els.amountInput.value);
  if (cents === null || cents < MIN_CENTS || cents > MAX_CENTS) {
    els.quoteAmount.textContent = '—';
    els.quoteFee.textContent = '—';
    els.quoteTotal.textContent = '—';
    return;
  }
  const feeCents = calculateFeeCents(cents);
  els.quoteAmount.textContent = formatUsd(cents);
  els.quoteFee.textContent = formatUsd(feeCents);
  els.quoteTotal.textContent = formatUsd(cents + feeCents);
}

function clearSessionData() {
  state.customer = null;
  state.recipients.clear();
  state.statusFilter = '';
  els.recipientSelect.textContent = '';
  els.transfersBody.textContent = '';
  els.amountInput.value = '';
  updateQuotePreview();
  hideAlert(els.transferFeedback);
  hideAlert(els.listFeedback);
  document.querySelectorAll('.filter-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.status === '');
  });
}

function setSignedInUser(customer) {
  if (!customer) {
    clearSessionData();
    els.loginView.classList.remove('hidden');
    els.appView.classList.add('hidden');
    els.userBar.classList.add('hidden');
    return;
  }

  state.customer = customer;
  els.userName.textContent = customer.fullName;
  els.userEmail.textContent = customer.email;
  els.loginView.classList.add('hidden');
  els.appView.classList.remove('hidden');
  els.userBar.classList.remove('hidden');
}

async function loadRecipients() {
  const data = await apiFetch(`/customers/${state.customer.id}/recipients`);
  state.recipients.clear();
  els.recipientSelect.textContent = '';

  if (data.recipients.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'No saved recipients';
    els.recipientSelect.appendChild(opt);
    return;
  }

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a recipient...';
  els.recipientSelect.appendChild(placeholder);

  for (const r of data.recipients) {
    state.recipients.set(r.id, r);
    const opt = document.createElement('option');
    opt.value = String(r.id);
    opt.textContent = `${r.fullName} (${r.countryCode} · ${r.phone})`;
    els.recipientSelect.appendChild(opt);
  }
}

function renderTransfers(transfers) {
  els.transfersBody.textContent = '';
  const visible = transfers.filter((t) => t.customerId === state.customer.id);

  if (visible.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.className = 'muted';
    td.textContent = 'No transfers found for this filter.';
    tr.appendChild(td);
    els.transfersBody.appendChild(tr);
    return;
  }

  for (const t of visible) {
    const tr = document.createElement('tr');

    const idTd = document.createElement('td');
    idTd.textContent = `#${t.id}`;

    const recipient = state.recipients.get(t.recipientId);
    const recTd = document.createElement('td');
    recTd.textContent = recipient ? recipient.fullName : `Recipient #${t.recipientId}`;

    const amtTd = document.createElement('td');
    amtTd.textContent = `$${t.amount}`;

    const feeTd = document.createElement('td');
    feeTd.textContent = `$${t.fee}`;

    const totalTd = document.createElement('td');
    totalTd.textContent = `$${t.total}`;

    const statusTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge badge-${t.status}`;
    badge.textContent = t.status;
    statusTd.appendChild(badge);

    const dateTd = document.createElement('td');
    dateTd.textContent = new Date(t.createdAt).toLocaleString();

    const actionTd = document.createElement('td');
    if (t.status === 'PENDING') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-danger-sm';
      btn.textContent = 'Cancel';
      btn.addEventListener('click', () => handleCancel(t.id, btn));
      actionTd.appendChild(btn);
    } else {
      actionTd.textContent = '—';
    }

    tr.append(idTd, recTd, amtTd, feeTd, totalTd, statusTd, dateTd, actionTd);
    els.transfersBody.appendChild(tr);
  }
}

async function loadTransfers() {
  hideAlert(els.listFeedback);
  const query = state.statusFilter ? `?status=${encodeURIComponent(state.statusFilter)}` : '';
  const data = await apiFetch(`/customers/${state.customer.id}/transfers${query}`);
  renderTransfers(data.transfers);
}

async function handleCancel(transferId, btn) {
  btn.disabled = true;
  hideAlert(els.listFeedback);
  try {
    await apiFetch(`/transfers/${transferId}/cancel`, { method: 'PATCH' });
    await loadTransfers();
  } catch (err) {
    showAlert(els.listFeedback, err.message, 'error');
    btn.disabled = false;
  }
}

async function initSession() {
  try {
    const data = await apiFetch('/auth/me');
    setSignedInUser(data.customer);
    await loadRecipients();
    await loadTransfers();
  } catch {
    setSignedInUser(null);
  }
}

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert(els.loginError);

  const email = els.loginEmail.value.trim();
  const passcode = els.loginPasscode.value;
  if (!email || !passcode) {
    showAlert(els.loginError, 'Please enter both email and passcode.');
    return;
  }

  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, passcode }),
    });
    setSignedInUser(data.customer);
    await loadRecipients();
    await loadTransfers();
  } catch (err) {
    showAlert(els.loginError, err.message);
  }
});

els.logoutBtn.addEventListener('click', async () => {
  await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
  setSignedInUser(null);
  els.loginForm.reset();
});

els.amountInput.addEventListener('input', () => {
  updateQuotePreview();
  hideAlert(els.transferFeedback);
});

els.transferForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert(els.transferFeedback);

  const recipientId = Number(els.recipientSelect.value);
  if (!recipientId) {
    showAlert(els.transferFeedback, 'Please select a recipient.');
    return;
  }

  const cents = parseCents(els.amountInput.value);
  if (cents === null || cents < MIN_CENTS || cents > MAX_CENTS) {
    showAlert(els.transferFeedback, 'Amount must be between 10.00 and 1000.00 USD with at most 2 decimals.');
    return;
  }

  els.sendBtn.disabled = true;
  try {
    const created = await apiFetch('/transfers', {
      method: 'POST',
      body: JSON.stringify({
        customerId: state.customer.id,
        recipientId,
        amount: els.amountInput.value.trim(),
      }),
    });
    showAlert(
      els.transferFeedback,
      `Transfer #${created.id} created (Fee $${created.fee}, Total $${created.total}).`,
      'success',
    );
    els.amountInput.value = '';
    updateQuotePreview();
    await loadTransfers();
  } catch (err) {
    showAlert(els.transferFeedback, err.message, 'error');
  } finally {
    els.sendBtn.disabled = false;
  }
});

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.statusFilter = btn.dataset.status;
    await loadTransfers();
  });
});

els.refreshBtn.addEventListener('click', () => loadTransfers());

initSession();
