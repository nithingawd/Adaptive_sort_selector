import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { api } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const ALL_DISTRIBUTIONS = [
  'random_uniform', 'nearly_sorted', 'reverse_sorted', 'many_duplicates',
  'few_unique', 'pipe_organ', 'sorted', 'small_range', 'large_range', 'clustered'
];

const ALL_SIZES = [500, 1000, 5000, 10000, 50000, 100000];

const ALGO_COLORS = {
  insertion_sort: '#f43f5e',
  merge_sort: '#3b82f6',
  quicksort: '#10b981',
  heapsort: '#f59e0b',
  counting_sort: '#a855f7',
  radix_sort: '#22d3ee',
};

export default function BenchmarkRunner() {
  const [selectedDists, setSelectedDists] = useState(['random_uniform', 'sorted', 'reverse_sorted', 'few_unique']);
  const [selectedSizes, setSelectedSizes] = useState([500, 1000, 5000, 10000]);
  const [numRuns, setNumRuns] = useState(5);
  const [seed, setSeed] = useState(42);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const toggleDist = (d) => {
    setSelectedDists(prev =>
      prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]
    );
  };

  const toggleSize = (s) => {
    setSelectedSizes(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    );
  };

  const handleRun = async () => {
    if (selectedDists.length === 0 || selectedSizes.length === 0) {
      setError('Select at least one distribution and one size');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.runExperiment(selectedDists, selectedSizes, numRuns, seed);
      setResults(data);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  // Build grouped bar chart: time per algorithm, grouped by distribution+size
  const buildTimeChart = () => {
    if (!results) return null;
    const labels = results.results.map(r => `${r.distribution.slice(0, 8)} ${r.n >= 1000 ? r.n/1000 + 'K' : r.n}`);
    const algos = Object.keys(results.results[0]?.algorithm_results || {});

    return {
      labels,
      datasets: algos.map(algo => ({
        label: algo.replace(/_/g, ' '),
        data: results.results.map(r => r.algorithm_results[algo]?.median.time_ms || 0),
        backgroundColor: ALGO_COLORS[algo] + '99',
        borderColor: ALGO_COLORS[algo],
        borderWidth: 1,
        borderRadius: 3,
      }))
    };
  };

  // Build heatmap data: algorithm x distribution (avg time)
  const buildHeatmapData = () => {
    if (!results) return null;
    const algos = Object.keys(results.results[0]?.algorithm_results || {});
    const dists = [...new Set(results.results.map(r => r.distribution))];
    const grid = {};

    dists.forEach(d => {
      grid[d] = {};
      algos.forEach(a => { grid[d][a] = []; });
    });

    results.results.forEach(r => {
      algos.forEach(a => {
        if (r.algorithm_results[a]) {
          grid[r.distribution][a].push(r.algorithm_results[a].median.time_ms);
        }
      });
    });

    // Compute averages
    const data = {};
    let maxTime = 0;
    dists.forEach(d => {
      data[d] = {};
      algos.forEach(a => {
        const vals = grid[d][a];
        const avg = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
        data[d][a] = avg;
        if (avg > maxTime) maxTime = avg;
      });
    });

    return { algos, dists, data, maxTime };
  };

  const getHeatColor = (value, max) => {
    if (max === 0) return 'rgba(99, 102, 241, 0.1)';
    const ratio = Math.min(value / max, 1);
    // Green (fast) -> Yellow -> Red (slow)
    if (ratio < 0.1) return `rgba(16, 185, 129, ${0.3 + ratio * 3})`;
    if (ratio < 0.5) return `rgba(245, 158, 11, ${0.2 + ratio * 0.6})`;
    return `rgba(244, 63, 94, ${0.3 + ratio * 0.5})`;
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#94a3b8', font: { size: 11 }, usePointStyle: true, pointStyle: 'rect' }
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          label: ctx => `${ctx.dataset.label}: ${ctx.raw.toFixed(4)} ms`
        }
      }
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 9 }, maxRotation: 45 }, grid: { color: 'rgba(255,255,255,0.03)' } },
      y: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' }, title: { display: true, text: 'Time (ms)', color: '#64748b' } }
    }
  };

  const heatmap = buildHeatmapData();

  return (
    <div>
      <div className="page-header">
        <h2>Benchmark Runner</h2>
        <p>Run experiments across multiple distributions and sizes. Compare algorithm performance with charts and heatmaps.</p>
      </div>

      {/* Controls */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <div className="card-title">Experiment Configuration</div>
          <button className="btn btn-primary" onClick={handleRun} disabled={loading}>
            {loading ? '⏳ Running Experiment...' : '🚀 Run Experiment'}
          </button>
        </div>

        <div className="form-group">
          <label className="form-label">Distributions</label>
          <div className="checkbox-grid">
            {ALL_DISTRIBUTIONS.map(d => (
              <label key={d} className="checkbox-item">
                <input type="checkbox" checked={selectedDists.includes(d)} onChange={() => toggleDist(d)} />
                {d.replace(/_/g, ' ')}
              </label>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Array Sizes</label>
          <div className="checkbox-grid">
            {ALL_SIZES.map(s => (
              <label key={s} className="checkbox-item">
                <input type="checkbox" checked={selectedSizes.includes(s)} onChange={() => toggleSize(s)} />
                {s.toLocaleString()}
              </label>
            ))}
          </div>
        </div>

        <div className="form-row" style={{ maxWidth: 400 }}>
          <div className="form-group">
            <label className="form-label">Runs per algo</label>
            <input className="form-input" type="number" value={numRuns} min={1} max={20} onChange={e => setNumRuns(Number(e.target.value))} />
          </div>
          <div className="form-group">
            <label className="form-label">Seed</label>
            <input className="form-input" type="number" value={seed} onChange={e => setSeed(Number(e.target.value))} />
          </div>
        </div>

        {loading && (
          <div>
            <div className="progress-bar-container">
              <div className="progress-bar-fill" style={{ width: '100%', animation: 'pulse 1.5s infinite' }}></div>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Running {selectedDists.length * selectedSizes.length} experiments ({numRuns} runs each)... This may take a while for large sizes.
            </p>
          </div>
        )}
        {error && <div className="badge badge-error" style={{ marginTop: 8 }}>Error: {error}</div>}
      </div>

      {/* Results */}
      {results && (
        <>
          {/* Summary Metrics */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Experiments</div>
              <div className="metric-value">{results.metadata.total_experiments}</div>
            </div>
            <div className="metric-card emerald">
              <div className="metric-label">Rule Accuracy</div>
              <div className="metric-value">{(results.metadata.rule_accuracy * 100).toFixed(1)}%</div>
            </div>
            <div className="metric-card cyan">
              <div className="metric-label">ML Accuracy</div>
              <div className="metric-value">{(results.metadata.ml_accuracy * 100).toFixed(1)}%</div>
            </div>
            <div className="metric-card amber">
              <div className="metric-label">Oracle Winner</div>
              <div className="metric-value" style={{ fontSize: '1.2rem' }}>
                {Object.entries(results.metadata.oracle_distribution)
                  .sort(([,a],[,b]) => b - a)[0]?.[0]?.replace(/_/g, ' ') || '-'}
              </div>
            </div>
          </div>

          {/* Time Chart */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header">
              <div className="card-title">Algorithm Performance (Time)</div>
            </div>
            <div className="chart-container" style={{ height: 400 }}>
              <Bar data={buildTimeChart()} options={chartOptions} />
            </div>
          </div>

          {/* Heatmap + Table */}
          <div className="grid-2">
            {/* Heatmap */}
            {heatmap && (
              <div className="card">
                <div className="card-header">
                  <div className="card-title">Speed Heatmap (avg ms)</div>
                  <div className="card-subtitle">Green=fast, Red=slow</div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <div className="heatmap-grid" style={{
                    gridTemplateColumns: `120px repeat(${heatmap.algos.length}, 1fr)`,
                  }}>
                    <div className="heatmap-header"></div>
                    {heatmap.algos.map(a => (
                      <div key={a} className="heatmap-header">{a.replace('_sort', '').slice(0, 6)}</div>
                    ))}
                    {heatmap.dists.map(d => (
                      <>
                        <div key={d} className="heatmap-header" style={{ textAlign: 'left' }}>
                          {d.replace(/_/g, ' ').slice(0, 12)}
                        </div>
                        {heatmap.algos.map(a => (
                          <div key={`${d}-${a}`} className="heatmap-cell" style={{
                            background: getHeatColor(heatmap.data[d][a], heatmap.maxTime),
                            color: '#f1f5f9',
                          }}>
                            {heatmap.data[d][a].toFixed(2)}
                          </div>
                        ))}
                      </>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Oracle Distribution */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Oracle Win Distribution</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}>
                {Object.entries(results.metadata.oracle_distribution)
                  .sort(([,a],[,b]) => b - a)
                  .map(([algo, count]) => {
                    const pct = (count / results.metadata.total_experiments * 100);
                    return (
                      <div key={algo}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {algo.replace(/_/g, ' ')}
                          </span>
                          <span style={{ fontSize: '0.82rem', fontFamily: 'JetBrains Mono', color: ALGO_COLORS[algo] || 'var(--text-primary)' }}>
                            {count} ({pct.toFixed(0)}%)
                          </span>
                        </div>
                        <div style={{ height: 6, background: 'rgba(255,255,255,0.05)', borderRadius: 3 }}>
                          <div style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: ALGO_COLORS[algo] || 'var(--accent-indigo)',
                            borderRadius: 3,
                            transition: 'width 0.5s ease',
                          }}></div>
                        </div>
                      </div>
                    );
                  })
                }
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className="card" style={{ marginTop: 24 }}>
            <div className="card-header">
              <div className="card-title">Detailed Results</div>
              <button className="btn btn-secondary btn-sm" onClick={() => {
                const csv = [
                  'Distribution,Size,Oracle,Oracle Time (ms),Rule Prediction,Rule Correct,ML Prediction,ML Correct',
                  ...results.results.map(r =>
                    `${r.distribution},${r.n},${r.oracle_algorithm},${r.oracle_time_ms.toFixed(4)},${r.rule_prediction},${r.rule_correct},${r.ml_prediction},${r.ml_correct}`
                  )
                ].join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'benchmark_results.csv';
                a.click();
              }}>
                📥 Export CSV
              </button>
            </div>
            <div style={{ overflowX: 'auto', maxHeight: 400 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Distribution</th>
                    <th>Size</th>
                    <th>Oracle</th>
                    <th>Time (ms)</th>
                    <th>Rule</th>
                    <th>ML</th>
                  </tr>
                </thead>
                <tbody>
                  {results.results.map((r, i) => (
                    <tr key={i}>
                      <td>{r.distribution.replace(/_/g, ' ')}</td>
                      <td>{r.n.toLocaleString()}</td>
                      <td>
                        <span className="badge badge-success">{r.oracle_algorithm.replace(/_/g, ' ')}</span>
                      </td>
                      <td>{r.oracle_time_ms.toFixed(4)}</td>
                      <td>
                        <span className={`badge ${r.rule_correct ? 'badge-success' : 'badge-error'}`}>
                          {r.rule_prediction.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${r.ml_correct ? 'badge-success' : 'badge-error'}`}>
                          {r.ml_prediction.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {!results && !loading && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">⚡</div>
            <h3>Configure and run an experiment</h3>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              Select distributions and sizes above, then click Run Experiment
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
