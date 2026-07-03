import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

function StatRow({ label, value, bad }) {
  return (
    <div className="flex justify-between text-xs py-0.5">
      <span className="text-gray-500">{label}</span>
      <span className={`font-medium ${bad ? 'text-red-500' : ''}`}>{value ?? '—'}</span>
    </div>
  )
}

export default function ColumnProfiler({ profiles }) {
  const [selected, setSelected] = useState(profiles?.[0]?.name || '')
  const profile = profiles?.find(p => p.name === selected)

  if (!profiles?.length) return null

  return (
    <div className="card overflow-hidden">
      <div className="p-4 border-b border-gray-200 dark:border-gray-800">
        <h3 className="font-semibold text-sm mb-2">Column Profiler</h3>
        <div className="flex flex-wrap gap-1">
          {profiles.map(p => (
            <button key={p.name} onClick={() => setSelected(p.name)}
              className={`text-xs px-2 py-1 rounded-md border transition-colors ${
                selected === p.name
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'border-gray-300 dark:border-gray-700 hover:border-primary-400'
              }`}>
              {p.name}
              {(p.missing > 0 || p.outlier_iqr > 0 || p.invalid_emails > 0) && (
                <span className="ml-1 text-red-400">●</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {profile && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Profile</p>
            <StatRow label="Data Type"          value={profile.dtype} />
            <StatRow label="Total Values"        value={profile.missing !== undefined ? (profiles[0] ? undefined : 0) : undefined} />
            <StatRow label="Missing Values"      value={`${profile.missing} (${profile.missing_pct}%)`} bad={profile.missing > 0} />
            <StatRow label="Unique Values"       value={profile.unique} />
            <StatRow label="Blank Strings"       value={profile.blank_strings} bad={profile.blank_strings > 0} />
            <StatRow label="Whitespace-only"     value={profile.whitespace_only} bad={profile.whitespace_only > 0} />
            <StatRow label="Leading/Trailing Spaces" value={profile.leading_trailing} bad={profile.leading_trailing > 0} />
            <StatRow label="Special Characters"  value={profile.special_chars} bad={profile.special_chars > 0} />
            <StatRow label="Constant Column"     value={profile.constant ? 'Yes' : 'No'} bad={profile.constant} />
            <StatRow label="Mixed Types"         value={profile.mixed_types ? 'Yes' : 'No'} bad={profile.mixed_types} />
            <StatRow label="Numeric as Text"     value={profile.num_as_text} bad={profile.num_as_text > 0} />
            <StatRow label="Outliers (IQR)"      value={profile.outlier_iqr} bad={profile.outlier_iqr > 0} />
            <StatRow label="Outliers (Z-Score)"  value={profile.outlier_zscore} bad={profile.outlier_zscore > 0} />
            <StatRow label="Invalid Emails"      value={profile.invalid_emails} bad={profile.invalid_emails > 0} />
            <StatRow label="Invalid Phones"      value={profile.invalid_phones} bad={profile.invalid_phones > 0} />
            <StatRow label="Invalid Dates"       value={profile.invalid_dates} bad={profile.invalid_dates > 0} />
            <StatRow label="Negative Values"     value={profile.negative_vals} />
            <StatRow label="Inconsistent Caps"   value={profile.inconsistent_caps} bad={profile.inconsistent_caps > 0} />
            <StatRow label="Detected as Date"    value={profile.is_date_col ? 'Yes' : 'No'} />
            {profile.stats && Object.keys(profile.stats).length > 0 && (
              <>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-3 mb-1">Statistics</p>
                {Object.entries(profile.stats).map(([k, v]) => (
                  <StatRow key={k} label={k.charAt(0).toUpperCase() + k.slice(1)} value={v !== null ? Number(v).toLocaleString(undefined, { maximumFractionDigits: 4 }) : '—'} />
                ))}
              </>
            )}
          </div>

          {profile.value_counts?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Top Values</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={profile.value_counts.slice(0, 10)} layout="vertical"
                  margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis dataKey="value" type="category" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6366f1" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
