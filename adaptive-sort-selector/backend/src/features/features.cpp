#include "features.h"
#include "algorithms/sort_common.h"
#include <unordered_set>
#include <algorithm>

// Sortedness score: sample 200 adjacent pairs at evenly spaced positions.
// Returns fraction that are already in order. [0, 1]
double compute_sortedness(const std::vector<int>& arr) {
    int n = (int)arr.size();
    if (n <= 1) return 1.0;

    int samples = std::min(200, n - 1);
    int step = std::max(1, n / samples);
    int ordered = 0;

    for (int i = 0; i < samples; i++) {
        int idx = i * step;
        if (idx + 1 >= n) break;
        if (arr[idx] <= arr[idx + 1]) ordered++;
    }

    return (double)ordered / samples;
}

// Cardinality ratio: sample 500 elements at evenly spaced positions.
// Count unique values among them, divide by sample count. [0, 1]
double compute_cardinality_ratio(const std::vector<int>& arr) {
    int n = (int)arr.size();
    if (n <= 0) return 0.0;

    int samples = std::min(500, n);
    int step = std::max(1, n / samples);
    std::unordered_set<int> seen;

    for (int i = 0; i < samples; i++) {
        int idx = i * step;
        if (idx >= n) break;
        seen.insert(arr[idx]);
    }

    return (double)seen.size() / samples;
}

// Extract all features and measure overhead
FeatureVector extract_features(const std::vector<int>& arr) {
    FeatureVector fv;
    fv.n = (int)arr.size();

    Timer timer;
    timer.start();

    fv.sortedness = compute_sortedness(arr);
    fv.cardinality_ratio = compute_cardinality_ratio(arr);

    timer.stop();
    fv.extraction_time_us = timer.elapsed_us();

    return fv;
}
