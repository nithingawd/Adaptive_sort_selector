#include "benchmark.h"
#include "algorithms/insertion_sort.h"
#include "algorithms/merge_sort.h"
#include "algorithms/quicksort.h"
#include "algorithms/heapsort.h"
#include "algorithms/counting_sort.h"
#include "algorithms/radix_sort.h"
#include <algorithm>
#include <functional>
#include <limits>

std::vector<std::string> get_all_algorithms() {
    return {
        "insertion_sort", "merge_sort", "quicksort",
        "heapsort", "counting_sort", "radix_sort"
    };
}

// Dispatch: run the named sorting algorithm on the array
SortResult run_single(std::vector<int>& arr, const std::string& algorithm_name) {
    if (algorithm_name == "insertion_sort") return insertion_sort(arr);
    if (algorithm_name == "merge_sort")     return merge_sort(arr);
    if (algorithm_name == "quicksort")      return quicksort(arr);
    if (algorithm_name == "heapsort")       return heapsort(arr);
    if (algorithm_name == "counting_sort")  return counting_sort(arr);
    if (algorithm_name == "radix_sort")     return radix_sort(arr);

    // Unknown algorithm
    SortResult r;
    r.algorithm_name = algorithm_name;
    r.applicable = false;
    return r;
}

// Compare by time for finding median
static bool compare_by_time(const SortResult& a, const SortResult& b) {
    return a.time_ms < b.time_ms;
}

// Run one algorithm num_runs times and return the median result
static BenchmarkResult benchmark_algorithm(const std::vector<int>& original,
                                            const std::string& algorithm_name,
                                            int num_runs) {
    BenchmarkResult br;
    br.all_runs.reserve(num_runs);

    for (int run = 0; run < num_runs; run++) {
        // Make a fresh copy for each run
        std::vector<int> copy = original;
        SortResult sr = run_single(copy, algorithm_name);
        br.all_runs.push_back(sr);
    }

    // Find median by time
    std::vector<SortResult> sorted_runs = br.all_runs;
    std::sort(sorted_runs.begin(), sorted_runs.end(), compare_by_time);
    br.median_result = sorted_runs[num_runs / 2];

    return br;
}

std::map<std::string, BenchmarkResult> run_selected_benchmark(
    const std::vector<int>& original,
    const std::vector<std::string>& algorithms,
    int num_runs) {

    std::map<std::string, BenchmarkResult> results;
    for (const auto& algo : algorithms) {
        results[algo] = benchmark_algorithm(original, algo, num_runs);
    }
    return results;
}

FullBenchmarkResult run_full_benchmark(const std::vector<int>& original,
                                       const std::string& distribution,
                                       int seed,
                                       int num_runs) {
    FullBenchmarkResult fbr;
    fbr.distribution = distribution;
    fbr.n = (int)original.size();
    fbr.seed = seed;

    // Extract features
    fbr.features = extract_features(original);

    // Run all algorithms
    auto all_algos = get_all_algorithms();
    fbr.results = run_selected_benchmark(original, all_algos, num_runs);

    // Determine oracle (fastest applicable algorithm)
    double best_time = std::numeric_limits<double>::max();
    fbr.oracle_algorithm = "none";
    fbr.oracle_time_ms = 0;

    for (const auto& pair : fbr.results) {
        const auto& br = pair.second;
        if (br.median_result.applicable && br.median_result.time_ms < best_time) {
            best_time = br.median_result.time_ms;
            fbr.oracle_algorithm = pair.first;
            fbr.oracle_time_ms = best_time;
        }
    }

    return fbr;
}
