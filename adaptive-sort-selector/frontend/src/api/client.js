// API Client — all fetch calls to the C++ backend
const API_BASE = 'http://localhost:8080';

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request('/api/health'),

  generate: (distribution, n, seed = 42) =>
    request('/api/generate', {
      method: 'POST',
      body: JSON.stringify({ distribution, n, seed }),
    }),

  benchmark: (params) =>
    request('/api/benchmark', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  predict: (params) =>
    request('/api/predict', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  runExperiment: (distributions, sizes, numRuns = 5, seed = 42) =>
    request('/api/experiment/full', {
      method: 'POST',
      body: JSON.stringify({
        distributions,
        sizes,
        num_runs: numRuns,
        seed,
      }),
    }),

  getResultsSummary: () => request('/api/results/summary'),

  getModelInfo: () => request('/api/model/info'),

  getDatasets: () => request('/api/datasets'),

  uploadArray: (data) =>
    request('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ data }),
    }),
};
