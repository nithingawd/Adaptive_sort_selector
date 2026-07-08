import { useState, useEffect } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { api } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler);

const ALGO_COLORS = {
  insertion_sort: '#f43f5e',
  merge_sort: '#3b82f6',
  quicksort: '#10b981',
  heapsort: '#f59e0b',
  counting_sort: '#64748b',
  radix_sort: '#22d3ee',
};

export default function SelectorAnalysis() {
  const [oracleData, setOracleData] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [oracle, model] = await Promise.all([
        api.getResultsSummary().catch(() => null),
        api.getModelInfo().catch(() => null),
      ]);
      setOracleData(oracle);
      setModelInfo(model);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div>
        <div className="page-header">
          <h2>Selector Analysis</h2>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span className="loading-text">Loading oracle data...</span>
        </div>
      </div>
    );
  }

  if (!oracleData || !oracleData.results) {
    return (
      <div>
        <div className="page-header">
          <h2>Selector Analysis</h2>
          <p>Analyze selector accuracy against the oracle baseline.</p>
        </div>
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon"></div>
            <h3>No oracle data available</h3>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              Run the Benchmark Runner first, or ensure oracle_results.json exists.
            </p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={loadData}>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const results = oracleData.results;
  const metadata = oracleData.metadata;

  // === Analysis computations ===

  // Oracle win distribution
  const oracleWins = metadata.oracle_distribution || {};

  // Rule accuracy by distribution
  const distAccuracy = {};
  results.forEach(r => {
    if (!distAccuracy[r.distribution]) {
      distAccuracy[r.distribution] = { total: 0, ruleCorrect: 0 };
    }
    distAccuracy[r.distribution].total++;
    if (r.rule_correct) distAccuracy[r.distribution].ruleCorrect++;
  });

  // Performance gap: ratio of selector's chosen time to oracle time
  const perfGaps = results.map(r => {
    const oracleTime = r.oracle_time_ms;
    const ruleAlgo = r.rule_prediction;
    const ruleTime = r.algorithm_times?.[ruleAlgo]?.time_ms || oracleTime;
    return {
      distribution: r.distribution,
      n: r.n,
      oracle: r.oracle_algorithm,
      rule_prediction: ruleAlgo,
      rule_correct: r.rule_correct,
      oracle_time: oracleTime,
      rule_time: ruleTime,
      overhead_ratio: oracleTime > 0 ? ruleTime / oracleTime : 1,
      feature_extraction_us: r.feature_extraction_time_us,
    };
  });

  // Overhead ratio by size (feature extraction overhead vs sort time)
  const sizeGroups = {};
  results.forEach(r => {
    if (!sizeGroups[r.n]) sizeGroups[r.n] = [];
    sizeGroups[r.n].push({
      featureTime: r.feature_extraction_time_us / 1000, // convert to ms
      oracleTime: r.oracle_time_ms,
    });
  });

  const sizes = Object.keys(sizeGroups).map(Number).sort((a, b) => a - b);
  const avgOverheadPct = sizes.map(s => {
    const group = sizeGroups[s];
    const avgFeat = group.reduce((sum, g) => sum + g.featureTime, 0) / group.length;
    const avgOracle = group.reduce((sum, g) => sum + g.oracleTime, 0) / group.length;
    return avgOracle > 0 ? (avgFeat / avgOracle) * 100 : 0;
  });

  // === Charts ===

  // Accuracy bar chart
  const accuracyChart = {
    labels: ['Rule-Based', 'ML Selector', 'Oracle (100%)'],
    datasets: [{
      label: 'Accuracy %',
      data: [
        metadata.rule_based_accuracy * 100,
        modelInfo?.metadata?.test_accuracy ? modelInfo.metadata.test_accuracy * 100 : 0,
        100,
      ],
      backgroundColor: ['rgba(148, 163, 184, 0.6)', 'rgba(16, 185, 129, 0.6)', 'rgba(245, 158, 11, 0.3)'],
      borderColor: ['#94a3b8', '#10b981', '#f59e0b'],
      borderWidth: 2,
      borderRadius: 6,
    }]
  };

  // Oracle wins chart
  const oracleChart = {
    labels: Object.keys(oracleWins).filter(k => oracleWins[k] > 0).map(k => k.replace(/_/g, ' ')),
    datasets: [{
      label: 'Oracle Wins',
      data: Object.keys(oracleWins).filter(k => oracleWins[k] > 0).map(k => oracleWins[k]),
      backgroundColor: Object.keys(oracleWins).filter(k => oracleWins[k] > 0).map(k => (ALGO_COLORS[k] || '#94a3b8') + '99'),
      borderColor: Object.keys(oracleWins).filter(k => oracleWins[k] > 0).map(k => ALGO_COLORS[k] || '#94a3b8'),
      borderWidth: 2,
      borderRadius: 6,
    }]
  };

  // Overhead line chart
  const overheadChart = {
    labels: sizes.map(s => s >= 1000 ? s/1000 + 'K' : s),
    datasets: [{
      label: 'Feature Extraction Overhead (%)',
      data: avgOverheadPct,
      borderColor: '#22d3ee',
      backgroundColor: 'rgba(34, 211, 238, 0.1)',
      borderWidth: 2,
      pointRadius: 4,
      pointBackgroundColor: '#22d3ee',
      fill: true,
      tension: 0.3,
    }]
  };

  // Accuracy by distribution
  const distNames = Object.keys(distAccuracy);
  const distChart = {
    labels: distNames.map(d => d.replace(/_/g, ' ').slice(0, 12)),
    datasets: [{
      label: 'Rule Accuracy %',
      data: distNames.map(d => (distAccuracy[d].ruleCorrect / distAccuracy[d].total) * 100),
      backgroundColor: 'rgba(148, 163, 184, 0.5)',
      borderColor: '#94a3b8',
      borderWidth: 2,
      borderRadius: 4,
    }]
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: 'rgba(17,24,39,0.95)', titleColor: '#f1f5f9', bodyColor: '#94a3b8', padding: 12, cornerRadius: 8 }
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.03)' } },
      y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
    }
  };

  const lineOptions = {
    ...barOptions,
    scales: {
      ...barOptions.scales,
      y: { ...barOptions.scales.y, title: { display: true, text: 'Overhead %', color: '#64748b' } },
      x: { ...barOptions.scales.x, title: { display: true, text: 'Array Size', color: '#64748b' } },
    }
  };

  // Average performance gap
  const avgGap = perfGaps.reduce((sum, g) => sum + g.overhead_ratio, 0) / perfGaps.length;

  return (
    <div>
      <div className="page-header">
        <h2>Selector Analysis</h2>
        <p>Compare rule-based and ML selectors against the oracle. Analyze accuracy, overhead, and performance gaps.</p>
      </div>

      {/* Summary Metrics */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Rule Accuracy</div>
          <div className="metric-value">{(metadata.rule_based_accuracy * 100).toFixed(1)}%</div>
          <div className="metric-detail">{Math.round(metadata.rule_based_accuracy * metadata.num_experiments)}/{metadata.num_experiments} correct</div>
        </div>
        <div className="metric-card emerald">
          <div className="metric-label">ML Accuracy</div>
          <div className="metric-value">
            {modelInfo?.metadata?.test_accuracy ? (modelInfo.metadata.test_accuracy * 100).toFixed(1) + '%' : 'N/A'}
          </div>
          <div className="metric-detail">
            {modelInfo?.metadata ? `${modelInfo.metadata.tree_leaves} leaves, depth ${modelInfo.metadata.tree_depth}` : 'Model not loaded'}
          </div>
        </div>
        <div className="metric-card amber">
          <div className="metric-label">Avg Performance Gap</div>
          <div className="metric-value">{avgGap.toFixed(2)}x</div>
          <div className="metric-detail">{avgGap < 1.5 ? 'Very close to optimal' : 'Some overhead'}</div>
        </div>
        <div className="metric-card cyan">
          <div className="metric-label">Experiments</div>
          <div className="metric-value">{metadata.num_experiments}</div>
          <div className="metric-detail">{metadata.num_runs_per_algo} runs each</div>
        </div>
      </div>

      {/* Charts Row 1: Accuracy + Oracle Distribution */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Selector Accuracy Comparison</div>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <Bar data={accuracyChart} options={{...barOptions, scales: {...barOptions.scales, y: {...barOptions.scales.y, max: 110}}}} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Oracle Win Distribution</div>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <Bar data={oracleChart} options={barOptions} />
          </div>
        </div>
      </div>

      {/* Charts Row 2: Overhead + Accuracy by Distribution */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Feature Extraction Overhead vs Size</div>
            <div className="card-subtitle">Should decrease as n grows</div>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <Line data={overheadChart} options={lineOptions} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Rule Accuracy by Distribution</div>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <Bar data={distChart} options={{...barOptions, scales: {...barOptions.scales, y: {...barOptions.scales.y, max: 110}}}} />
          </div>
        </div>
      </div>

      {/* Performance Gap Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Per-Experiment Detail</div>
            <button className="btn btn-secondary btn-sm" onClick={() => {
              const csv = [
                'Distribution,Size,Oracle,Oracle Time (ms),Rule Prediction,Rule Correct,Rule Time (ms),Gap Ratio,Feature Extraction (us)',
                ...perfGaps.map(g =>
                  `${g.distribution},${g.n},${g.oracle},${g.oracle_time.toFixed(4)},${g.rule_prediction},${g.rule_correct},${g.rule_time.toFixed(4)},${g.overhead_ratio.toFixed(3)},${g.feature_extraction_us.toFixed(1)}`
                )
              ].join('\n');
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'selector_analysis.csv';
              a.click();
            }}>
              Export CSV
            </button>
        </div>
        <div style={{ overflowX: 'auto', maxHeight: 400 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Distribution</th>
                <th>Size</th>
                <th>Oracle</th>
                <th>Oracle Time</th>
                <th>Rule Pred.</th>
                <th>Correct?</th>
                <th>Gap Ratio</th>
                <th>Feat. Overhead</th>
              </tr>
            </thead>
            <tbody>
              {perfGaps.map((g, i) => (
                <tr key={i}>
                  <td>{g.distribution.replace(/_/g, ' ')}</td>
                  <td>{g.n.toLocaleString()}</td>
                  <td style={{ color: ALGO_COLORS[g.oracle] }}>{g.oracle.replace(/_/g, ' ')}</td>
                  <td>{g.oracle_time.toFixed(4)} ms</td>
                  <td>{g.rule_prediction.replace(/_/g, ' ')}</td>
                  <td>
                    <span className={`badge ${g.rule_correct ? 'badge-success' : 'badge-error'}`}>
                      {g.rule_correct ? '✓' : '✗'}
                    </span>
                  </td>
                  <td style={{ color: g.overhead_ratio > 2 ? 'var(--accent-rose)' : g.overhead_ratio > 1.2 ? 'var(--accent-amber)' : 'var(--accent-emerald)' }}>
                    {g.overhead_ratio.toFixed(2)}x
                  </td>
                  <td>{g.feature_extraction_us.toFixed(0)} µs</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Info */}
      {modelInfo?.metadata && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-header">
            <div className="card-title">ML Model Details</div>
          </div>
          <div className="form-row">
            <div>
              <div className="metric-label">Tree Depth</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, fontFamily: 'JetBrains Mono' }}>{modelInfo.metadata.tree_depth}</div>
            </div>
            <div>
              <div className="metric-label">Leaves</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, fontFamily: 'JetBrains Mono' }}>{modelInfo.metadata.tree_leaves}</div>
            </div>
            <div>
              <div className="metric-label">Nodes</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, fontFamily: 'JetBrains Mono' }}>{modelInfo.metadata.num_nodes}</div>
            </div>
            <div>
              <div className="metric-label">Train Accuracy</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, fontFamily: 'JetBrains Mono', color: 'var(--accent-emerald)' }}>
                {(modelInfo.metadata.train_accuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="metric-label">Test Accuracy</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, fontFamily: 'JetBrains Mono', color: 'var(--accent-emerald)' }}>
                {(modelInfo.metadata.test_accuracy * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="metric-label">Features</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {modelInfo.metadata.feature_names?.join(', ')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
