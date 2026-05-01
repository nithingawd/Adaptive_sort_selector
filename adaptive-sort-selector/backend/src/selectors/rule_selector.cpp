#include "rule_selector.h"
#include "algorithms/sort_common.h"

SelectorResult rule_based_select(int n, double sortedness, double cardinality_ratio) {
    SelectorResult result;

    Timer timer;
    timer.start();

    // Decision rules refined using oracle data analysis.
    // Key insight: counting_sort dominates when range <= 10*n (most distributions).
    // Only large_range distribution (cardinality_ratio ~1.0) defeats counting_sort.
    if (sortedness > 0.95) {
        result.prediction = "insertion_sort";       // nearly/fully sorted — insertion is O(n)
    } else if (cardinality_ratio > 0.95 && n > 500) {
        // High cardinality = large range = counting_sort will decline
        result.prediction = "radix_sort";           // radix handles any int range
    } else if (n <= 64) {
        result.prediction = "insertion_sort";       // small arrays
    } else {
        result.prediction = "counting_sort";        // bounded range — fastest in oracle 80% of time
    }

    timer.stop();
    result.prediction_time_us = timer.elapsed_us();

    return result;
}
