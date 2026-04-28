#ifndef BENCHMARK_H
#define BENCHMARK_H

#include "algorithms/sort_common.h"
#include "features/features.h"
#include <vector>
#include <string>
#include <functional>
#include <map>

// A single benchmark result for one algorithm on one input
struct BenchmarkResult {
    SortResult median_result;        // median of N runs
    std::vector<SortResult> all_runs; // all individual runs
};

// Result of benchmarking all algorithms on one input
struct FullBenchmarkResult {
    std::string distribution;
    int n;
    int seed;
    FeatureVector features;
    std::map<std::string, BenchmarkResult> results;  // algorithm_name -> result
    std::string oracle_algorithm;   // fastest applicable algorithm
    double oracle_time_ms;
};

// Run a single algorithm on a copy of the array, returning SortResult
SortResult run_single(std::vector<int>& arr,
                      const std::string& algorithm_name);

// Run all 6 algorithms on copies of the input, 5 runs each, report medians.
// Determines the oracle (fastest applicable algorithm).
FullBenchmarkResult run_full_benchmark(const std::vector<int>& original,
                                       const std::string& distribution,
                                       int seed,
                                       int num_runs = 5);

// Run specific algorithms only
std::map<std::string, BenchmarkResult> run_selected_benchmark(
    const std::vector<int>& original,
    const std::vector<std::string>& algorithms,
    int num_runs = 5);

// Get list of all algorithm names
std::vector<std::string> get_all_algorithms();

#endif // BENCHMARK_H
