import { useEffect, useRef, useState, type FormEvent } from 'react';
import axios from 'axios';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material';
import { createRecord, deleteRecord, getRecord, listRecords, updateRecord, type RsvpData, type RsvpRecord } from './api';

const pageSize = 10;
const fetchSize = 100;
const attendanceLabels: Record<RsvpRecord['attendance'], string> = {
  attending: '出席',
  declined: '不出席',
  tentative: '待確認',
};
const invitationLabels: Record<RsvpData['invitation_type'], string> = {
  digital: '電子喜帖',
  paper: '紙本喜帖',
  none: '不需要',
};

interface FormData {
  guest_name: string;
  attendance: RsvpData['attendance'] | '';
  adult_count: string;
  child_count: string;
  high_chair_count: string;
  dietary_notes: string;
  invitation_type: RsvpData['invitation_type'];
  contact_info: string;
  mailing_address: string;
  relationship_group: string;
  notes: string;
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'view' | 'edit' | 'delete'; record: RsvpRecord }
  | null;

interface Filters {
  name: string;
  attendance: RsvpRecord['attendance'] | '';
}

interface FilterCache {
  filters: Filters;
  revision: number;
  records: RsvpRecord[];
}

function initialForm(record?: RsvpRecord): FormData {
  return {
    guest_name: record?.guest_name ?? '',
    attendance: record?.attendance === 'tentative' ? '' : (record?.attendance ?? ''),
    adult_count: String(record?.adult_count ?? 0),
    child_count: String(record?.child_count ?? 0),
    high_chair_count: String(record?.high_chair_count ?? 0),
    dietary_notes: record?.dietary_notes ?? '',
    invitation_type: record?.invitation_type ?? 'none',
    contact_info: record?.contact_info ?? '',
    mailing_address: record?.mailing_address ?? '',
    relationship_group: record?.relationship_group ?? '',
    notes: record?.notes ?? '',
  };
}

function toRsvpData(form: FormData): RsvpData {
  const counts = [form.adult_count, form.child_count, form.high_chair_count];
  if (!form.guest_name.trim() || !form.attendance) {
    throw new Error('請填寫姓名及出席意願。');
  }
  if (counts.some((value) => !/^\d+$/.test(value) || Number(value) > 30)) {
    throw new Error('人數必須是 0 至 30 的整數。');
  }
  const [adultCount, childCount, highChairCount] = counts.map(Number);
  if (highChairCount > childCount) throw new Error('兒童椅數量不可超過小孩人數。');
  if (form.attendance === 'declined' && (adultCount !== 0 || childCount !== 0 || highChairCount !== 0)) {
    throw new Error('不出席時，大人、小孩和兒童椅數量都必須為 0。');
  }
  if (form.invitation_type === 'digital' && !form.contact_info.trim()) {
    throw new Error('電子喜帖需要填寫電子郵件或電話。');
  }
  if (form.invitation_type === 'paper' && !form.mailing_address.trim()) {
    throw new Error('紙本喜帖需要填寫郵寄地址。');
  }
  return {
    guest_name: form.guest_name,
    attendance: form.attendance,
    adult_count: adultCount,
    child_count: childCount,
    high_chair_count: highChairCount,
    dietary_notes: form.dietary_notes,
    invitation_type: form.invitation_type,
    contact_info: form.contact_info.trim() ? form.contact_info : null,
    mailing_address: form.mailing_address.trim() ? form.mailing_address : null,
    relationship_group: form.relationship_group.trim() ? form.relationship_group : null,
    notes: form.notes.trim() ? form.notes : null,
  };
}

function errorMessage(error: unknown, action: 'query' | 'save' | 'delete'): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 404) return '找不到這筆資料，可能已被刪除，請重新整理。';
    if (error.response?.status === 422) return '資料不符合後端驗證規則，請檢查欄位後再試。';
    if ((!error.response || error.response.status >= 500) && action !== 'query') return '無法確認操作是否成功，請重新查詢後再操作，避免重複送出。';
    return '連線或伺服器發生錯誤，請稍後再試。';
  }
  return error instanceof Error ? error.message : '發生未知錯誤，請稍後再試。';
}

