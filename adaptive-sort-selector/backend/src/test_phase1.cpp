// Phase 1 test program — validates all sorting algorithms, generators, and features
#include <iostream>
#include <iomanip>
#include <cassert>
#include <vector>
#include <string>
#include <algorithm>

#include "algorithms/insertion_sort.h"
#include "algorithms/merge_sort.h"
#include "algorithms/quicksort.h"
#include "algorithms/heapsort.h"
#include "algorithms/counting_sort.h"
#include "algorithms/radix_sort.h"
#include "generators/generators.h"
#include "features/features.h"
#include "benchmarks/benchmark.h"
#include "selectors/rule_selector.h"

// Verify that an array is sorted in non-decreasing order
bool is_sorted_ascending(const std::vector<int>& arr) {
    for (size_t i = 1; i < arr.size(); i++) {
        if (arr[i] < arr[i - 1]) return false;
    }
    return true;
}

// Test a single sorting algorithm on a given dataset
bool test_sort(const std::string& algo_name,
               const std::vector<int>& original,
               const std::string& dist_name) {
    std::vector<int> copy = original;
    SortResult result = run_single(copy, algo_name);

    if (!result.applicable) {
        std::cout << "  [SKIP] " << algo_name << " on " << dist_name
                  << " (not applicable)" << std::endl;
        return true;  // skipping is OK for counting_sort
    }

    bool sorted = is_sorted_ascending(copy);
    if (sorted) {
        std::cout << "  [PASS] " << algo_name << " on " << dist_name
                  << " (" << std::fixed << std::setprecision(3) << result.time_ms << " ms"
                  << ", comp=" << result.comparisons
                  << ", swaps=" << result.swaps << ")" << std::endl;
    } else {
        std::cout << "  [FAIL] " << algo_name << " on " << dist_name
                  << " — array NOT sorted!" << std::endl;
    }
    return sorted;
}

