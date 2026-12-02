export const PAGE = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>勤怠記録</title>
<style>
  :root { --bg:#f6f7f9; --card:#fff; --text:#1d2330; --muted:#6b7280; --line:#e5e7eb;
          --in:#2563eb; --out:#dc2626; --brk:#d97706; --radius:12px; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#0f1115; --card:#181b22; --text:#e6e8ec; --muted:#9aa3b2; --line:#2a2f3a; }
  }
  [hidden] { display: none !important; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text);
         font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Noto Sans JP", sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 16px; }
  .header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin: 8px 0 16px; }
  h1 { font-size: 20px; margin: 0; }
  .me { color: var(--muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius);
          padding: 20px; margin-bottom: 16px; }
  .clock { font-size: 36px; font-variant-numeric: tabular-nums; text-align: center; margin: 0; }
  .status { text-align: center; color: var(--muted); margin: 6px 0 18px; min-height: 1.4em; }
  .buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  button { font: inherit; font-size: 18px; font-weight: 600; color: #fff; border: 0;
           border-radius: var(--radius); padding: 16px; cursor: pointer; }
  button:disabled { opacity: .35; cursor: not-allowed; }
  #btn-in { background: var(--in); }
  #btn-out { background: var(--out); }
  #btn-break { grid-column: 1 / -1; background: var(--brk); font-size: 16px; padding: 12px; }
  .btn-sub { display: inline-block; text-decoration: none; white-space: nowrap; color: var(--muted);
             font: inherit; font-size: 14px; font-weight: 500; padding: 6px 10px; border: 1px solid var(--line);
             border-radius: 8px; background: none; cursor: pointer; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  input { font: inherit; }
  input[type=month] { padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line);
                      background: var(--card); color: var(--text); }
  .auth input[type=email], .auth input[type=password] { width: 100%; padding: 12px; border-radius: 8px;
      border: 1px solid var(--line); background: var(--card); color: var(--text); font-size: 16px; margin-bottom: 12px; }
  .auth button.primary { width: 100%; background: var(--in); }
  .auth .switch { display: block; margin: 14px auto 0; background: none; color: var(--in); font-size: 14px;
                  font-weight: 500; padding: 6px; }
  .auth-title { text-align: center; margin: 0 0 16px; font-weight: 600; }
  .hint { color: var(--muted); font-size: 13px; margin: -6px 0 12px; }
  .total { font-size: 18px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
  th, td { text-align: left; padding: 10px 6px; border-bottom: 1px solid var(--line); }
  th { color: var(--muted); font-weight: 500; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .del { background: none; color: var(--out); font-size: 13px; padding: 4px 8px; border: 1px solid var(--line);
         border-radius: 8px; font-weight: 500; }
  .acts { white-space: nowrap; }
  .acts button + button { margin-left: 4px; }
  .edit { background: none; color: var(--in); font-size: 13px; padding: 4px 8px; border: 1px solid var(--line);
          border-radius: 8px; font-weight: 500; }
  dialog { border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); color: var(--text);
           padding: 20px; width: min(440px, calc(100vw - 32px)); }
  dialog::backdrop { background: rgba(0,0,0,.4); }
  dialog h2 { font-size: 17px; margin: 0 0 14px; }
  dialog label { display: block; font-size: 13px; color: var(--muted); margin: 10px 0 4px; }
  dialog input[type=datetime-local], dialog input[type=text] { width: 100%; padding: 8px; border-radius: 8px;
      border: 1px solid var(--line); background: var(--card); color: var(--text); font-size: 15px; }
  .brk-row { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 6px; align-items: center; margin-bottom: 6px; }
  .brk-row input { min-width: 0; }
  @media (max-width: 520px) {
    .brk-row { grid-template-columns: 1fr auto; }
    .brk-row span { display: none; }
    .brk-row .b-start { grid-column: 1; grid-row: 1; }
    .brk-row .b-end { grid-column: 1; grid-row: 2; }
    .brk-row button { grid-column: 2; grid-row: 1 / 3; }
    .brk-row { padding-bottom: 6px; border-bottom: 1px dashed var(--line); }
  }
  .dlg-btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
  .dlg-btns .primary { background: var(--in); font-size: 15px; padding: 10px 18px; }
  .history { list-style: none; padding: 0; margin: 12px 0 0; font-size: 14px; }
  .history li { padding: 10px 0; border-bottom: 1px solid var(--line); }
  .history .when { color: var(--muted); font-size: 12px; }
  .history .tag { display: inline-block; font-size: 12px; padding: 1px 6px; border-radius: 6px; margin-right: 6px;
                  border: 1px solid var(--line); }
  .history .tag.delete { color: var(--out); }
  .history .tag.update { color: var(--in); }
  .history .diff { margin-top: 4px; font-variant-numeric: tabular-nums; }
  .history .reason { color: var(--muted); margin-top: 2px; }
  summary { cursor: pointer; font-weight: 600; }
  .empty { color: var(--muted); text-align: center; padding: 16px 0; }
  .err { color: var(--out); text-align: center; min-height: 1.2em; margin-top: 10px; font-size: 14px; }
</style>
</head>
<body>
<main>
  <div class="header">
    <h1>勤怠記録</h1>
    <div class="row" id="userbar" hidden>
      <span class="me" id="me"></span>
      <button class="btn-sub" id="btn-logout">ログアウト</button>
    </div>
  </div>

  <section class="card auth" id="auth" hidden>
    <p class="auth-title" id="auth-title">ログイン</p>
    <form id="auth-form">
      <input type="email" id="auth-email" autocomplete="username" required placeholder="メールアドレス">
      <input type="password" id="auth-pw" autocomplete="current-password" required placeholder="パスワード">
      <p class="hint" id="auth-hint" hidden>8 文字以上で入力してください</p>
      <button type="submit" class="primary" id="auth-submit">ログイン</button>
    </form>
    <button class="switch" id="auth-switch">アカウントを作成する</button>
    <div class="err" id="auth-err"></div>
  </section>

  <div id="app" hidden>
    <section class="card">
      <p class="clock" id="clock">--:--:--</p>
      <p class="status" id="status">読み込み中…</p>
      <div class="buttons">
        <button id="btn-in" disabled>出勤</button>
        <button id="btn-out" disabled>退勤</button>
        <button id="btn-break" disabled>休憩開始</button>
      </div>
      <div class="err" id="err"></div>
    </section>

    <section class="card">
      <div class="row">
        <input type="month" id="month">
        <div class="total">合計 <span id="total">0:00</span></div>
      </div>
      <table>
        <thead><tr><th>日付</th><th>出勤</th><th>退勤</th><th class="num">休憩</th><th class="num">実働</th><th></th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
      <div class="empty" id="empty" hidden>記録がありません</div>
    </section>

    <section class="card">
      <details id="history-box">
        <summary>編集履歴</summary>
        <ul class="history" id="history"></ul>
        <div class="empty" id="history-empty" hidden>編集履歴はありません</div>
      </details>
    </section>
  </div>

  <dialog id="edit-dlg">
    <form id="edit-form" method="dialog">
      <h2 id="edit-title">記録の編集</h2>
      <label for="edit-in">出勤</label>
      <input type="datetime-local" id="edit-in" required>
      <label for="edit-out">退勤（勤務中なら空）</label>
      <input type="datetime-local" id="edit-out">
      <label>休憩</label>
      <div id="edit-breaks"></div>
      <button type="button" class="btn-sub" id="edit-add-break">＋ 休憩を追加</button>
      <label for="edit-reason">編集の理由（任意）</label>
      <input type="text" id="edit-reason" maxlength="200" placeholder="例：退勤の打刻忘れ">
      <div class="err" id="edit-err"></div>
      <div class="dlg-btns">
        <button type="button" class="btn-sub" id="edit-cancel">キャンセル</button>
        <button type="submit" class="primary" id="edit-save">保存</button>
      </div>
    </form>
  </dialog>
</main>

<script>
const $ = (id) => document.getElementById(id);
const TZ = 'Asia/Tokyo';
const fmtTime = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDate = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, month: '2-digit', day: '2-digit', weekday: 'short' });
const fmtClock = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

function nowJstMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year').value;
  const m = parts.find(p => p.type === 'month').value;
  return y + '-' + m;
}

// ISO(UTC) ⇔ datetime-local 入力値（日本時間）
const fmtLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false });
function isoToLocal(iso) { return iso ? fmtLocal.format(new Date(iso)).replace(' ', 'T') : ''; }
function localToIso(v) { return v ? new Date(v + ':00+09:00').toISOString() : null; }

function breakMs(breaks, until) {
  let sum = 0;
  for (const b of breaks || []) {
    const end = b.end ? new Date(b.end) : until;
    if (end) sum += end - new Date(b.start);
  }
  return sum;
}

function hm(ms) {
  const mins = Math.floor(ms / 60000);
  return Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
}

function showErr(msg) { $('err').textContent = msg || ''; }

async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(body.error || ('エラー (' + res.status + ')'));
    e.status = res.status;
    throw e;
  }
  return body;
}

// ---- 認証画面 ----
let authMode = 'login';

function setAuthMode(mode) {
  authMode = mode;
  const isRegister = mode === 'register';
  $('auth-title').textContent = isRegister ? 'アカウントを作成' : 'ログイン';
  $('auth-submit').textContent = isRegister ? '作成して始める' : 'ログイン';
  $('auth-switch').textContent = isRegister ? 'すでにアカウントがある場合はログイン' : 'アカウントを作成する';
  $('auth-pw').autocomplete = isRegister ? 'new-password' : 'current-password';
  $('auth-hint').hidden = !isRegister;
  $('auth-err').textContent = '';
}

