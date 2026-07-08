import { useState, useRef, useCallback, useEffect } from 'react';
import { ALGORITHM_INFO } from './sortingAlgorithms';

const ALGO_KEYS = Object.keys(ALGORITHM_INFO);
const MAX_VIZ_SIZE = 300;

export default function SortingVisualizer() {
  // ---- Dataset State ----
  const [inputMode, setInputMode] = useState('random');
  const [dataset, setDataset] = useState([]);
  const [originalDataset, setOriginalDataset] = useState([]);

  // Random generation params
  const [arraySize, setArraySize] = useState(30);
  const [minVal, setMinVal] = useState(5);
  const [maxVal, setMaxVal] = useState(100);

  // Manual input
  const [manualText, setManualText] = useState('');
  const fileInputRef = useRef(null);

  // ---- Algorithm ----
  const [selectedAlgo, setSelectedAlgo] = useState('insertion_sort');

  // ---- Visualization State ----
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(80);
  const [currentStep, setCurrentStep] = useState(null);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isComplete, setIsComplete] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  // ---- Refs (avoid stale closures in animation loop) ----
  const generatorRef = useRef(null);
  const timerRef = useRef(null);
  const historyRef = useRef([]);
  const historyIdxRef = useRef(-1);
  const speedRef = useRef(speed);
  const isRunningRef = useRef(false);
  const isPausedRef = useRef(false);
  const startTimeRef = useRef(null);
  const elapsedTimerRef = useRef(null);

  // ---- Warning ----
  const [sizeWarning, setSizeWarning] = useState(false);
  const [error, setError] = useState(null);

  // Keep refs in sync with state
  useEffect(() => { speedRef.current = speed; }, [speed]);

  // Elapsed time ticker
  useEffect(() => {
    if (isRunning && !isPaused) {
      elapsedTimerRef.current = setInterval(() => {
        if (startTimeRef.current) {
          setElapsed(Date.now() - startTimeRef.current);
        }
      }, 100);
    } else {
      clearInterval(elapsedTimerRef.current);
    }
    return () => clearInterval(elapsedTimerRef.current);
  }, [isRunning, isPaused]);

  // ---- Dataset Handlers ----
  const generateRandom = useCallback(() => {
    const size = Math.max(2, Math.min(1000, arraySize));
    const lo = Math.min(minVal, maxVal);
    const hi = Math.max(minVal, maxVal);
    const arr = Array.from({ length: size }, () =>
      Math.floor(Math.random() * (hi - lo + 1)) + lo
    );
    setDataset(arr);
    setOriginalDataset([...arr]);
    resetVisualization();
    setSizeWarning(size > MAX_VIZ_SIZE);
    setError(null);
  }, [arraySize, minVal, maxVal]);

  const parseManualInput = useCallback(() => {
    setError(null);
    try {
      const values = manualText
        .split(/[\s,;\n\r\t]+/)
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .map(s => {
          const n = parseInt(s, 10);
          if (isNaN(n)) throw new Error(`"${s}" is not a valid integer`);
          return n;
        });
      if (values.length === 0) throw new Error('No valid integers found.');
      if (values.length > 1000) throw new Error('Max 1000 elements allowed.');
      setDataset(values);
      setOriginalDataset([...values]);
      resetVisualization();
      setSizeWarning(values.length > MAX_VIZ_SIZE);
    } catch (e) {
      setError(e.message);
    }
  }, [manualText]);

  const handleFileImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setManualText(ev.target.result);
    reader.readAsText(file);
    e.target.value = '';
  };

  const shuffleDataset = useCallback(() => {
    if (dataset.length === 0) return;
    const arr = [...dataset];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setDataset(arr);
    setOriginalDataset([...arr]);
    resetVisualization();
  }, [dataset]);

  // ---- Visualization Control ----
  const resetVisualization = useCallback(() => {
    clearTimeout(timerRef.current);
    clearInterval(elapsedTimerRef.current);
    generatorRef.current = null;
    historyRef.current = [];
    historyIdxRef.current = -1;
    isRunningRef.current = false;
    isPausedRef.current = false;
    startTimeRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
    setIsComplete(false);
    setCurrentStep(null);
    setHistoryIndex(-1);
    setElapsed(0);
  }, []);

  const handleReset = useCallback(() => {
    resetVisualization();
    if (originalDataset.length > 0) {
      setDataset([...originalDataset]);
    }
  }, [originalDataset, resetVisualization]);

  const tick = useCallback(() => {
    if (!isRunningRef.current || isPausedRef.current) return;

    // If we can advance through existing history
    if (historyIdxRef.current < historyRef.current.length - 1) {
      historyIdxRef.current++;
      const s = historyRef.current[historyIdxRef.current];
      setCurrentStep(s);
      setHistoryIndex(historyIdxRef.current);
      timerRef.current = setTimeout(tick, speedRef.current);
      return;
    }

    // Otherwise advance the generator
    if (!generatorRef.current) return;
    const result = generatorRef.current.next();
    if (result.done) {
      isRunningRef.current = false;
      setIsRunning(false);
      setIsComplete(true);
      return;
    }

    const s = result.value;
    historyRef.current.push(s);
    historyIdxRef.current = historyRef.current.length - 1;
    setCurrentStep(s);
    setHistoryIndex(historyIdxRef.current);

    timerRef.current = setTimeout(tick, speedRef.current);
  }, []);

  const handleStart = useCallback(() => {
    if (dataset.length === 0) return;

    // If visualization is complete, reset first
    resetVisualization();

    const dataForViz = dataset.length > MAX_VIZ_SIZE ? dataset.slice(0, MAX_VIZ_SIZE) : [...dataset];

    const algo = ALGORITHM_INFO[selectedAlgo];
    const gen = algo.generator([...dataForViz]);
    generatorRef.current = gen;
    historyRef.current = [];
    historyIdxRef.current = -1;
    isRunningRef.current = true;
    isPausedRef.current = false;
    startTimeRef.current = Date.now();
    setStartTime(Date.now());
    setIsRunning(true);
    setIsPaused(false);
    setIsComplete(false);
    setElapsed(0);

    // Kick off animation
    setTimeout(tick, 0);
  }, [dataset, selectedAlgo, resetVisualization, tick]);

  const handlePause = useCallback(() => {
    clearTimeout(timerRef.current);
    isPausedRef.current = true;
    setIsPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    isPausedRef.current = false;
    setIsPaused(false);
    tick();
  }, [tick]);

  const handleStepForward = useCallback(() => {
    if (isComplete) return;

    // Pause if running
    if (isRunningRef.current && !isPausedRef.current) {
      clearTimeout(timerRef.current);
      isPausedRef.current = true;
      setIsPaused(true);
    }

    // Start generator if needed
    if (!generatorRef.current && dataset.length > 0) {
      const dataForViz = dataset.length > MAX_VIZ_SIZE ? dataset.slice(0, MAX_VIZ_SIZE) : [...dataset];
      const algo = ALGORITHM_INFO[selectedAlgo];
      generatorRef.current = algo.generator([...dataForViz]);
      historyRef.current = [];
      historyIdxRef.current = -1;
      isRunningRef.current = true;
      isPausedRef.current = true;
      startTimeRef.current = Date.now();
      setStartTime(Date.now());
      setIsRunning(true);
      setIsPaused(true);
    }

    // Advance
    if (historyIdxRef.current < historyRef.current.length - 1) {
      historyIdxRef.current++;
    } else if (generatorRef.current) {
      const result = generatorRef.current.next();
      if (result.done) {
        isRunningRef.current = false;
        setIsRunning(false);
        setIsComplete(true);
        return;
      }
      historyRef.current.push(result.value);
      historyIdxRef.current = historyRef.current.length - 1;
    }

    setCurrentStep(historyRef.current[historyIdxRef.current]);
    setHistoryIndex(historyIdxRef.current);
  }, [isComplete, dataset, selectedAlgo]);

  const handleStepBackward = useCallback(() => {
    if (historyIdxRef.current <= 0) return;

    // Pause if running
    if (isRunningRef.current && !isPausedRef.current) {
      clearTimeout(timerRef.current);
      isPausedRef.current = true;
      setIsPaused(true);
    }

    historyIdxRef.current--;
    setCurrentStep(historyRef.current[historyIdxRef.current]);
    setHistoryIndex(historyIdxRef.current);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      clearInterval(elapsedTimerRef.current);
    };
  }, []);

  // ---- Computed Values ----
  const displayArray = currentStep ? currentStep.array : dataset;
  const maxArrayVal = displayArray.length > 0 ? Math.max(...displayArray) : 1;
  const stats = currentStep?.stats || null;
  const highlights = currentStep?.highlights || {};
  const algo = ALGORITHM_INFO[selectedAlgo];

  // Determine bar CSS class
  const getBarClass = (index) => {
    const classes = ['viz-bar'];
    if (!highlights || !currentStep) return classes.join(' ');

    // Priority ordering: swapping > comparing > inserting > shifting > pivot > sorted > heap-region > active-subarray
    if (highlights.swapping?.includes(index)) { classes.push('swapping'); return classes.join(' '); }
    if (highlights.comparing?.includes(index)) { classes.push('comparing'); return classes.join(' '); }
    if (highlights.inserting?.includes(index)) { classes.push('inserting'); return classes.join(' '); }
    if (highlights.shifting?.includes(index)) { classes.push('shifting'); return classes.join(' '); }
    if (highlights.pivot?.includes(index)) { classes.push('pivot'); return classes.join(' '); }
    if (highlights.sorted?.includes(index)) { classes.push('sorted'); return classes.join(' '); }

    if (highlights.heapRegion) {
      const [hStart, hEnd] = highlights.heapRegion;
      if (index >= hStart && index <= hEnd) { classes.push('heap-region'); return classes.join(' '); }
    }

    if (highlights.activeSubarray) {
      const [aStart, aEnd] = highlights.activeSubarray;
      if (index >= aStart && index <= aEnd) { classes.push('active-subarray'); return classes.join(' '); }
    }

    return classes.join(' ');
  };

  // Completion percentage estimate
  const completionPct = currentStep
    ? Math.round((highlights.sorted?.length || 0) / Math.max(1, displayArray.length) * 100)
    : 0;

  // ---- Render Helpers ----
  const renderAuxiliary = () => {
    if (!currentStep?.auxiliary) return null;
    const aux = currentStep.auxiliary;

    if (aux.type === 'counting') {
      const countArr = aux.countArray || [];
      const maxCount = Math.max(1, ...countArr);
      const showCount = countArr.length <= 80;

      if (!showCount) return null;

      return (
        <div className="aux-viz">
          <div className="aux-viz-title">
            Counting Array {aux.phase && `— ${aux.phase}`}
          </div>
          <div className="counting-bars">
            {countArr.map((val, i) => (
              <div
                key={i}
                className={`counting-bar ${aux.activeIndex === i ? 'active' : ''}`}
                style={{ height: `${(val / maxCount) * 100}%` }}
              >
                {val > 0 && <span className="counting-value">{val}</span>}
              </div>
            ))}
          </div>
          <div className="counting-labels">
            {countArr.map((_, i) => (
              <div key={i} className="counting-label">
                {countArr.length <= 30 ? (aux.minVal + i) : (i % 5 === 0 ? (aux.minVal + i) : '')}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (aux.type === 'radix') {
      const buckets = aux.buckets || [];
      return (
        <div className="aux-viz">
          <div className="aux-viz-title">
            Radix Buckets — Digit {(aux.currentDigit || 0) + 1} ({['ones', 'tens', 'hundreds', 'thousands'][aux.currentDigit] || `10^${aux.currentDigit}`})
          </div>
          <div className="radix-buckets">
            {buckets.map((bucket, d) => (
              <div key={d} className={`radix-bucket ${aux.activeBucket === d ? 'active' : ''}`}>
                <div className="radix-bucket-label">{d}</div>
                <div className="radix-bucket-items">
                  {bucket.map((val, j) => (
                    <span key={j} className="radix-item">{val}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (aux.type === 'mergeBuffer') {
      const buffer = aux.buffer || [];
      const bufMax = Math.max(1, ...buffer);
      return (
        <div className="aux-viz">
          <div className="aux-viz-title">
            Merge Buffer [{aux.left}..{aux.right}]
          </div>
          <div className="merge-buffer-viz">
            {buffer.map((val, i) => (
              <div
                key={i}
                className="merge-buffer-bar"
                style={{ height: `${(val / bufMax) * 100}%` }}
              />
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  // ---- Render ----
  return (
    <div>
      <div className="page-header">
        <h2>Sorting Visualizer</h2>
        <p>Watch sorting algorithms in action with step-by-step animated visualizations. Choose an algorithm, configure your dataset, and observe every comparison, swap, and data movement.</p>
      </div>

      {/* ===== Dataset Input ===== */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="mode-tabs">
          <button
            className={`mode-tab ${inputMode === 'random' ? 'active' : ''}`}
            onClick={() => setInputMode('random')}
          >
            Random Generate
          </button>
          <button
            className={`mode-tab ${inputMode === 'manual' ? 'active' : ''}`}
            onClick={() => setInputMode('manual')}
          >
            Manual Input
          </button>
          <button
            className={`mode-tab ${inputMode === 'file' ? 'active' : ''}`}
            onClick={() => setInputMode('file')}
          >
            File Import
          </button>
        </div>

        {inputMode === 'random' && (
          <div style={{ marginTop: 20 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Array Size (10–300)</label>
                <input
                  className="form-input"
                  type="number"
                  value={arraySize}
                  min={2}
                  max={1000}
                  onChange={e => setArraySize(Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Min Value</label>
                <input
                  className="form-input"
                  type="number"
                  value={minVal}
                  onChange={e => setMinVal(Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Max Value</label>
                <input
                  className="form-input"
                  type="number"
                  value={maxVal}
                  onChange={e => setMaxVal(Number(e.target.value))}
                />
              </div>
              <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="btn btn-primary" onClick={generateRandom} disabled={isRunning && !isPaused}>
                  Generate
                </button>
              </div>
            </div>
            {arraySize > MAX_VIZ_SIZE && (
              <div className="size-warning">
                Arrays larger than {MAX_VIZ_SIZE} elements will be truncated to {MAX_VIZ_SIZE} for smooth visualization.
              </div>
            )}
          </div>
        )}

        {inputMode === 'manual' && (
          <div style={{ marginTop: 20 }}>
            <div className="form-group">
              <label className="form-label">Enter integers (comma or space separated)</label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Example: 42, 17, 89, 3, 56, 12, 99, 7, 34, 61"
                value={manualText}
                onChange={e => setManualText(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={parseManualInput} disabled={isRunning && !isPaused || !manualText.trim()}>
                Use Array
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setManualText('64, 25, 12, 22, 11, 90, 45, 78, 33, 55, 10, 99, 2, 67, 38')}
              >
                Load Example
              </button>
              {manualText && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {manualText.split(/[\s,;\n\r\t]+/).filter(s => s.trim().length > 0).length} values detected
                </span>
              )}
            </div>
          </div>
        )}

        {inputMode === 'file' && (
          <div style={{ marginTop: 20 }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 12 }}>
              Import a <code>.txt</code> or <code>.csv</code> file containing integers (one per line, or comma/space separated).
            </p>
            <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
              Choose File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
            {manualText && inputMode === 'file' && (
              <div style={{ marginTop: 12 }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  File loaded. {manualText.split(/[\s,;\n\r\t]+/).filter(s => s.trim()).length} values detected.
                </span>
                <button className="btn btn-primary btn-sm" style={{ marginLeft: 12 }} onClick={parseManualInput}>
                  Use This Data
                </button>
              </div>
            )}
          </div>
        )}

        {error && <div className="badge badge-error" style={{ marginTop: 12, padding: '6px 12px', fontSize: '0.82rem' }}>Error: {error}</div>}

        {dataset.length > 0 && (
          <div style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Dataset ready: <strong>{dataset.length}</strong> elements, range [{Math.min(...dataset)}, {Math.max(...dataset)}]
          </div>
        )}
      </div>

      {/* ===== Algorithm Selection ===== */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <div className="card-title">Select Algorithm</div>
          {algo && (
            <span className="badge badge-info">{algo.name}</span>
          )}
        </div>
        <div className="algo-select-grid">
          {ALGO_KEYS.map(key => {
            const a = ALGORITHM_INFO[key];
            return (
              <div
                key={key}
                className={`algo-card ${selectedAlgo === key ? 'selected' : ''}`}
                onClick={() => { if (!isRunning || isPaused) { setSelectedAlgo(key); resetVisualization(); } }}
              >
                <div className="algo-card-icon">{a.icon}</div>
                <div>
                  <div className="algo-card-name">{a.name}</div>
                  <div className="algo-card-desc">{a.description}</div>
                  <div className="algo-props">
                    <span className={`algo-prop ${a.stable ? 'yes' : ''}`}>{a.stable ? 'Stable' : 'Unstable'}</span>
                    <span className={`algo-prop ${a.inPlace ? 'yes' : ''}`}>{a.inPlace ? 'In-place' : 'Out-of-place'}</span>
                    <span className={`algo-prop ${a.recursive ? '' : 'yes'}`}>{a.recursive ? 'Recursive' : 'Iterative'}</span>
                    <span className={`algo-prop ${a.adaptive ? 'yes' : ''}`}>{a.adaptive ? 'Adaptive' : 'Non-adaptive'}</span>
                  </div>
                  <div className="algo-complexity">
                    Best: <span>{a.time.best}</span>
                    Avg: <span>{a.time.avg}</span>
                    Worst: <span>{a.time.worst}</span>
                    Space: <span>{a.space}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===== Visualization Area ===== */}
      {dataset.length > 0 && (
        <div className="viz-layout">
          {/* Left: visualization + controls */}
          <div>
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  {algo.name} Visualization
                </div>
                {isComplete && <span className="badge badge-success">Complete</span>}
                {isRunning && !isPaused && <span className="badge badge-info">Running</span>}
                {isRunning && isPaused && <span className="badge badge-warning">Paused</span>}
              </div>

              {/* Controls */}
              <div className="viz-controls">
                {!isRunning ? (
                  <button className="btn btn-primary" onClick={handleStart} disabled={dataset.length === 0}>
                    Start
                  </button>
                ) : isPaused ? (
                  <button className="btn btn-primary" onClick={handleResume}>
                    Resume
                  </button>
                ) : (
                  <button className="btn btn-secondary" onClick={handlePause}>
                    Pause
                  </button>
                )}

                <button className="btn btn-secondary" onClick={handleReset}>
                  Reset
                </button>

                <button className="btn btn-secondary" onClick={shuffleDataset} disabled={isRunning && !isPaused}>
                  Shuffle
                </button>

                <button className="btn btn-secondary" onClick={handleStepBackward} disabled={historyIndex <= 0}>
                  Back
                </button>

                <button className="btn btn-secondary" onClick={handleStepForward} disabled={isComplete}>
                  Step
                </button>

                <div className="speed-control">
                  <span className="speed-label">Speed</span>
                  <input
                    type="range"
                    className="speed-slider"
                    min={1}
                    max={500}
                    value={501 - speed}
                    onChange={e => setSpeed(501 - Number(e.target.value))}
                  />
                  <span className="speed-value">{speed}ms</span>
                </div>
              </div>

              {/* Bar Visualization */}
              <div className="viz-area" style={{ height: Math.max(280, displayArray.length > 100 ? 200 : 320) }}>
                {displayArray.map((val, idx) => (
                  <div
                    key={idx}
                    className={getBarClass(idx)}
                    style={{
                      height: `${(val / maxArrayVal) * 95}%`,
                    }}
                    title={`[${idx}] = ${val}`}
                  />
                ))}
                {displayArray.length === 0 && (
                  <div style={{ width: '100%', textAlign: 'center', color: 'var(--text-muted)', alignSelf: 'center' }}>
                    Generate or input a dataset to begin
                  </div>
                )}
              </div>

              {/* Step description */}
              {currentStep && (
                <div className="viz-step-info">
                  <span className="viz-step-phase">{currentStep.phase}</span>
                  <span>{currentStep.description}</span>
                </div>
              )}

              {/* Progress bar */}
              {(isRunning || isComplete) && (
                <div className="progress-bar-container" style={{ marginTop: 12 }}>
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${isComplete ? 100 : completionPct}%` }}
                  />
                </div>
              )}

              {/* Auxiliary visualization */}
              {renderAuxiliary()}
            </div>

            {/* Color Legend */}
            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-header">
                <div className="card-title" style={{ fontSize: '0.85rem' }}>Color Legend</div>
              </div>
              <div className="color-legend">
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-indigo)' }} />
                  Default
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-cyan)' }} />
                  Comparing
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-rose)' }} />
                  Swapping
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-emerald)' }} />
                  Sorted
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-amber)' }} />
                  Pivot / Inserting
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-purple)' }} />
                  Heap Region
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-blue)' }} />
                  Active Subarray
                </div>
                <div className="legend-item">
                  <div className="legend-swatch" style={{ background: 'var(--accent-rose)', opacity: 0.8 }} />
                  Shifting
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Statistics */}
          <div className="stats-panel">
            <div className="card">
              <div className="card-header">
                <div className="card-title" style={{ fontSize: '0.85rem' }}>Live Statistics</div>
              </div>

              <div className="stat-item">
                <span className="stat-label">Comparisons</span>
                <span className="stat-value">{stats?.comparisons?.toLocaleString() || '0'}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Swaps / Moves</span>
                <span className="stat-value">{stats?.swaps?.toLocaleString() || '0'}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Array Accesses</span>
                <span className="stat-value">{stats?.arrayAccesses?.toLocaleString() || '0'}</span>
              </div>

              {(selectedAlgo === 'quicksort' || selectedAlgo === 'merge_sort') && (
                <div className="stat-item">
                  <span className="stat-label">Recursion Depth</span>
                  <span className="stat-value">
                    {stats?.recursionDepth || 0}
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 4 }}>
                      / max {stats?.maxRecursionDepth || 0}
                    </span>
                  </span>
                </div>
              )}

              {selectedAlgo === 'heapsort' && (
                <div className="stat-item">
                  <span className="stat-label">Heapify Calls</span>
                  <span className="stat-value">{stats?.heapifyCalls?.toLocaleString() || '0'}</span>
                </div>
              )}

              {selectedAlgo === 'merge_sort' && (
                <div className="stat-item">
                  <span className="stat-label">Merge Operations</span>
                  <span className="stat-value">{stats?.mergeOperations?.toLocaleString() || '0'}</span>
                </div>
              )}

              {(selectedAlgo === 'radix_sort') && (
                <>
                  <div className="stat-item">
                    <span className="stat-label">Current Pass</span>
                    <span className="stat-value">
                      {stats?.currentPass || 0}
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 4 }}>
                        / {stats?.totalPasses || '?'}
                      </span>
                    </span>
                  </div>
                </>
              )}

              <div className="stat-item">
                <span className="stat-label">Elapsed</span>
                <span className="stat-value" style={{ fontSize: '0.88rem' }}>
                  {(elapsed / 1000).toFixed(1)}s
                </span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Completion</span>
                <span className="stat-value" style={{ color: isComplete ? 'var(--accent-emerald)' : 'var(--text-primary)' }}>
                  {isComplete ? '100%' : `${completionPct}%`}
                </span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Step</span>
                <span className="stat-value" style={{ fontSize: '0.88rem' }}>
                  {historyIndex + 1}
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 4 }}>
                    / {historyRef.current.length}{isComplete ? '' : '+'}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {dataset.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon"></div>
            <h3>Generate or import a dataset to start visualizing</h3>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              Choose a dataset input method above, then select an algorithm to watch it sort step by step.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
