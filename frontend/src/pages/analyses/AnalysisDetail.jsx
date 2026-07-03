import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { analysesApi, reportsApi } from '../../api'
import toast from 'react-hot-toast'
import { ArrowLeft, Download, RefreshCw, Lightbulb, BarChart3 } from 'lucide-react'
import { Spinner, StatusBadge } from '../../components/ui'
import {
  DistributionChart, ValueCountChart, CorrelationHeatmap,
  FeatureImportanceChart, ActualVsPredictedChart,
  ClusterScatterChart, ClusterDistributionChart
} from '../../components/charts'
import { format } from 'date-fns'

function MetricCard({ label, value }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 text-center">
      <p className="text-2xl font-bold text-primary-600">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  )
}

function EDAResults({ results }) {
  if (!results) return null
  const { shape, numeric_columns, categorical_columns, missing_values, distributions, value_counts, correlation } = results
  const totalMissing = Object.values(missing_values || {}).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard label="Total Rows" value={shape?.[0]?.toLocaleString()} />
        <MetricCard label="Total Columns" value={shape?.[1]} />
        <MetricCard label="Numeric Features" value={numeric_columns?.length} />
        <MetricCard label="Missing Values" value={totalMissing} />
      </div>

      {distributions && Object.keys(distributions).length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">Distributions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(distributions).map(([col, data]) => (
              <DistributionChart key={col} data={data} title={col} />
            ))}
          </div>
        </div>
      )}

      {value_counts && Object.keys(value_counts).length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">Categorical Distributions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(value_counts).map(([col, data]) => (
              <ValueCountChart key={col} data={data} title={col} />
            ))}
          </div>
        </div>
      )}

      {correlation && <CorrelationHeatmap data={correlation} />}
    </div>
  )
}

function ClassificationResults({ results }) {
  if (!results) return null
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard label="Accuracy" value={`${(results.accuracy * 100).toFixed(1)}%`} />
        <MetricCard label="CV Mean" value={`${(results.cv_mean * 100).toFixed(1)}%`} />
        <MetricCard label="CV Std" value={`±${(results.cv_std * 100).toFixed(1)}%`} />
        <MetricCard label="Algorithm" value={results.algorithm?.replace('_', ' ')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <MetricCard label="Train Samples" value={results.train_size?.toLocaleString()} />
        <MetricCard label="Test Samples" value={results.test_size?.toLocaleString()} />
      </div>
      <FeatureImportanceChart data={results.feature_importance} />
    </div>
  )
}

function RegressionResults({ results }) {
  if (!results) return null
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard label="R² Score" value={results.r2_score?.toFixed(4)} />
        <MetricCard label="RMSE" value={results.rmse?.toFixed(4)} />
        <MetricCard label="MSE" value={results.mse?.toFixed(4)} />
        <MetricCard label="Algorithm" value={results.algorithm?.replace('_', ' ')} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ActualVsPredictedChart data={results.actual_vs_predicted} />
        <FeatureImportanceChart data={results.feature_importance} />
      </div>
    </div>
  )
}

function ClusteringResults({ results }) {
  if (!results) return null
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard label="Clusters Found" value={results.n_clusters} />
        <MetricCard label="Silhouette Score" value={results.silhouette_score?.toFixed(4) ?? 'N/A'} />
        <MetricCard label="Algorithm" value={results.algorithm?.toUpperCase()} />
        <MetricCard label="PC1 Variance" value={`${((results.explained_variance?.[0] || 0) * 100).toFixed(1)}%`} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ClusterScatterChart data={results.scatter_data} />
        <ClusterDistributionChart data={results.cluster_distribution} />
      </div>
    </div>
  )
}

export default function AnalysisDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const pollRef = useRef(null)

  const fetchAnalysis = async () => {
    try {
      const { data } = await analysesApi.get(id)
      setAnalysis(data)
      if (data.status === 'running') {
        pollRef.current = setTimeout(fetchAnalysis, 3000)
      }
    } catch {
      toast.error('Failed to load analysis')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalysis()
    return () => clearTimeout(pollRef.current)
  }, [id])

  const handleDownload = async (type) => {
    setGenerating(true)
    try {
      const { data: report } = await reportsApi.generate(id, type)
      const { data: blob } = await reportsApi.download(report.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${analysis.name}.${type === 'excel' ? 'xlsx' : type}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Report downloaded!')
    } catch {
      toast.error('Failed to generate report')
    } finally {
      setGenerating(false)
    }
  }

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  if (!analysis) return <p className="text-center py-20 text-gray-500">Analysis not found</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <button className="btn-ghost p-2" onClick={() => navigate('/analyses')}><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{analysis.name}</h1>
            <StatusBadge status={analysis.status} />
          </div>
          <p className="text-sm text-gray-500">{analysis.analysis_type} · {format(new Date(analysis.created_at), 'MMM d, yyyy HH:mm')}</p>
        </div>
        {analysis.status === 'completed' && (
          <div className="flex gap-2">
            {['pdf', 'excel', 'csv'].map(type => (
              <button key={type} className="btn-secondary text-xs" onClick={() => handleDownload(type)} disabled={generating}>
                {generating ? <Spinner size="sm" /> : <><Download className="w-3.5 h-3.5" /> {type.toUpperCase()}</>}
              </button>
            ))}
          </div>
        )}
      </div>

      {analysis.status === 'running' && (
        <div className="card p-8 text-center">
          <Spinner size="lg" className="mx-auto mb-4" />
          <p className="font-medium">Analysis in progress...</p>
          <p className="text-sm text-gray-500 mt-1">This may take a few moments. Page will auto-refresh.</p>
        </div>
      )}

      {analysis.status === 'failed' && (
        <div className="card p-6 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20">
          <p className="font-medium text-red-700 dark:text-red-400">Analysis Failed</p>
          <p className="text-sm text-red-600 dark:text-red-300 mt-1">{analysis.error_message}</p>
        </div>
      )}

      {analysis.status === 'completed' && (
        <>
          {analysis.insights && (
            <div className="card p-6 bg-gradient-to-r from-primary-50 to-indigo-50 dark:from-primary-900/20 dark:to-indigo-900/20 border-primary-200 dark:border-primary-800">
              <div className="flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-primary-800 dark:text-primary-300 mb-1">AI-Generated Insights</h3>
                  <p className="text-sm text-primary-700 dark:text-primary-400 leading-relaxed">{analysis.insights}</p>
                </div>
              </div>
            </div>
          )}

          {analysis.analysis_type === 'eda' && <EDAResults results={analysis.results} />}
          {analysis.analysis_type === 'classification' && <ClassificationResults results={analysis.results} />}
          {analysis.analysis_type === 'regression' && <RegressionResults results={analysis.results} />}
          {analysis.analysis_type === 'clustering' && <ClusteringResults results={analysis.results} />}
        </>
      )}
    </div>
  )
}