function showAuth() {
  $('app').hidden = true;
  $('userbar').hidden = true;
  $('auth').hidden = false;
  $('auth-pw').value = '';
  setAuthMode('login');
  $('auth-email').focus();
}

function showApp(email) {
  $('auth').hidden = true;
  $('me').textContent = email;
  $('userbar').hidden = false;
  $('app').hidden = false;
}

$('auth-switch').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'register' : 'login'));

$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('auth-err').textContent = '';
  $('auth-submit').disabled = true;
  try {
    const path = authMode === 'register' ? '/api/register' : '/api/login';
    const body = { email: $('auth-email').value, password: $('auth-pw').value };
    const res = await api(path, { method: 'POST', body: JSON.stringify(body) });
    $('auth-pw').value = '';
    showApp(res.email);
    await refresh();
  } catch (err) {
    $('auth-err').textContent = err.message;
  } finally {
    $('auth-submit').disabled = false;
  }
});

$('btn-logout').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch (e) { /* 無視してログイン画面へ */ }
  showAuth();
});

// ---- 勤怠 ----
async function loadStatus() {
  const status = await api('/api/status');
  $('btn-in').disabled = status.working;
  $('btn-out').disabled = !status.working;
  $('btn-break').disabled = !status.working;
  $('btn-break').textContent = status.on_break ? '休憩終了' : '休憩開始';
  $('btn-break').dataset.kind = status.on_break ? 'break-end' : 'break-start';
  $('status').textContent = !status.working
    ? '未出勤'
    : status.on_break
      ? '休憩中（' + fmtTime.format(new Date(status.break_since)) + ' 〜）'
      : '出勤中（' + fmtTime.format(new Date(status.since)) + ' 〜）';
}

async function loadRecords() {
  const month = $('month').value;
  const { records } = await api('/api/records?month=' + encodeURIComponent(month));
  const tbody = $('rows');
  tbody.innerHTML = '';
  currentRecords = new Map(records.map(r => [String(r.id), r]));
  let total = 0;
  for (const r of records) {
    const inMs = new Date(r.clock_in);
    const outMs = r.clock_out ? new Date(r.clock_out) : null;
    const brk = breakMs(r.breaks, outMs || new Date());
    const dur = outMs ? outMs - inMs - brk : null;
    if (dur) total += dur;
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + fmtDate.format(inMs) + '</td>' +
      '<td>' + fmtTime.format(inMs) + '</td>' +
      '<td>' + (outMs ? fmtTime.format(outMs) : '<span style="color:var(--muted)">勤務中</span>') + '</td>' +
      '<td class="num">' + (r.breaks.length ? hm(brk) : '-') + '</td>' +
      '<td class="num">' + (dur !== null ? hm(dur) : '-') + '</td>' +
      '<td class="num acts"><button class="edit" data-id="' + r.id + '">編集</button>' +
      '<button class="del" data-id="' + r.id + '">削除</button></td>';
    tbody.appendChild(tr);
  }
  $('total').textContent = hm(total);
  $('empty').hidden = records.length > 0;
}

async function clock(kind) {
  showErr('');
  $('btn-in').disabled = $('btn-out').disabled = $('btn-break').disabled = true;
  try {
    await api('/api/' + kind, { method: 'POST' });
  } catch (e) {
    showErr(e.message);
  }
  await refresh();
}

async function refresh() {
  try {
    await loadStatus();
    await loadRecords();
    if ($('history-box').open) await loadHistory();
  } catch (e) {
    if (e.status === 401) { showAuth(); return; }
    showErr(e.message);
  }
}

$('btn-in').addEventListener('click', () => clock('clock-in'));
$('btn-out').addEventListener('click', () => clock('clock-out'));
$('btn-break').addEventListener('click', () => clock($('btn-break').dataset.kind));
$('month').addEventListener('change', () => loadRecords().catch(e => showErr(e.message)));
$('rows').addEventListener('click', async (e) => {
  const edit = e.target.closest('button.edit');
  if (edit) { openEdit(edit.dataset.id); return; }
  const btn = e.target.closest('button.del');
  if (!btn) return;
  const reason = prompt('この記録を削除しますか？\\n削除の理由（任意）を入力して OK を押してください', '');
  if (reason === null) return;
  try {
    await api('/api/records/' + btn.dataset.id, { method: 'DELETE', body: JSON.stringify({ reason }) });
    await refresh();
  } catch (err) {
    showErr(err.message);
  }
});