export default function ManagerPage({ variant = 'cards' }: { variant?: 'cards' | 'table' }) {
  const [records, setRecords] = useState<RsvpRecord[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [form, setForm] = useState<FormData>(() => initialForm());
  const [filterInput, setFilterInput] = useState<Filters>({ name: '', attendance: '' });
  const [filters, setFilters] = useState<Filters>({ name: '', attendance: '' });
  const filterCache = useRef<FilterCache | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadRecords() {
      if (variant !== 'table' || (!filters.name && !filters.attendance)) {
        return listRecords(offset, pageSize + 1, controller.signal);
      }

      let cache = filterCache.current;
      if (!cache || cache.revision !== revision || cache.filters.name !== filters.name || cache.filters.attendance !== filters.attendance) {
        const allRecords: RsvpRecord[] = [];
        let nextOffset = 0;
        let batch: RsvpRecord[];
        do {
          batch = await listRecords(nextOffset, fetchSize, controller.signal);
          allRecords.push(...batch);
          nextOffset += batch.length;
        } while (batch.length === fetchSize);
        const name = filters.name.toLocaleLowerCase();
        cache = {
          filters,
          revision,
          records: allRecords.filter((record) =>
            (!name || record.guest_name.toLocaleLowerCase().includes(name))
            && (!filters.attendance || record.attendance === filters.attendance)),
        };
        if (!controller.signal.aborted) filterCache.current = cache;
      }
      return cache.records.slice(offset, offset + pageSize + 1);
    }

    loadRecords().then((result) => {
      if (controller.signal.aborted) return;
      if (result.length === 0 && offset > 0) {
        setOffset((current) => Math.max(0, current - pageSize));
        return;
      }
      setRecords(result.slice(0, pageSize));
      setHasNext(result.length > pageSize);
      setError('');
      setLoading(false);
    }).catch((caught: unknown) => {
      if (controller.signal.aborted) return;
      setError(errorMessage(caught, 'query'));
      setLoading(false);
    });
    return () => controller.abort();
  }, [offset, revision, filters, variant]);

  function refresh() {
    setLoading(true);
    setRevision((current) => current + 1);
  }

  function changePage(nextOffset: number) {
    setLoading(true);
    setOffset(nextOffset);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    filterCache.current = null;
    setLoading(true);
    setOffset(0);
    setFilters({ name: filterInput.name.trim(), attendance: filterInput.attendance });
  }

  function clearSearch() {
    setFilterInput({ name: '', attendance: '' });
    setFilters({ name: '', attendance: '' });
    setOffset(0);
    setLoading(true);
  }

  function openCreate() {
    setForm(initialForm());
    setDialogError('');
    setDialog({ kind: 'create' });
  }

  async function openRecord(id: number, kind: 'view' | 'edit' | 'delete') {
    setOpeningId(id);
    setError('');
    try {
      const record = await getRecord(id);
      setForm(initialForm(record));
      setDialogError('');
      setDialog({ kind, record });
    } catch (caught) {
      setError(errorMessage(caught, 'query'));
    } finally {
      setOpeningId(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || (dialog.kind !== 'create' && dialog.kind !== 'edit') || busy) return;
    let data: RsvpData;
    try {
      data = toRsvpData(form);
    } catch (caught) {
      setDialogError(errorMessage(caught, 'save'));
      return;
    }
    setBusy(true);
    setDialogError('');
    try {
      if (dialog.kind === 'create') {
        await createRecord(data);
        setNotice('賓客資料已新增。');
      } else {
        await updateRecord(dialog.record.id, data);
        setNotice('賓客資料已更新。');
      }
      setDialog(null);
      refresh();
    } catch (caught) {
      setDialogError(errorMessage(caught, 'save'));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!dialog || dialog.kind !== 'delete' || busy) return;
    setBusy(true);
    setDialogError('');
    try {
      await deleteRecord(dialog.record.id);
      setNotice('賓客資料已刪除。');
      setDialog(null);
      refresh();
    } catch (caught) {
      setDialogError(errorMessage(caught, 'delete'));
    } finally {
      setBusy(false);
    }
  }

  function updateField<K extends keyof FormData>(field: K, value: FormData[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const isForm = dialog?.kind === 'create' || dialog?.kind === 'edit';

  return (
    <section className="manager-section">
      <div className="manager-heading">
        <div>
          <div className="eyebrow"><span /> RSVP MANAGER</div>
          <h1>賓客<span>回覆管理。</span></h1>
          <p>查看及管理已確認的出席資料。</p>
        </div>
        <Button variant="contained" disableElevation onClick={openCreate} disabled={loading || openingId !== null}>＋ 新增賓客</Button>
      </div>

      {variant === 'table' && (
        <form className="manager-search" onSubmit={search}>
          <TextField label="姓名" size="small" value={filterInput.name} onChange={(event) => setFilterInput((current) => ({ ...current, name: event.target.value }))} />
          <TextField select label="出席意願" size="small" value={filterInput.attendance} onChange={(event) => setFilterInput((current) => ({ ...current, attendance: event.target.value as Filters['attendance'] }))}>
            <MenuItem value="">全部</MenuItem><MenuItem value="attending">出席</MenuItem><MenuItem value="declined">不出席</MenuItem><MenuItem value="tentative">待確認</MenuItem>
          </TextField>
          <Button type="submit" variant="contained" disableElevation disabled={loading || openingId !== null}>查詢</Button>
          <Button type="button" disabled={loading || openingId !== null} onClick={clearSearch}>清除條件</Button>
        </form>
      )}
      {notice && <Alert severity="success" onClose={() => setNotice('')} className="manager-alert">{notice}</Alert>}
      {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={refresh}>重新整理</Button>} className="manager-alert">{error}</Alert>}
      {loading ? (
        <div className="manager-state"><CircularProgress size={24} /> 載入賓客資料中...</div>
      ) : !error && records.length === 0 ? (
        <div className="manager-state">{filters.name || filters.attendance ? '沒有符合查詢條件的賓客資料。' : '目前沒有賓客回覆，請點選「新增賓客」建立資料。'}</div>
      ) : !error && variant === 'cards' ? (
        <div className="manager-grid">
          {records.map((record) => (
            <article className="manager-card" key={record.id}>
              <div className="manager-card-heading">
                <h2>{record.guest_name}</h2>
                <span className={`manager-status ${record.attendance}`}>{attendanceLabels[record.attendance]}</span>
              </div>
              <p>大人 {record.adult_count} 位・小孩 {record.child_count} 位</p>
              <p>喜帖：{invitationLabels[record.invitation_type]}</p>
              <div className="manager-card-actions">
                <Button size="small" disabled={openingId !== null} onClick={() => openRecord(record.id, 'view')}>查看</Button>
                <Button size="small" disabled={openingId !== null} onClick={() => openRecord(record.id, 'edit')}>編輯</Button>
                <Button size="small" color="error" disabled={openingId !== null} onClick={() => openRecord(record.id, 'delete')}>刪除</Button>
                {openingId === record.id && <CircularProgress size={16} aria-label="載入資料中" />}
              </div>
            </article>
          ))}
        </div>
      ) : !error && (
        <div className="manager-table-wrap">
          <table className="manager-table">
            <thead><tr><th scope="col">姓名</th><th scope="col">出席意願</th><th scope="col">大人</th><th scope="col">小孩</th><th scope="col">喜帖</th><th scope="col">操作</th></tr></thead>
            <tbody>{records.map((record) => (
              <tr key={record.id}>
                <td>{record.guest_name}</td>
                <td><span className={`manager-status ${record.attendance}`}>{attendanceLabels[record.attendance]}</span></td>
                <td>{record.adult_count}</td><td>{record.child_count}</td><td>{invitationLabels[record.invitation_type]}</td>
                <td className="manager-table-actions">
                  <Button size="small" disabled={openingId !== null} onClick={() => openRecord(record.id, 'view')}>查看</Button>
                  <Button size="small" disabled={openingId !== null} onClick={() => openRecord(record.id, 'edit')}>編輯</Button>
                  <Button size="small" color="error" disabled={openingId !== null} onClick={() => openRecord(record.id, 'delete')}>刪除</Button>
                  {openingId === record.id && <CircularProgress size={16} aria-label="載入資料中" />}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {!error && <nav className="manager-pagination" aria-label="賓客資料分頁">
        <Button disabled={loading || openingId !== null || offset === 0} onClick={() => changePage(Math.max(0, offset - pageSize))}>上一頁</Button>
        <span>第 {Math.floor(offset / pageSize) + 1} 頁</span>
        <Button disabled={loading || openingId !== null || !hasNext} onClick={() => changePage(offset + pageSize)}>下一頁</Button>
      </nav>}

      <Dialog open={dialog !== null} onClose={busy ? undefined : () => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{dialog?.kind === 'create' ? '新增賓客' : dialog?.kind === 'edit' ? '編輯賓客資料' : dialog?.kind === 'delete' ? '確認刪除' : '賓客資料'}</DialogTitle>
        {isForm && (
          <form onSubmit={save}>
            <DialogContent className="manager-dialog-content">
              {dialogError && <Alert severity="error">{dialogError}</Alert>}
              {dialog?.kind === 'edit' && dialog.record.attendance === 'tentative' && <Alert severity="info">此紀錄原為待確認，後端目前僅接受出席或不出席；儲存前請選擇。</Alert>}
              <div className="manager-form">
                <TextField label="姓名" required value={form.guest_name} onChange={(event) => updateField('guest_name', event.target.value)} />
                <TextField select label="出席意願" required value={form.attendance} onChange={(event) => updateField('attendance', event.target.value as FormData['attendance'])}>
                  <MenuItem value="attending">出席</MenuItem><MenuItem value="declined">不出席</MenuItem>
                </TextField>
                <TextField label="大人人數" type="number" required value={form.adult_count} onChange={(event) => updateField('adult_count', event.target.value)} slotProps={{ htmlInput: { min: 0, max: 30, step: 1 } }} />
                <TextField label="小孩人數" type="number" required value={form.child_count} onChange={(event) => updateField('child_count', event.target.value)} slotProps={{ htmlInput: { min: 0, max: 30, step: 1 } }} />
                <TextField label="兒童椅數量" type="number" required value={form.high_chair_count} onChange={(event) => updateField('high_chair_count', event.target.value)} slotProps={{ htmlInput: { min: 0, max: 30, step: 1 } }} />
                <TextField select label="喜帖形式" value={form.invitation_type} onChange={(event) => updateField('invitation_type', event.target.value as FormData['invitation_type'])}>
                  <MenuItem value="digital">電子喜帖</MenuItem><MenuItem value="paper">紙本喜帖</MenuItem><MenuItem value="none">不需要</MenuItem>
                </TextField>
                <TextField className="manager-form-wide" label="飲食需求" placeholder="沒有需求可留空" value={form.dietary_notes} onChange={(event) => updateField('dietary_notes', event.target.value)} />
                <TextField className="manager-form-wide" label="聯絡方式" helperText="電子喜帖需填寫電子郵件或電話" value={form.contact_info} onChange={(event) => updateField('contact_info', event.target.value)} />
                <TextField className="manager-form-wide" label="郵寄地址" helperText="紙本喜帖需要填寫" value={form.mailing_address} onChange={(event) => updateField('mailing_address', event.target.value)} />
                <TextField className="manager-form-wide" label="親友關係" value={form.relationship_group} onChange={(event) => updateField('relationship_group', event.target.value)} />
                <TextField className="manager-form-wide" label="備註" multiline minRows={2} value={form.notes} onChange={(event) => updateField('notes', event.target.value)} />
              </div>
            </DialogContent>
            <DialogActions><Button disabled={busy} onClick={() => setDialog(null)}>取消</Button><Button type="submit" variant="contained" disabled={busy}>{busy ? '儲存中...' : '儲存'}</Button></DialogActions>
          </form>
        )}
        {dialog?.kind === 'view' && (
          <>
            <DialogContent>
              <dl className="manager-details">
                {[
                  ['姓名', dialog.record.guest_name],
                  ['出席意願', attendanceLabels[dialog.record.attendance]],
                  ['大人人數', dialog.record.adult_count],
                  ['小孩人數', dialog.record.child_count],
                  ['兒童椅數量', dialog.record.high_chair_count],
                  ['飲食需求', dialog.record.dietary_notes],
                  ['喜帖形式', invitationLabels[dialog.record.invitation_type]],
                  ['聯絡方式', dialog.record.contact_info],
                  ['郵寄地址', dialog.record.mailing_address],
                  ['親友關係', dialog.record.relationship_group],
                  ['備註', dialog.record.notes],
                  ['更新時間', dialog.record.updated_at],
                ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '未提供'}</dd></div>)}
              </dl>
            </DialogContent>
            <DialogActions><Button onClick={() => setDialog(null)}>關閉</Button><Button variant="contained" onClick={() => { setForm(initialForm(dialog.record)); setDialog({ kind: 'edit', record: dialog.record }); }}>編輯</Button></DialogActions>
          </>
        )}
        {dialog?.kind === 'delete' && (
          <>
            <DialogContent>
              {dialogError && <Alert severity="error" className="manager-alert">{dialogError}</Alert>}
              確定要刪除「{dialog.record.guest_name}」的回覆嗎？此操作無法復原。
            </DialogContent>
            <DialogActions><Button disabled={busy} onClick={() => setDialog(null)}>取消</Button><Button color="error" variant="contained" disabled={busy} onClick={remove}>{busy ? '刪除中...' : '確認刪除'}</Button></DialogActions>
          </>
        )}
      </Dialog>
    </section>
  );
}
