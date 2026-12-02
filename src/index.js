import { PAGE } from './page.js';
import {
  LOCK_MINUTES,
  MAX_FAILURES,
  SESSION_MAX_AGE,
  cookieFor,
  createSession,
  deleteSession,
  hashPassword,
  userFromRequest,
  verifyPassword,
} from './auth.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 日本時間(JST = UTC+9)の月初・翌月初を UTC の ISO 文字列で返す
function monthRange(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(month ?? '');
  if (!m) return null;
  const y = Number(m[1]);
  const mon = Number(m[2]);
  if (mon < 1 || mon > 12) return null;
  const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
  const start = new Date(Date.UTC(y, mon - 1, 1) - JST_OFFSET_MS);
  const end = new Date(Date.UTC(y, mon, 1) - JST_OFFSET_MS);
  return { start: start.toISOString(), end: end.toISOString() };
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function getOpenRecord(db, userId) {
  return db
    .prepare(
      'SELECT id, clock_in FROM records WHERE user_id = ? AND clock_out IS NULL ORDER BY clock_in DESC LIMIT 1'
    )
    .bind(userId)
    .first();
}

async function getOpenBreak(db, recordId) {
  return db
    .prepare('SELECT id, break_start FROM breaks WHERE record_id = ? AND break_end IS NULL LIMIT 1')
    .bind(recordId)
    .first();
}

// 記録 1 件の内容（出勤・退勤・休憩）。本人の記録でなければ null
async function snapshot(db, userId, recordId) {
  const rec = await db
    .prepare('SELECT id, clock_in, clock_out FROM records WHERE id = ? AND user_id = ?')
    .bind(recordId, userId)
    .first();
  if (!rec) return null;
  const { results } = await db
    .prepare('SELECT break_start AS start, break_end AS end FROM breaks WHERE record_id = ? ORDER BY break_start ASC')
    .bind(recordId)
    .all();
  return { clock_in: rec.clock_in, clock_out: rec.clock_out, breaks: results };
}

function toIso(v) {
  if (typeof v !== 'string' || v === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// 編集内容を検証し、正規化した { clock_in, clock_out, breaks } を返す。不正なら { error }
function validateEdit(body) {
  const clockIn = toIso(body.clock_in);
  if (!clockIn) return { error: '出勤時刻が正しくありません' };
  let clockOut = null;
  if (body.clock_out !== null && body.clock_out !== undefined && body.clock_out !== '') {
    clockOut = toIso(body.clock_out);
    if (!clockOut) return { error: '退勤時刻が正しくありません' };
    if (clockOut <= clockIn) return { error: '退勤時刻は出勤時刻より後にしてください' };
  }
  const now = new Date().toISOString();
  if (clockIn > now || (clockOut && clockOut > now)) {
    return { error: '未来の時刻は指定できません' };
  }

  const rawBreaks = Array.isArray(body.breaks) ? body.breaks : [];
  if (rawBreaks.length > 20) return { error: '休憩が多すぎます' };
  const breaks = [];
  for (const b of rawBreaks) {
    const start = toIso(b?.start);
    if (!start) return { error: '休憩の開始時刻が正しくありません' };
    let end = null;
    if (b.end !== null && b.end !== undefined && b.end !== '') {
      end = toIso(b.end);
      if (!end) return { error: '休憩の終了時刻が正しくありません' };
      if (end <= start) return { error: '休憩の終了は開始より後にしてください' };
    }
    if (end && end > now) return { error: '未来の時刻は指定できません' };
    breaks.push({ start, end });
  }
  breaks.sort((a, b) => (a.start < b.start ? -1 : 1));

  for (let i = 0; i < breaks.length; i++) {
    const b = breaks[i];
    if (b.start < clockIn) return { error: '休憩は出勤時刻より後にしてください' };
    if (clockOut && (b.start >= clockOut || !b.end || b.end > clockOut)) {
      return { error: '休憩は出勤から退勤までの間にしてください' };
    }
    if (!b.end && i !== breaks.length - 1) return { error: '終了していない休憩は最後の 1 件だけにしてください' };
    const next = breaks[i + 1];
    if (next && b.end && next.start < b.end) return { error: '休憩の時間が重なっています' };
  }

  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length > 200) return { error: '理由は 200 文字以内にしてください' };

  return { value: { clock_in: clockIn, clock_out: clockOut, breaks }, reason };
}

function historyStmt(db, userId, recordId, action, before, after, reason, at) {
  return db
    .prepare(
      'INSERT INTO record_history (user_id, record_id, action, before_json, after_json, reason, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      userId,
      recordId,
      action,
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      reason || null,
      at
    );
}

// ログイン後に使う API
async function handleApi(request, env, url, user) {
  const { pathname } = url;
  const method = request.method;
  const db = env.DB;
  const uid = user.id;

  if (pathname === '/api/me' && method === 'GET') {
    return json({ email: user.email });
  }

  if (pathname === '/api/status' && method === 'GET') {
    const open = await getOpenRecord(db, uid);
    const brk = open ? await getOpenBreak(db, open.id) : null;
    return json({
      working: !!open,
      since: open?.clock_in ?? null,
      id: open?.id ?? null,
      on_break: !!brk,
      break_since: brk?.break_start ?? null,
    });
  }

  if (pathname === '/api/clock-in' && method === 'POST') {
    if (await getOpenRecord(db, uid)) {
      return json({ error: 'すでに出勤中です' }, 409);
    }
    const now = new Date().toISOString();
    const res = await db
      .prepare('INSERT INTO records (clock_in, user_id) VALUES (?, ?) RETURNING id, clock_in, clock_out')
      .bind(now, uid)
      .first();
    return json(res, 201);
  }

  if (pathname === '/api/clock-out' && method === 'POST') {
    const open = await getOpenRecord(db, uid);
    if (!open) {
      return json({ error: '出勤中の記録がありません' }, 409);
    }
    const now = new Date().toISOString();
    // 休憩中なら、その休憩も退勤時刻で終える
    await db.batch([
      db.prepare('UPDATE breaks SET break_end = ? WHERE record_id = ? AND break_end IS NULL').bind(now, open.id),
      db.prepare('UPDATE records SET clock_out = ? WHERE id = ? AND user_id = ?').bind(now, open.id, uid),
    ]);
    return json({ id: open.id, clock_in: open.clock_in, clock_out: now });
  }

  if (pathname === '/api/break-start' && method === 'POST') {
    const open = await getOpenRecord(db, uid);
    if (!open) return json({ error: '出勤中の記録がありません' }, 409);
    if (await getOpenBreak(db, open.id)) return json({ error: 'すでに休憩中です' }, 409);
    const now = new Date().toISOString();
    await db.prepare('INSERT INTO breaks (record_id, break_start) VALUES (?, ?)').bind(open.id, now).run();
    return json({ ok: true, break_start: now }, 201);
  }

  if (pathname === '/api/break-end' && method === 'POST') {
    const open = await getOpenRecord(db, uid);
    const brk = open ? await getOpenBreak(db, open.id) : null;
    if (!brk) return json({ error: '休憩中ではありません' }, 409);
    const now = new Date().toISOString();
    await db.prepare('UPDATE breaks SET break_end = ? WHERE id = ?').bind(now, brk.id).run();
    return json({ ok: true, break_end: now });
  }

  if (pathname === '/api/records' && method === 'GET') {
    const range = monthRange(url.searchParams.get('month'));
    if (!range) return json({ error: 'month は YYYY-MM 形式で指定してください' }, 400);
    const [recs, brks] = await db.batch([
      db
        .prepare(
          'SELECT id, clock_in, clock_out FROM records WHERE user_id = ? AND clock_in >= ? AND clock_in < ? ORDER BY clock_in ASC'
        )
        .bind(uid, range.start, range.end),
      db
        .prepare(
          `SELECT b.record_id, b.break_start AS start, b.break_end AS end FROM breaks b
           JOIN records r ON r.id = b.record_id
           WHERE r.user_id = ? AND r.clock_in >= ? AND r.clock_in < ? ORDER BY b.break_start ASC`
        )
        .bind(uid, range.start, range.end),
    ]);
    const byRecord = new Map();
    for (const b of brks.results) {
      if (!byRecord.has(b.record_id)) byRecord.set(b.record_id, []);
      byRecord.get(b.record_id).push({ start: b.start, end: b.end });
    }
    const records = recs.results.map((r) => ({ ...r, breaks: byRecord.get(r.id) ?? [] }));
    return json({ records });
  }

  if (pathname === '/api/history' && method === 'GET') {
    const { results } = await db
      .prepare(
        'SELECT id, record_id, action, before_json, after_json, reason, changed_at FROM record_history WHERE user_id = ? ORDER BY changed_at DESC, id DESC LIMIT 100'
      )
      .bind(uid)
      .all();
    const history = results.map((h) => ({
      id: h.id,
      record_id: h.record_id,
      action: h.action,
      before: h.before_json ? JSON.parse(h.before_json) : null,
      after: h.after_json ? JSON.parse(h.after_json) : null,
      reason: h.reason,
      changed_at: h.changed_at,
    }));
    return json({ history });
  }

  const recMatch = /^\/api\/records\/(\d+)$/.exec(pathname);

  if (recMatch && method === 'PUT') {
    const id = Number(recMatch[1]);
    const body = await readJson(request);
    if (!body) return json({ error: 'リクエストが不正です' }, 400);
    const before = await snapshot(db, uid, id);
    if (!before) return json({ error: '記録が見つかりません' }, 404);

    const checked = validateEdit(body);
    if (checked.error) return json({ error: checked.error }, 400);
    const after = checked.value;

    if (!after.clock_out) {
      const open = await getOpenRecord(db, uid);
      if (open && open.id !== id) {
        return json({ error: '出勤中の記録が別にあるため、退勤時刻は空にできません' }, 409);
      }
    } else if (after.breaks.some((b) => !b.end)) {
      return json({ error: '退勤済みの記録の休憩には終了時刻が必要です' }, 400);
    }

    if (JSON.stringify(before) === JSON.stringify(after)) {
      return json({ ok: true, changed: false });
    }

    const now = new Date().toISOString();
    await db.batch([
      db
        .prepare('UPDATE records SET clock_in = ?, clock_out = ? WHERE id = ? AND user_id = ?')
        .bind(after.clock_in, after.clock_out, id, uid),
      db.prepare('DELETE FROM breaks WHERE record_id = ?').bind(id),
      ...after.breaks.map((b) =>
        db.prepare('INSERT INTO breaks (record_id, break_start, break_end) VALUES (?, ?, ?)').bind(id, b.start, b.end)
      ),
      historyStmt(db, uid, id, 'update', before, after, checked.reason, now),
    ]);
    return json({ ok: true, changed: true });
  }

  if (recMatch && method === 'DELETE') {
    const id = Number(recMatch[1]);
    const before = await snapshot(db, uid, id);
    if (!before) return json({ error: '記録が見つかりません' }, 404);
    const body = (await readJson(request)) ?? {};
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
    const now = new Date().toISOString();
    await db.batch([
      db.prepare('DELETE FROM breaks WHERE record_id = ?').bind(id),
      db.prepare('DELETE FROM records WHERE id = ? AND user_id = ?').bind(id, uid),
      historyStmt(db, uid, id, 'delete', before, null, reason, now),
    ]);
    return json({ ok: true });
  }

  return json({ error: 'Not Found' }, 404);
}

async function handleRegister(request, env) {
  const body = await readJson(request);
  if (!body) return json({ error: 'リクエストが不正です' }, 400);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = body.password;

  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ error: 'メールアドレスの形式が正しくありません' }, 400);
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return json({ error: 'パスワードは 8 文字以上 128 文字以下にしてください' }, 400);
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return json({ error: 'このメールアドレスは登録済みです' }, 409);
  }

  const hash = await hashPassword(password);
  const row = await env.DB
    .prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?) RETURNING id')
    .bind(email, hash, new Date().toISOString())
    .first();

  const token = await createSession(env.DB, row.id);
  return json({ ok: true, email }, 201, {
    'Set-Cookie': cookieFor(request, token, SESSION_MAX_AGE),
  });
}