// ---- 編集 ----
let currentRecords = new Map();
let editingId = null;

function addBreakRow(b = {}) {
  const row = document.createElement('div');
  row.className = 'brk-row';
  row.innerHTML = '<input type="datetime-local" class="b-start" required><span>〜</span>' +
    '<input type="datetime-local" class="b-end"><button type="button" class="del">×</button>';
  row.querySelector('.b-start').value = isoToLocal(b.start);
  row.querySelector('.b-end').value = isoToLocal(b.end);
  row.querySelector('.b-start').setAttribute('aria-label', '休憩開始');
  row.querySelector('.b-end').setAttribute('aria-label', '休憩終了');
  row.querySelector('button').addEventListener('click', () => row.remove());
  $('edit-breaks').appendChild(row);
}

function openEdit(id) {
  const r = currentRecords.get(String(id));
  if (!r) return;
  editingId = r.id;
  $('edit-title').textContent = fmtDate.format(new Date(r.clock_in)) + ' の記録を編集';
  $('edit-in').value = isoToLocal(r.clock_in);
  $('edit-out').value = isoToLocal(r.clock_out);
  $('edit-breaks').innerHTML = '';
  for (const b of r.breaks) addBreakRow(b);
  $('edit-reason').value = '';
  $('edit-err').textContent = '';
  $('edit-dlg').showModal();
}

$('edit-add-break').addEventListener('click', () => addBreakRow());
$('edit-cancel').addEventListener('click', () => $('edit-dlg').close());
$('edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('edit-err').textContent = '';
  const breaks = [...$('edit-breaks').querySelectorAll('.brk-row')].map(row => ({
    start: localToIso(row.querySelector('.b-start').value),
    end: localToIso(row.querySelector('.b-end').value),
  }));
  const body = {
    clock_in: localToIso($('edit-in').value),
    clock_out: localToIso($('edit-out').value),
    breaks,
    reason: $('edit-reason').value,
  };
  $('edit-save').disabled = true;
  try {
    await api('/api/records/' + editingId, { method: 'PUT', body: JSON.stringify(body) });
    $('edit-dlg').close();
    await refresh();
  } catch (err) {
    $('edit-err').textContent = err.message;
  } finally {
    $('edit-save').disabled = false;
  }
});

// ---- 編集履歴 ----
const fmtWhen = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false });

function describe(snap) {
  if (!snap) return '';
  const out = snap.clock_out ? fmtTime.format(new Date(snap.clock_out)) : '勤務中';
  let s = fmtTime.format(new Date(snap.clock_in)) + '〜' + out;
  if (snap.breaks.length) {
    s += '（休憩 ' + snap.breaks.map(b =>
      fmtTime.format(new Date(b.start)) + '〜' + (b.end ? fmtTime.format(new Date(b.end)) : '')).join('、') + '）';
  } else {
    s += '（休憩なし）';
  }
  return s;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function loadHistory() {
  const { history } = await api('/api/history');
  const ul = $('history');
  ul.innerHTML = '';
  for (const h of history) {
    const li = document.createElement('li');
    const base = h.before || h.after;
    const day = fmtDate.format(new Date(base.clock_in));
    const label = h.action === 'delete' ? '削除' : '編集';
    let diff = h.action === 'delete'
      ? describe(h.before)
      : describe(h.before) + '<br>→ ' + describe(h.after);
    li.innerHTML =
      '<div class="when">' + fmtWhen.format(new Date(h.changed_at)) + '</div>' +
      '<div><span class="tag ' + esc(h.action) + '">' + label + '</span>' + esc(day) + ' の記録</div>' +
      '<div class="diff">' + diff + '</div>' +
      (h.reason ? '<div class="reason">理由：' + esc(h.reason) + '</div>' : '');
    ul.appendChild(li);
  }
  $('history-empty').hidden = history.length > 0;
}

$('history-box').addEventListener('toggle', () => {
  if ($('history-box').open) loadHistory().catch(e => showErr(e.message));
});

// 起動時：ログイン済みか確認
async function start() {
  $('month').value = nowJstMonth();
  setInterval(() => { $('clock').textContent = fmtClock.format(new Date()); }, 1000);
  $('clock').textContent = fmtClock.format(new Date());
  try {
    const me = await api('/api/me');
    showApp(me.email);
    await refresh();
  } catch (e) {
    showAuth();
  }
}
start();
</script>
</body>
</html>`;