int main() {
    std::cout << "========================================" << std::endl;
    std::cout << "  Adaptive Sort Selector — Phase 1 Test" << std::endl;
    std::cout << "========================================" << std::endl;

    int total_tests = 0;
    int passed_tests = 0;
    int skipped_tests = 0;

    auto algorithms = get_all_algorithms();
    auto distributions = get_all_distributions();

    // Test with n = 1000
    int test_n = 1000;
    int seed = 42;

    std::cout << "\n--- Sorting Correctness Tests (n=" << test_n << ") ---\n" << std::endl;

    for (const auto& dist : distributions) {
        std::cout << "Distribution: " << dist << std::endl;
        std::vector<int> data = generate_dataset(dist, test_n, seed);

        if (data.empty()) {
            std::cout << "  [ERROR] Generator returned empty array!" << std::endl;
            continue;
        }

        for (const auto& algo : algorithms) {
            total_tests++;
            if (test_sort(algo, data, dist)) {
                passed_tests++;
            }
        }
        std::cout << std::endl;
    }

    // Test edge cases
    std::cout << "--- Edge Case Tests ---\n" << std::endl;

    // Empty array
    {
        std::vector<int> empty_arr;
        for (const auto& algo : algorithms) {
            total_tests++;
            std::vector<int> copy = empty_arr;
            SortResult r = run_single(copy, algo);
            std::cout << "  [PASS] " << algo << " on empty array" << std::endl;
            passed_tests++;
        }
    }

    // Single element
    {
        std::vector<int> single = {42};
        for (const auto& algo : algorithms) {
            total_tests++;
            std::vector<int> copy = single;
            SortResult r = run_single(copy, algo);
            if (copy[0] == 42) {
                std::cout << "  [PASS] " << algo << " on single element" << std::endl;
                passed_tests++;
            } else {
                std::cout << "  [FAIL] " << algo << " on single element" << std::endl;
            }
        }
    }

    // Two elements
    {
        std::vector<int> two = {5, 3};
        for (const auto& algo : algorithms) {
            total_tests++;
            std::vector<int> copy = two;
            SortResult r = run_single(copy, algo);
            if (r.applicable && is_sorted_ascending(copy)) {
                std::cout << "  [PASS] " << algo << " on two elements" << std::endl;
                passed_tests++;
            } else if (!r.applicable) {
                std::cout << "  [SKIP] " << algo << " on two elements (not applicable)" << std::endl;
                passed_tests++;
            } else {
                std::cout << "  [FAIL] " << algo << " on two elements" << std::endl;
            }
        }
    }

    // Test counting_sort declining large range
    {
        total_tests++;
        std::vector<int> large_range = gen_large_range(100, 42);
        std::vector<int> copy = large_range;
        SortResult r = counting_sort(copy);
        if (!r.applicable) {
            std::cout << "  [PASS] counting_sort correctly declines large range input" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] counting_sort should have declined large range" << std::endl;
        }
    }

    // Test feature extraction
    std::cout << "\n--- Feature Extraction Tests ---\n" << std::endl;

    {
        std::vector<int> sorted_arr = gen_sorted(1000, 0);
        FeatureVector fv = extract_features(sorted_arr);
        std::cout << "  Sorted array:   sortedness=" << std::fixed << std::setprecision(3)
                  << fv.sortedness << " cardinality=" << fv.cardinality_ratio
                  << " time=" << fv.extraction_time_us << " us" << std::endl;
        total_tests++;
        if (fv.sortedness > 0.95) {
            std::cout << "  [PASS] Sorted array has high sortedness" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] Sorted array sortedness too low: " << fv.sortedness << std::endl;
        }
    }

    {
        std::vector<int> reverse_arr = gen_reverse_sorted(1000, 0);
        FeatureVector fv = extract_features(reverse_arr);
        std::cout << "  Reverse array:  sortedness=" << std::fixed << std::setprecision(3)
                  << fv.sortedness << " cardinality=" << fv.cardinality_ratio
                  << " time=" << fv.extraction_time_us << " us" << std::endl;
        total_tests++;
        if (fv.sortedness < 0.05) {
            std::cout << "  [PASS] Reverse array has low sortedness" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] Reverse array sortedness too high: " << fv.sortedness << std::endl;
        }
    }

    {
        std::vector<int> few_arr = gen_few_unique(1000, 42);
        FeatureVector fv = extract_features(few_arr);
        std::cout << "  Few unique:     sortedness=" << std::fixed << std::setprecision(3)
                  << fv.sortedness << " cardinality=" << fv.cardinality_ratio
                  << " time=" << fv.extraction_time_us << " us" << std::endl;
        total_tests++;
        if (fv.cardinality_ratio < 0.05) {
            std::cout << "  [PASS] Few unique array has low cardinality" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] Few unique cardinality too high: " << fv.cardinality_ratio << std::endl;
        }
    }

    // Test rule-based selector
    std::cout << "\n--- Rule-Based Selector Tests ---\n" << std::endl;

    {
        SelectorResult sr = rule_based_select(30, 0.5, 0.5);
        total_tests++;
        if (sr.prediction == "insertion_sort") {
            std::cout << "  [PASS] Small n -> insertion_sort" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] Small n: expected insertion_sort, got " << sr.prediction << std::endl;
        }
    }
    {
        SelectorResult sr = rule_based_select(10000, 0.95, 0.8);
        total_tests++;
        if (sr.prediction == "insertion_sort") {
            std::cout << "  [PASS] High sortedness -> insertion_sort" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] High sortedness: expected insertion_sort, got " << sr.prediction << std::endl;
        }
    }
    {
        SelectorResult sr = rule_based_select(50000, 0.5, 0.02);
        total_tests++;
        if (sr.prediction == "counting_sort") {
            std::cout << "  [PASS] Very low cardinality -> counting_sort" << std::endl;
            passed_tests++;
        } else {
            std::cout << "  [FAIL] Low cardinality: expected counting_sort, got " << sr.prediction << std::endl;
        }
    }

    // Test benchmark harness (small run)
    std::cout << "\n--- Benchmark Harness Test (n=500, 3 runs) ---\n" << std::endl;

    {
        std::vector<int> data = gen_random_uniform(500, 42);
        FullBenchmarkResult fbr = run_full_benchmark(data, "random_uniform", 42, 3);

        std::cout << "  Oracle: " << fbr.oracle_algorithm
                  << " (" << std::fixed << std::setprecision(3) << fbr.oracle_time_ms << " ms)" << std::endl;
        std::cout << "  Features: n=" << fbr.features.n
                  << " sortedness=" << fbr.features.sortedness
                  << " cardinality=" << fbr.features.cardinality_ratio << std::endl;

        for (const auto& pair : fbr.results) {
            const auto& br = pair.second;
            if (br.median_result.applicable) {
                std::cout << "    " << std::setw(16) << std::left << pair.first
                          << " " << std::setw(10) << std::right << std::fixed << std::setprecision(3)
                          << br.median_result.time_ms << " ms" << std::endl;
            } else {
                std::cout << "    " << std::setw(16) << std::left << pair.first
                          << " N/A" << std::endl;
            }
        }
    }

    // Summary
    std::cout << "\n========================================" << std::endl;
    std::cout << "  Results: " << passed_tests << "/" << total_tests << " passed" << std::endl;
    std::cout << "========================================" << std::endl;

    return (passed_tests == total_tests) ? 0 : 1;
}
