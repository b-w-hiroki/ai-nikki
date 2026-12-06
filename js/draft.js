// この画面で選んだ事実だけを並べる。生成AIや通信は使わない。
const clean = (value) => typeof value === 'string' ? value.trim() : '';

export function buildDiaryDraft({ mood = '', note = '', categories = [], values = {} } = {}) {
  const lines = [];
  if (clean(note)) lines.push(clean(note));
  if (clean(mood)) lines.push(`気分：${clean(mood)}`);
  const activities = categories.flatMap(({ key, label, unit }) => {
    if (!Object.hasOwn(values, key)) return [];
    const value = values[key];
    return clean(label) && Number.isFinite(value) && value > 0
      ? [`${clean(label)} ${value}${clean(unit)}`] : [];
  });
  if (activities.length) lines.push(`今日の活動：${activities.join('、')}`);
  return lines.join('\n');
}

export function initDiaryDraft({ root, today, getEntry, getPhoto, getFacts }) {
  const byId = (id) => root.getElementById(id);
  const panel = byId('diaryDraftPanel');
  if (!panel) return null;
  const body = byId('diaryText');
  const note = byId('diaryDraftNote');
  const preview = byId('diaryDraftPreview');
  const status = byId('diaryDraftStatus');
  const insert = byId('diaryDraftInsert');
  const date = today();
  let insertedSnapshot = null;
  const snapshot = () => JSON.stringify([getEntry(date) ?? null, getPhoto(date) ?? null]);
  const validateDate = () => {
    if (today() === date) return true;
    status.textContent = '日付が変わりました。ページを開き直してから下書きを作ってください。';
    return false;
  };
  const reset = () => {
    note.value = '';
    preview.value = '';
    status.textContent = '';
    insert.disabled = true;
  };
  byId('diaryDraftMake').addEventListener('click', () => {
    if (!validateDate()) return;
    preview.value = buildDiaryDraft({ ...getFacts(), note: note.value });
    insert.disabled = !preview.value;
    status.textContent = preview.value
      ? '下書きはここで直せます。まだ保存していません。'
      : '気分、活動、ひとことのいずれかを入力してください。';
  });
  preview.addEventListener('input', () => { insert.disabled = !clean(preview.value); });
  byId('diaryDraftCancel').addEventListener('click', () => {
    reset();
    panel.open = false;
    byId('diaryDraftToggle').focus();
  });
  insert.addEventListener('click', () => {
    if (!validateDate() || !clean(preview.value)) return;
    if (clean(body.value) || clean(getEntry(date)?.text)) {
      status.textContent = 'すでに本文があります。上書きしません。必要な部分だけコピーしてください。';
      return;
    }
    insertedSnapshot = snapshot();
    body.value = clean(preview.value);
    reset();
    panel.open = false;
    body.focus();
  });
  return {
    hasInserted: () => insertedSnapshot !== null,
    canSave: () => insertedSnapshot === null || (today() === date && snapshot() === insertedSnapshot),
    afterSave() { insertedSnapshot = null; },
  };
}
