import { useState, useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { api } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const DISTRIBUTIONS = [
  'random_uniform', 'nearly_sorted', 'reverse_sorted', 'many_duplicates',
  'few_unique', 'pipe_organ', 'sorted', 'small_range', 'large_range', 'clustered'
];

const DISTRIBUTION_INFO = {
  random_uniform: {
    name: 'Random Uniform',
    desc: 'Values drawn uniformly at random from [0, n). No inherent order. This is the most common "worst case" for adaptive algorithms.',
    icon: '🎲',
  },
  nearly_sorted: {
    name: 'Nearly Sorted',
    desc: 'A sorted array with ~5% of elements randomly swapped. Tests how well algorithms exploit existing order.',
    icon: '📈',
  },
  reverse_sorted: {
    name: 'Reverse Sorted',
    desc: 'Fully sorted in descending order. Worst case for naive quicksort and insertion sort.',
    icon: '📉',
  },
  many_duplicates: {
    name: 'Many Duplicates',
    desc: 'Values from a small range [0, n/4). High duplication rate tests counting-based algorithms.',
    icon: '🔁',
  },
  few_unique: {
    name: 'Few Unique',
    desc: 'Only ~10 distinct values regardless of array size. Extreme duplication — ideal for counting sort.',
    icon: '🏷️',
  },
  pipe_organ: {
    name: 'Pipe Organ',
    desc: 'Values ascend to n/2 then descend — shaped like ∧. Partially sorted but with a single inversion point.',
    icon: '⛰️',
  },
  sorted: {
    name: 'Sorted',
    desc: 'Already perfectly sorted in ascending order. Best case for insertion sort and adaptive algorithms.',
    icon: '✅',
  },
  small_range: {
    name: 'Small Range',
    desc: 'Values in [0, 100) regardless of n. Very bounded range makes counting sort highly efficient.',
    icon: '📏',
  },
  large_range: {
    name: 'Large Range',
    desc: 'Values spread across [0, 10⁹). Wide range stresses radix sort and defeats counting sort.',
    icon: '🌐',
  },
  clustered: {
    name: 'Clustered',
    desc: 'Values grouped into ~10 clusters with small variance within each. Simulates real-world categorical data.',
    icon: '🫧',
  },
};

export default function DatasetExplorer() {
  // Input mode: 'generate' or 'custom'
  const [inputMode, setInputMode] = useState('generate');

  // Generate mode state
  const [distribution, setDistribution] = useState('random_uniform');
  const [size, setSize] = useState(5000);
  const [seed, setSeed] = useState(42);

  // Custom array state
  const [customText, setCustomText] = useState('');
  const fileInputRef = useRef(null);

  // Shared state
  const [result, setResult] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [benchResult, setBenchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Popup state
  const [showDistInfo, setShowDistInfo] = useState(false);
  const [showSeedInfo, setShowSeedInfo] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const [genData, predData] = await Promise.all([
        api.generate(distribution, size, seed),
        api.predict({ distribution, n: size, seed }),
      ]);
      setResult(genData);
      setPrediction(predData);
      setBenchResult(null);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const handleCustomSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      // Parse the custom text into integers
      const values = customText
        .split(/[\s,;\n\r\t]+/)
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .map(s => {
          const n = parseInt(s, 10);
          if (isNaN(n)) throw new Error(`"${s}" is not a valid integer`);
          return n;
        });

      if (values.length === 0) {
        throw new Error('No valid integers found. Enter comma or space-separated numbers.');
      }
      if (values.length > 1000000) {
        throw new Error('Array too large (max 1,000,000 elements)');
      }

      const uploadResult = await api.uploadArray(values);
      const predData = await api.predict({ dataset_id: uploadResult.dataset_id });
      setResult(uploadResult);
      setPrediction(predData);
      setBenchResult(null);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const handleFileImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCustomText(ev.target.result);
    };
    reader.readAsText(file);
    // Reset file input so the same file can be re-imported
    e.target.value = '';
  };

  const handleBenchmark = async () => {
    if (!result) return;
    setLoading(true);
    try {
      const data = await api.benchmark({
        dataset_id: result.dataset_id,
        num_runs: 5,
      });
      setBenchResult(data);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  // Build histogram data from preview
  const buildHistogram = (values) => {
    if (!values || values.length === 0) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min === max) {
      return { labels: [min], datasets: [{ label: 'Frequency', data: [values.length], backgroundColor: 'rgba(99, 102, 241, 0.6)', borderColor: 'rgba(99, 102, 241, 1)', borderWidth: 1, borderRadius: 2 }] };
    }
    const bins = 30;
    const binWidth = (max - min + 1) / bins;
    const counts = new Array(bins).fill(0);
    values.forEach(v => {
      const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1);
      counts[idx]++;
    });
    return {
      labels: counts.map((_, i) => Math.round(min + i * binWidth)),
      datasets: [{
        label: 'Frequency',
        data: counts,
        backgroundColor: 'rgba(99, 102, 241, 0.6)',
        borderColor: 'rgba(99, 102, 241, 1)',
        borderWidth: 1,
        borderRadius: 2,
      }]
    };
  };

  // Build benchmark bar chart
  const buildBenchChart = (bench) => {
    if (!bench) return null;
    const algos = Object.keys(bench.algorithm_results);
    const times = algos.map(a => bench.algorithm_results[a].median.time_ms);
    const colors = algos.map(a =>
      a === bench.oracle_algorithm ? 'rgba(16, 185, 129, 0.7)' : 'rgba(99, 102, 241, 0.5)'
    );
    return {
      labels: algos.map(a => a.replace('_', ' ')),
      datasets: [{
        label: 'Time (ms)',
        data: times,
        backgroundColor: colors,
        borderColor: colors.map(c => c.replace('0.7', '1').replace('0.5', '0.8')),
        borderWidth: 1,
        borderRadius: 4,
      }]
    };
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
      }
    },
    scales: {
      x: {
        ticks: { color: '#64748b', font: { size: 10 } },
        grid: { color: 'rgba(255,255,255,0.03)' },
      },
      y: {
        ticks: { color: '#64748b', font: { size: 10 } },
        grid: { color: 'rgba(255,255,255,0.05)' },
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Dataset Explorer</h2>
        <p>Generate datasets with different distributions, import your own arrays, inspect features, and preview selector predictions.</p>
      </div>

      {/* Input Mode Tabs */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="mode-tabs">
          <button
            className={`mode-tab ${inputMode === 'generate' ? 'active' : ''}`}
            onClick={() => setInputMode('generate')}
          >
            🎲 Generate Dataset
          </button>
          <button
            className={`mode-tab ${inputMode === 'custom' ? 'active' : ''}`}
            onClick={() => setInputMode('custom')}
          >
            ✏️ Custom Array
          </button>
        </div>

        {/* ===== Generate Mode ===== */}
        {inputMode === 'generate' && (
          <div style={{ marginTop: 20 }}>
            <div className="form-row">
              <div className="form-group">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <label className="form-label" style={{ margin: 0 }}>Distribution</label>
                  <button
                    className="info-btn"
                    onClick={() => setShowDistInfo(!showDistInfo)}
                    title="What do these distributions mean?"
                  >
                    ℹ
                  </button>
                </div>
                <select className="form-select" value={distribution} onChange={e => setDistribution(e.target.value)}>
                  {DISTRIBUTIONS.map(d => (
                    <option key={d} value={d}>{DISTRIBUTION_INFO[d]?.icon} {d.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Array Size</label>
                <select className="form-select" value={size} onChange={e => setSize(Number(e.target.value))}>
                  {[100, 500, 1000, 5000, 10000, 50000, 100000].map(s =>
                    <option key={s} value={s}>{s.toLocaleString()}</option>
                  )}
                </select>
              </div>
              <div className="form-group" style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <label className="form-label" style={{ margin: 0 }}>Seed</label>
                  <button
                    className="info-btn"
                    onClick={() => setShowSeedInfo(!showSeedInfo)}
                    title="What is a seed?"
                    style={{ width: 18, height: 18, fontSize: '0.6rem' }}
                  >
                    ?
                  </button>
                </div>
                <input className="form-input" type="number" value={seed} onChange={e => setSeed(Number(e.target.value))} />
                {showSeedInfo && (
                  <div className="seed-info-popup">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                      <strong style={{ color: 'var(--text-primary)', fontSize: '0.85rem' }}>🌱 What is a Seed?</strong>
                      <button className="dist-info-close" onClick={() => setShowSeedInfo(false)} style={{ padding: '2px 6px', fontSize: '0.85rem' }}>✕</button>
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.5, margin: 0 }}>
                      A <strong>seed</strong> is a number that initializes the random number generator. Using the <strong>same seed</strong> always produces the <strong>exact same dataset</strong>, making your experiments fully reproducible.
                    </p>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 8, margin: 0, marginTop: 8 }}>
                      Change the seed to get a different random arrangement of the same distribution.
                    </p>
                  </div>
                )}
              </div>
              <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
                  {loading ? '⏳ Generating...' : '🎲 Generate & Analyze'}
                </button>
              </div>
            </div>

            {/* Distribution Info Popup */}
            {showDistInfo && (
              <div className="dist-info-popup">
                <div className="dist-info-header">
                  <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Distribution Reference</span>
                  <button className="dist-info-close" onClick={() => setShowDistInfo(false)}>✕</button>
                </div>
                <div className="dist-info-grid">
                  {DISTRIBUTIONS.map(d => (
                    <div
                      key={d}
                      className={`dist-info-item ${distribution === d ? 'selected' : ''}`}
                      onClick={() => { setDistribution(d); setShowDistInfo(false); }}
                    >
                      <div className="dist-info-icon">{DISTRIBUTION_INFO[d].icon}</div>
                      <div>
                        <div className="dist-info-name">{DISTRIBUTION_INFO[d].name}</div>
                        <div className="dist-info-desc">{DISTRIBUTION_INFO[d].desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===== Custom Array Mode ===== */}
        {inputMode === 'custom' && (
          <div style={{ marginTop: 20 }}>
            <div className="form-group">
              <label className="form-label">Enter or paste your array (comma, space, or newline separated integers)</label>
              <textarea
                className="form-textarea"
                rows={6}
                placeholder="Example: 42, 17, 89, 3, 56, 12, 99, 7, 34, 61&#10;&#10;Or paste one number per line:&#10;42&#10;17&#10;89"
                value={customText}
                onChange={e => setCustomText(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={handleCustomSubmit} disabled={loading || !customText.trim()}>
                {loading ? '⏳ Analyzing...' : '📤 Upload & Analyze'}
              </button>
              <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
                📁 Import from File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.json"
                style={{ display: 'none' }}
                onChange={handleFileImport}
              />
              {customText && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {customText.split(/[\s,;\n\r\t]+/).filter(s => s.trim().length > 0).length} values detected
                </span>
              )}
              <button
                className="btn btn-secondary btn-sm"
                style={{ marginLeft: 'auto' }}
                onClick={() => setCustomText('64, 25, 12, 22, 11, 90, 45, 78, 33, 55, 10, 99, 2, 67, 38, 72, 19, 84, 51, 43')}
              >
                Load Example
              </button>
            </div>
            <div style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <strong>Accepted formats:</strong> Comma-separated (<code>1, 2, 3</code>), space-separated (<code>1 2 3</code>),
              newline-separated, or a .txt/.csv file with integers.
            </div>
          </div>
        )}

        {error && <div className="badge badge-error" style={{ marginTop: 12, padding: '6px 12px', fontSize: '0.82rem' }}>⚠ {error}</div>}
      </div>

      {result && (
        <>
          {/* Feature Cards */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Array Size (n)</div>
              <div className="metric-value">{result.features.n.toLocaleString()}</div>
              <div className="metric-detail">{result.distribution === 'custom' ? 'Custom array' : result.distribution.replace(/_/g, ' ')}</div>
            </div>
            <div className="metric-card emerald">
              <div className="metric-label">Sortedness</div>
              <div className="metric-value">{(result.features.sortedness * 100).toFixed(1)}%</div>
              <div className="metric-detail">{result.features.sortedness > 0.9 ? 'Nearly sorted' : result.features.sortedness < 0.1 ? 'Reversed' : 'Mixed'}</div>
            </div>
            <div className="metric-card amber">
              <div className="metric-label">Cardinality Ratio</div>
              <div className="metric-value">{(result.features.cardinality_ratio * 100).toFixed(1)}%</div>
              <div className="metric-detail">{result.features.cardinality_ratio < 0.1 ? 'Many duplicates' : 'High uniqueness'}</div>
            </div>
            <div className="metric-card cyan">
              <div className="metric-label">Feature Extraction</div>
              <div className="metric-value">{result.features.extraction_time_us.toFixed(0)}µs</div>
              <div className="metric-detail">Overhead: {(result.features.extraction_time_us / 1000).toFixed(3)}ms</div>
            </div>
          </div>

          {/* Predictions */}
          {prediction && (
            <div className="grid-2" style={{ marginBottom: 24 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">🔧 Rule-Based Selector</div>
                    <div className="card-subtitle">Hand-coded decision tree</div>
                  </div>
                  <span className="badge badge-info">{prediction.rule_selector.prediction_time_us.toFixed(1)}µs</span>
                </div>
                <div className="metric-value" style={{ fontSize: '1.3rem', color: 'var(--accent-indigo-light)' }}>
                  {prediction.rule_selector.prediction.replace(/_/g, ' ')}
                </div>
              </div>
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">🤖 ML Selector</div>
                    <div className="card-subtitle">Decision tree (scikit-learn)</div>
                  </div>
                  <span className="badge badge-success">{prediction.ml_selector.prediction_time_us.toFixed(1)}µs</span>
                </div>
                <div className="metric-value" style={{ fontSize: '1.3rem', color: 'var(--accent-emerald)' }}>
                  {prediction.ml_selector.prediction.replace(/_/g, ' ')}
                </div>
              </div>
            </div>
          )}

          {/* Histogram + Benchmark */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">Value Distribution (Preview)</div>
              </div>
              <div className="chart-container" style={{ height: 300 }}>
                {buildHistogram(result.preview) && (
                  <Bar data={buildHistogram(result.preview)} options={{...chartOptions, plugins: {...chartOptions.plugins, title: { display: false }}}} />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">Algorithm Benchmark</div>
                <button className="btn btn-secondary btn-sm" onClick={handleBenchmark} disabled={loading}>
                  {benchResult ? '↻ Re-run' : '▶ Run Benchmark'}
                </button>
              </div>
              {benchResult ? (
                <>
                  <div className="chart-container" style={{ height: 250 }}>
                    <Bar data={buildBenchChart(benchResult)} options={chartOptions} />
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <span className="badge badge-success">Oracle: {benchResult.oracle_algorithm.replace(/_/g, ' ')} ({benchResult.oracle_time_ms.toFixed(3)}ms)</span>
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">⚡</div>
                  <h3>Click "Run Benchmark" to compare algorithms</h3>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {!result && !loading && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📊</div>
            <h3>{inputMode === 'generate' ? 'Select a distribution and size, then click Generate' : 'Enter or import an array above'}</h3>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              Explore how input features affect algorithm selection
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
