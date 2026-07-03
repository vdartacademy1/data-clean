import { useState } from 'react'
import { ChevronDown, ChevronRight, Play } from 'lucide-react'
import { Spinner } from '../ui'

function Section({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-800 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
        {title}
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {open && <div className="p-4 space-y-2">{children}</div>}
    </div>
  )
}

function OpBtn({ label, onClick, busy, primary }) {
  return (
    <button onClick={onClick} disabled={busy}
      className={`${primary ? 'btn-primary' : 'btn-secondary'} text-xs py-1.5 px-3 w-full justify-start gap-2`}>
      {busy ? <Spinner size="sm" /> : <Play className="w-3 h-3 flex-shrink-0" />}
      <span className="truncate">{label}</span>
    </button>
  )
}

export default function CleaningPanel({ columns, onApply }) {
  const [busy, setBusy] = useState(null)

  // form state
  const [fillCol, setFillCol]           = useState('')
  const [fillMethod, setFillMethod]     = useState('mean')
  const [fillValue, setFillValue]       = useState('')
  const [textCols, setTextCols]         = useState([])
  const [replaceCol, setReplaceCol]     = useState('')
  const [findVal, setFindVal]           = useState('')
  const [replaceVal, setReplaceVal]     = useState('')
  const [renameOld, setRenameOld]       = useState('')
  const [renameNew, setRenameNew]       = useState('')
  const [dropCols, setDropCols]         = useState([])
  const [dtypeCol, setDtypeCol]         = useState('')
  const [dtypeTarget, setDtypeTarget]   = useState('float')
  const [dateCol, setDateCol]           = useState('')
  const [outlierCol, setOutlierCol]     = useState('')
  const [outlierMethod, setOutlierMethod] = useState('iqr')
  const [outlierAction, setOutlierAction] = useState('remove')
  const [normCols, setNormCols]         = useState([])
  const [encodeCol, setEncodeCol]       = useState('')
  const [binCol, setBinCol]             = useState('')
  const [binCount, setBinCount]         = useState(5)
  const [corrThresh, setCorrThresh]     = useState(0.9)
  const [sortCols, setSortCols]         = useState('')
  const [sortAsc, setSortAsc]           = useState(true)
  const [filterCol, setFilterCol]       = useState('')
  const [filterOp, setFilterOp]         = useState('equals')
  const [filterVal, setFilterVal]       = useState('')
  const [validationCol, setValidationCol] = useState('')

  const run = async (op, params) => {
    setBusy(op)
    try { await onApply(op, params) }
    finally { setBusy(null) }
  }

  const numCols  = columns.filter(c => ['int64','float64','Int64'].includes(c.dtype)).map(c => c.name)
  const txtCols  = columns.filter(c => c.dtype === 'object').map(c => c.name)
  const allCols  = columns.map(c => c.name)

  const ColSelect = ({ value, onChange, label = 'Select column', cols = allCols }) => (
    <select className="input text-xs" value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{label}</option>
      {cols.map(c => <option key={c} value={c}>{c}</option>)}
    </select>
  )

  const MultiCheck = ({ options, selected, onChange }) => (
    <div className="max-h-28 overflow-y-auto space-y-1 border border-gray-200 dark:border-gray-700 rounded-lg p-2">
      {options.map(c => (
        <label key={c} className="flex items-center gap-2 text-xs cursor-pointer hover:text-primary-600">
          <input type="checkbox" checked={selected.includes(c)}
            onChange={e => onChange(prev => e.target.checked ? [...prev, c] : prev.filter(x => x !== c))} />
          {c}
        </label>
      ))}
    </div>
  )

  return (
    <div className="space-y-2 text-sm">

      <Section title="🔴 Missing Values" defaultOpen>
        <OpBtn label="Remove rows with any missing value" busy={busy === 'remove_missing_rows'}
          onClick={() => run('remove_missing_rows', {})} />
        <ColSelect value={fillCol} onChange={setFillCol} label="All columns (or pick one)" />
        <select className="input text-xs" value={fillMethod} onChange={e => setFillMethod(e.target.value)}>
          <option value="mean">Fill with Mean</option>
          <option value="median">Fill with Median</option>
          <option value="mode">Fill with Mode</option>
          <option value="ffill">Forward Fill</option>
          <option value="bfill">Backward Fill</option>
          <option value="custom">Custom Value</option>
        </select>
        {fillMethod === 'custom' && (
          <input className="input text-xs" placeholder="Custom value" value={fillValue} onChange={e => setFillValue(e.target.value)} />
        )}
        <OpBtn primary label={`Fill missing (${fillMethod})`} busy={busy === 'fill_missing'}
          onClick={() => run('fill_missing', { method: fillMethod, column: fillCol || undefined, value: fillValue })} />
      </Section>

      <Section title="🟡 Duplicates & Empty">
        <OpBtn label="Remove duplicate rows"     busy={busy === 'remove_duplicate_rows'}    onClick={() => run('remove_duplicate_rows', {})} />
        <OpBtn label="Remove duplicate columns"  busy={busy === 'remove_duplicate_columns'} onClick={() => run('remove_duplicate_columns', {})} />
        <OpBtn label="Remove empty rows"         busy={busy === 'remove_empty_rows'}        onClick={() => run('remove_empty_rows', {})} />
        <OpBtn label="Remove empty columns"      busy={busy === 'remove_empty_columns'}     onClick={() => run('remove_empty_columns', {})} />
        <OpBtn label="Remove constant columns"   busy={busy === 'remove_constant_columns'}  onClick={() => run('remove_constant_columns', {})} />
      </Section>

      <Section title="✂️ Text Cleaning">
        <p className="text-xs text-gray-500">Select columns (empty = all text columns)</p>
        <MultiCheck options={txtCols} selected={textCols} onChange={setTextCols} />
        <OpBtn label="Trim leading/trailing spaces"  busy={busy === 'trim_spaces'}          onClick={() => run('trim_spaces',          { columns: textCols.length ? textCols : undefined })} />
        <OpBtn label="Remove extra spaces"           busy={busy === 'remove_extra_spaces'}  onClick={() => run('remove_extra_spaces',  { columns: textCols.length ? textCols : undefined })} />
        <OpBtn label="Remove special characters"     busy={busy === 'remove_special_chars'} onClick={() => run('remove_special_chars', { columns: textCols.length ? textCols : undefined })} />
        <OpBtn label="→ UPPERCASE"                   busy={busy === 'to_uppercase'}         onClick={() => run('to_uppercase',  { columns: textCols.length ? textCols : txtCols })} />
        <OpBtn label="→ lowercase"                   busy={busy === 'to_lowercase'}         onClick={() => run('to_lowercase',  { columns: textCols.length ? textCols : txtCols })} />
        <OpBtn label="→ Title Case"                  busy={busy === 'to_titlecase'}         onClick={() => run('to_titlecase',  { columns: textCols.length ? textCols : txtCols })} />
      </Section>

      <Section title="🔍 Find & Replace">
        <ColSelect value={replaceCol} onChange={setReplaceCol} />
        <input className="input text-xs" placeholder="Find value" value={findVal}    onChange={e => setFindVal(e.target.value)} />
        <input className="input text-xs" placeholder="Replace with" value={replaceVal} onChange={e => setReplaceVal(e.target.value)} />
        <OpBtn primary label="Replace in selected column" busy={busy === 'replace_values'}
          onClick={() => replaceCol && run('replace_values', { column: replaceCol, find: findVal, replace: replaceVal })} />
        <OpBtn label="Find & Replace across ALL columns" busy={busy === 'find_replace_all'}
          onClick={() => run('find_replace_all', { find: findVal, replace: replaceVal })} />
      </Section>

      <Section title="📋 Column Management">
        <p className="text-xs text-gray-500 font-medium">Rename column</p>
        <ColSelect value={renameOld} onChange={setRenameOld} label="Column to rename" />
        <input className="input text-xs" placeholder="New name" value={renameNew} onChange={e => setRenameNew(e.target.value)} />
        <OpBtn primary label="Rename" busy={busy === 'rename_column'}
          onClick={() => renameOld && renameNew && run('rename_column', { old_name: renameOld, new_name: renameNew })} />

        <p className="text-xs text-gray-500 font-medium mt-2">Drop columns</p>
        <MultiCheck options={allCols} selected={dropCols} onChange={setDropCols} />
        <OpBtn primary label={`Drop ${dropCols.length || 0} selected column(s)`} busy={busy === 'drop_columns'}
          onClick={() => dropCols.length && run('drop_columns', { columns: dropCols })} />

        <p className="text-xs text-gray-500 font-medium mt-2">Change data type</p>
        <ColSelect value={dtypeCol} onChange={setDtypeCol} />
        <select className="input text-xs" value={dtypeTarget} onChange={e => setDtypeTarget(e.target.value)}>
          <option value="float">Float (decimal)</option>
          <option value="int">Integer</option>
          <option value="str">String (text)</option>
          <option value="datetime">DateTime</option>
          <option value="bool">Boolean</option>
        </select>
        <OpBtn primary label="Change data type" busy={busy === 'change_dtype'}
          onClick={() => dtypeCol && run('change_dtype', { column: dtypeCol, dtype: dtypeTarget })} />
      </Section>

      <Section title="📅 Date Columns">
        <ColSelect value={dateCol} onChange={setDateCol} label="Select date column" />
        <OpBtn label="Parse as dates (auto-detect format)"       busy={busy === 'parse_dates'}           onClick={() => dateCol && run('parse_dates',           { columns: [dateCol] })} />
        <OpBtn label="Remove rows with invalid dates"            busy={busy === 'remove_invalid_dates'}  onClick={() => dateCol && run('remove_invalid_dates',  { column: dateCol })} />
        <OpBtn primary label="Extract Year/Month/Day/Weekday/Quarter/Week" busy={busy === 'extract_date_features'}
          onClick={() => dateCol && run('extract_date_features', { column: dateCol, features: ['year','month','day','weekday','quarter','week'] })} />
      </Section>

      <Section title="✅ Validation">
        <ColSelect value={validationCol} onChange={setValidationCol} label="Select column to validate" />
        <OpBtn label="Remove rows with invalid emails"        busy={busy === 'remove_invalid_emails'} onClick={() => validationCol && run('remove_invalid_emails', { column: validationCol })} />
        <OpBtn label="Remove rows with invalid phone numbers" busy={busy === 'remove_invalid_phones'} onClick={() => validationCol && run('remove_invalid_phones', { column: validationCol })} />
      </Section>

      <Section title="📊 Outlier Detection">
        <ColSelect value={outlierCol} onChange={setOutlierCol} label="Select numeric column" cols={numCols} />
        <select className="input text-xs" value={outlierMethod} onChange={e => setOutlierMethod(e.target.value)}>
          <option value="iqr">IQR Method</option>
          <option value="zscore">Z-Score Method</option>
        </select>
        <select className="input text-xs" value={outlierAction} onChange={e => setOutlierAction(e.target.value)}>
          <option value="remove">Remove outlier rows</option>
          <option value="median">Replace with Median</option>
          <option value="mean">Replace with Mean</option>
          <option value="ignore">Ignore</option>
        </select>
        <OpBtn primary label="Handle outliers" busy={busy === 'handle_outliers'}
          onClick={() => outlierCol && run('handle_outliers', { column: outlierCol, method: outlierMethod, action: outlierAction })} />
      </Section>

      <Section title="⚙️ Transformations">
        <p className="text-xs text-gray-500 font-medium">Normalize / Standardize</p>
        <MultiCheck options={numCols} selected={normCols} onChange={setNormCols} />
        <OpBtn label="Min-Max Normalize"     busy={busy === 'normalize'}    onClick={() => run('normalize',    { columns: normCols.length ? normCols : undefined })} />
        <OpBtn label="Standardize (Z-score)" busy={busy === 'standardize'}  onClick={() => run('standardize',  { columns: normCols.length ? normCols : undefined })} />

        <p className="text-xs text-gray-500 font-medium mt-2">Encoding</p>
        <ColSelect value={encodeCol} onChange={setEncodeCol} label="Select categorical column" cols={txtCols} />
        <OpBtn label="Label Encode"   busy={busy === 'label_encode'}    onClick={() => encodeCol && run('label_encode',    { column: encodeCol })} />
        <OpBtn label="One-Hot Encode" busy={busy === 'one_hot_encode'}  onClick={() => encodeCol && run('one_hot_encode',  { column: encodeCol })} />

        <p className="text-xs text-gray-500 font-medium mt-2">Log Transform</p>
        <ColSelect value={outlierCol} onChange={setOutlierCol} label="Select numeric column" cols={numCols} />
        <OpBtn label="Apply Log1p Transform" busy={busy === 'log_transform'}
          onClick={() => outlierCol && run('log_transform', { column: outlierCol })} />

        <p className="text-xs text-gray-500 font-medium mt-2">Binning</p>
        <ColSelect value={binCol} onChange={setBinCol} label="Select numeric column" cols={numCols} />
        <input className="input text-xs" type="number" min={2} max={20} value={binCount}
          onChange={e => setBinCount(+e.target.value)} placeholder="Number of bins" />
        <OpBtn label={`Bin into ${binCount} groups`} busy={busy === 'bin_column'}
          onClick={() => binCol && run('bin_column', { column: binCol, bins: binCount })} />
      </Section>

      <Section title="🔗 Correlation">
        <p className="text-xs text-gray-500">Remove columns with correlation above threshold</p>
        <input className="input text-xs" type="number" min={0.5} max={1} step={0.05}
          value={corrThresh} onChange={e => setCorrThresh(+e.target.value)} />
        <OpBtn label={`Remove columns with r > ${corrThresh}`} busy={busy === 'remove_high_corr_columns'}
          onClick={() => run('remove_high_corr_columns', { threshold: corrThresh })} />
      </Section>

      <Section title="🔃 Sort & Filter">
        <p className="text-xs text-gray-500 font-medium">Sort rows</p>
        <input className="input text-xs" placeholder="Column names (comma-separated)" value={sortCols}
          onChange={e => setSortCols(e.target.value)} />
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" checked={sortAsc} onChange={e => setSortAsc(e.target.checked)} />
          Ascending order
        </label>
        <OpBtn primary label="Sort rows" busy={busy === 'sort_rows'}
          onClick={() => {
            const cols = sortCols.split(',').map(s => s.trim()).filter(Boolean)
            cols.length && run('sort_rows', { columns: cols, ascending: cols.map(() => sortAsc) })
          }} />

        <p className="text-xs text-gray-500 font-medium mt-2">Filter rows</p>
        <ColSelect value={filterCol} onChange={setFilterCol} />
        <select className="input text-xs" value={filterOp} onChange={e => setFilterOp(e.target.value)}>
          <option value="equals">Equals</option>
          <option value="not_equals">Not Equals</option>
          <option value="contains">Contains</option>
          <option value="starts_with">Starts With</option>
          <option value="ends_with">Ends With</option>
          <option value="gt">Greater Than</option>
          <option value="lt">Less Than</option>
          <option value="is_null">Is Null</option>
          <option value="not_null">Is Not Null</option>
        </select>
        {!['is_null','not_null'].includes(filterOp) && (
          <input className="input text-xs" placeholder="Filter value" value={filterVal} onChange={e => setFilterVal(e.target.value)} />
        )}
        <OpBtn primary label="Apply filter" busy={busy === 'filter_rows'}
          onClick={() => filterCol && run('filter_rows', {
            filters: [{ column: filterCol, operator: filterOp, value: filterVal }], logic: 'AND'
          })} />
      </Section>

    </div>
  )
}
