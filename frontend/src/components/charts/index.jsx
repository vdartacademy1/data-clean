import {
  BarChart, Bar, LineChart, Line, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts'

const COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#84cc16']

const chartProps = {
  margin: { top: 5, right: 20, left: 0, bottom: 5 }
}

export function DistributionChart({ data, title }) {
  if (!data) return null
  const chartData = data.edges.slice(0, -1).map((edge, i) => ({
    range: `${edge.toFixed(1)}-${data.edges[i + 1].toFixed(1)}`,
    count: data.counts[i]
  }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">{title}</h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={chartData} {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="range" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip />
          <Bar dataKey="count" fill="#6366f1" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ValueCountChart({ data, title }) {
  if (!data) return null
  const chartData = data.labels.map((label, i) => ({ name: label, value: data.values[i] }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">{title}</h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={chartData} layout="vertical" {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis type="number" tick={{ fontSize: 10 }} />
          <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={80} />
          <Tooltip />
          <Bar dataKey="value" fill="#8b5cf6" radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CorrelationHeatmap({ data }) {
  if (!data) return null
  const cols = Object.keys(data)
  return (
    <div className="card p-4 overflow-x-auto">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Correlation Matrix</h3>
      <table className="text-xs border-collapse">
        <thead>
          <tr>
            <th className="p-1" />
            {cols.map(c => <th key={c} className="p-1 text-center font-medium max-w-16 truncate">{c.slice(0, 8)}</th>)}
          </tr>
        </thead>
        <tbody>
          {cols.map(row => (
            <tr key={row}>
              <td className="p-1 font-medium pr-2 max-w-16 truncate">{row.slice(0, 8)}</td>
              {cols.map(col => {
                const val = data[row]?.[col] ?? 0
                const abs = Math.abs(val)
                const bg = val > 0
                  ? `rgba(99,102,241,${abs})`
                  : `rgba(239,68,68,${abs})`
                return (
                  <td key={col} className="p-1 text-center w-10 h-8 rounded" style={{ backgroundColor: bg, color: abs > 0.5 ? 'white' : 'inherit' }}>
                    {val.toFixed(2)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function FeatureImportanceChart({ data }) {
  if (!data || !Object.keys(data).length) return null
  const chartData = Object.entries(data).map(([name, value]) => ({ name, value }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Feature Importance</h3>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={chartData} layout="vertical" {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis type="number" tick={{ fontSize: 10 }} />
          <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
          <Tooltip formatter={(v) => [v.toFixed(4), 'Importance']} />
          <Bar dataKey="value" fill="#6366f1" radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ActualVsPredictedChart({ data }) {
  if (!data) return null
  const chartData = data.actual.map((a, i) => ({ actual: a, predicted: data.predicted[i] }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Actual vs Predicted</h3>
      <ResponsiveContainer width="100%" height={250}>
        <ScatterChart {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="actual" name="Actual" tick={{ fontSize: 10 }} />
          <YAxis dataKey="predicted" name="Predicted" tick={{ fontSize: 10 }} />
          <Tooltip cursor={{ strokeDasharray: '3 3' }} />
          <Scatter data={chartData} fill="#6366f1" opacity={0.7} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ClusterScatterChart({ data }) {
  if (!data) return null
  const clusters = [...new Set(data.labels)]
  const grouped = clusters.map(c => ({
    name: `Cluster ${c}`,
    data: data.x.map((x, i) => data.labels[i] === c ? { x, y: data.y[i] } : null).filter(Boolean)
  }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Cluster Visualization (PCA)</h3>
      <ResponsiveContainer width="100%" height={300}>
        <ScatterChart {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="x" name="PC1" tick={{ fontSize: 10 }} />
          <YAxis dataKey="y" name="PC2" tick={{ fontSize: 10 }} />
          <Tooltip cursor={{ strokeDasharray: '3 3' }} />
          <Legend />
          {grouped.map((g, i) => (
            <Scatter key={g.name} name={g.name} data={g.data} fill={COLORS[i % COLORS.length]} opacity={0.7} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ClusterDistributionChart({ data }) {
  if (!data) return null
  const chartData = Object.entries(data).map(([k, v]) => ({ name: `Cluster ${k}`, value: v }))
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Cluster Distribution</h3>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}>
            {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function AnalysisActivityChart({ data }) {
  if (!data?.length) return null
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold mb-4 text-gray-700 dark:text-gray-300">Analysis Activity</h3>
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={data} {...chartProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip />
          <Area type="monotone" dataKey="count" stroke="#6366f1" fill="#e0e7ff" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
