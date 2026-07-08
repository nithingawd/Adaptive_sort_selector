# Adaptive Sort Selector

An empirically-driven research tool that uses statistical input features and machine learning to select the fastest sorting algorithm for any dataset — before a single comparison is made.

## Architecture

```
adaptive-sort-selector/
├── backend/                    # C++ backend
│   ├── src/
│   │   ├── algorithms/         # 6 sorting algorithms (insertion, merge, quick, heap, counting, radix)
│   │   ├── generators/         # 10 dataset generators (uniform, sorted, reverse, duplicates, etc.)
│   │   ├── features/           # O(n) feature extraction (sortedness, cardinality ratio)
│   │   ├── benchmarks/         # Benchmark harness (5 runs, median, oracle detection)
│   │   ├── selectors/          # Rule-based + ML-based algorithm selectors
│   │   ├── api/                # REST API server (cpp-httplib)
│   │   ├── oracle_builder.cpp  # Full experiment runner → oracle_results.json
│   │   └── test_phase1.cpp     # Unit tests (85/85 passing)
│   ├── include/                # Header-only deps (httplib.h, nlohmann/json.hpp)
│   ├── models/                 # Trained ML model (decision_tree.json)
│   ├── data/                   # Oracle experiment results
│   └── train_model.py          # scikit-learn training pipeline
├── frontend/                   # React + Vite dashboard
│   └── src/
│       ├── api/                # API client
│       ├── pages/              # Dataset Explorer, Benchmark Runner, Selector Analysis, Sorting Visualizer
│       └── index.css           # Design system
└── build.ps1                   # Build script
```

## Quick Start

### Prerequisites
- **g++** (MinGW/MSYS2 with C++17 support)
- **Python 3.10+** with scikit-learn
- **Node.js 18+**

### 1. Build the Backend
```powershell
.\build.ps1 server     # Compiles backend/build/server.exe
```

### 2. (Optional) Retrain the ML Model
```powershell
.\build.ps1 test       # Run oracle builder first (creates oracle_results.json)
python backend/train_model.py
```

### 3. Start the API Server
```powershell
.\backend\build\server.exe
# Listens on http://localhost:8080
```

### 4. Start the Frontend
```powershell
cd frontend
npm install
npm run dev
# Opens http://localhost:5173
```

## Key Results

| Metric | Value |
|--------|-------|
| Rule-based selector accuracy | 61.7% |
| ML selector accuracy (test) | **91.7%** |
| ML model size | 9 nodes, depth 4, 5 leaves |
| Feature extraction overhead | < 0.2ms for 100K elements |
| Oracle winner | counting_sort (80% of experiments) |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server status + capabilities |
| POST | `/api/generate` | Generate dataset with distribution |
| POST | `/api/benchmark` | Benchmark algorithms on a dataset |
| POST | `/api/predict` | Get selector predictions |
| POST | `/api/experiment/full` | Run full experiment matrix |
| GET | `/api/results/summary` | Load oracle results |
| GET | `/api/model/info` | ML model metadata |
| GET | `/api/datasets` | List stored datasets |

## Algorithms Implemented

All algorithms are implemented from scratch (no `std::sort`):

1. **Insertion Sort** — shift-based, optimal for small/nearly-sorted arrays
2. **Merge Sort** — insertion-sort optimization for subarrays < 16
3. **Quicksort** — median-of-3 pivot, Hoare partition, recursion depth tracking
4. **Heapsort** — max-heap with heapify call tracking
5. **Counting Sort** — graceful decline for range > 10×n
6. **Radix Sort** — LSD base-256, handles negative numbers
7. **Bubble Sort** — adjacent element comparisons with early-exit optimization (visualizer only)
8. **Selection Sort** — scan-based minimum selection and swapping (visualizer only)

## Dataset Generators

10 reproducible distributions (seed-based):
`random_uniform`, `nearly_sorted`, `reverse_sorted`, `many_duplicates`, `few_unique`, `pipe_organ`, `sorted`, `small_range`, `large_range`, `clustered`

## License

Academic research project — Design and Analysis of Algorithms (CD343AI).
