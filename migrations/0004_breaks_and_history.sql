-- 休憩（1 つの勤務記録に複数持てる）
CREATE TABLE IF NOT EXISTS breaks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id    INTEGER NOT NULL REFERENCES records (id),
  break_start  TEXT NOT NULL,   -- ISO 8601 (UTC)
  break_end    TEXT             -- NULL while on break
);

CREATE INDEX IF NOT EXISTS idx_breaks_record ON breaks (record_id, break_start);

-- 記録の編集・削除の履歴。記録が削除されても履歴は残すため、record_id に外部キーは付けない
CREATE TABLE IF NOT EXISTS record_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users (id),
  record_id    INTEGER NOT NULL,
  action       TEXT NOT NULL,   -- 'update' | 'delete'
  before_json  TEXT,            -- 変更前の内容（出勤・退勤・休憩）
  after_json   TEXT,            -- 変更後の内容（削除時は NULL）
  reason       TEXT,
  changed_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_history_user_changed ON record_history (user_id, changed_at);
