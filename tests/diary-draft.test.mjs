import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDiaryDraft, initDiaryDraft } from '../js/draft.js';

test('combines only entered facts in reading order', () => {
  assert.equal(buildDiaryDraft({
    note: '  公園を歩いた  ', mood: 'ふつう',
    categories: [{ key: 'walk', label: '散歩', unit: '分' }, { key: 'study', label: '勉強' }],
    values: { walk: 15, study: 0, unknown: 3 },
  }), '公園を歩いた\n気分：ふつう\n今日の活動：散歩 15分');
});
test('empty and invalid facts do not create a draft', () => {
  assert.equal(buildDiaryDraft({ note: '   ', categories: [{ key: 'walk', label: '散歩' }], values: { walk: NaN } }), '');
});

const rig = () => {
  const elements = new Map();
  const get = (key) => {
    if (!elements.has(key)) {
      elements.set(key, { value: '', textContent: '', open: true, disabled: false,
        focus() {}, addEventListener(evt, fn) { this[evt] = fn; } });
    }
    return elements.get(key);
  };
  const data = { date: '2026-12-07', entry: null, photo: null };
  const draft = initDiaryDraft({ root: { getElementById: get }, today: () => data.date,
    getEntry: () => data.entry, getPhoto: () => data.photo, getFacts: () => ({ mood: 'ふつう' }) });
  const make = () => get('diaryDraftMake').click();
  const insert = () => get('diaryDraftInsert').click();
  return { get, data, draft, make, insert };
};
test('edits a preview and inserts text without saving to storage', () => {
  const { get, data, draft, make, insert } = rig();
  make();
  get('diaryDraftPreview').value = '編集済み';
  insert();
  assert.equal(get('diaryText').value, '編集済み');
  assert.equal(data.entry, null);
  assert.equal(draft.canSave(), true);
  assert.equal(draft.hasInserted(), true);
  draft.afterSave();
  assert.equal(draft.hasInserted(), false);
});
test('preview never overwrites unsaved or saved body', () => {
  const { get, data, make, insert } = rig();
  make();
  get('diaryText').value = '編集中';
  insert();
  assert.equal(get('diaryText').value, '編集中');
  get('diaryText').value = '';
  data.entry = { text: '保存済み' };
  insert();
  assert.equal(get('diaryText').value, '');
});
test('cancel clears only temporary inputs, not the main body', () => {
  const { get, make } = rig();
  make(); get('diaryText').value = '本文';
  get('diaryDraftCancel').click();
  assert.equal(get('diaryDraftPreview').value, '');
  assert.equal(get('diaryText').value, '本文');
  assert.equal(get('diaryDraftPanel').open, false);
});
test('same-day concurrent entry or photo edits block draft save', () => {
  const { data, draft, make, insert } = rig();
  make(); insert();
  data.photo = 'changed';
  assert.equal(draft.canSave(), false);
  data.photo = null;
  data.entry = { text: '他タブの本文' };
  assert.equal(draft.canSave(), false);
});
test('date rollover blocks insert and save', () => {
  const a = rig();
  a.make(); a.data.date = '2026-12-08'; a.insert();
  assert.equal(a.get('diaryText').value, '');
  const b = rig();
  b.make(); b.insert(); b.data.date = '2026-12-08';
  assert.equal(b.draft.canSave(), false);
});