async function handleLogin(request, env) {
  const body = await readJson(request);
  if (!body) return json({ error: 'リクエストが不正です' }, 400);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const db = env.DB;
  const now = new Date();

  const user = await db
    .prepare('SELECT id, email, password_hash, failed_count, locked_until FROM users WHERE email = ?')
    .bind(email)
    .first();

  if (user?.locked_until && user.locked_until > now.toISOString()) {
    return json({ error: '試行回数が多すぎます。しばらくしてから再度お試しください' }, 429);
  }

  const ok = await verifyPassword(password, user?.password_hash ?? null);
  if (!user || !ok) {
    if (user) {
      const failures = user.failed_count + 1;
      const locked =
        failures >= MAX_FAILURES
          ? new Date(now.getTime() + LOCK_MINUTES * 60 * 1000).toISOString()
          : null;
      await db
        .prepare('UPDATE users SET failed_count = ?, locked_until = ? WHERE id = ?')
        .bind(failures >= MAX_FAILURES ? 0 : failures, locked, user.id)
        .run();
    }
    return json({ error: 'メールアドレスまたはパスワードが違います' }, 401);
  }

  await db
    .prepare('UPDATE users SET failed_count = 0, locked_until = NULL WHERE id = ?')
    .bind(user.id)
    .run();
  const token = await createSession(db, user.id);
  return json({ ok: true, email: user.email }, 200, {
    'Set-Cookie': cookieFor(request, token, SESSION_MAX_AGE),
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    try {
      if (pathname === '/' && method === 'GET') {
        return new Response(PAGE, {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }

      if (pathname === '/api/register' && method === 'POST') {
        return await handleRegister(request, env);
      }

      if (pathname === '/api/login' && method === 'POST') {
        return await handleLogin(request, env);
      }

      if (pathname === '/api/logout' && method === 'POST') {
        await deleteSession(request, env.DB);
        return json({ ok: true }, 200, { 'Set-Cookie': cookieFor(request, '', 0) });
      }

      if (pathname.startsWith('/api/')) {
        const user = await userFromRequest(request, env.DB);
        if (!user) {
          return json({ error: 'ログインが必要です' }, 401);
        }
        return await handleApi(request, env, url, user);
      }

      return new Response('Not Found', { status: 404 });
    } catch (err) {
      console.error(err);
      return json({ error: 'Internal Server Error' }, 500);
    }
  },
};
