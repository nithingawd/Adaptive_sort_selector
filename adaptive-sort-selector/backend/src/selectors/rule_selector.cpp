#include "rule_selector.h"
#include "algorithms/sort_common.h"

SelectorResult rule_based_select(int n, double sortedness, double cardinality_ratio) {
    SelectorResult result;

    Timer timer;
    timer.start();

    // Decision rules derived from algorithmic theory
    if (n <= 64) {
        result.prediction = "insertion_sort";
    } else if (sortedness > 0.90) {
        result.prediction = "insertion_sort";
    } else if (cardinality_ratio < 0.05) {
        result.prediction = "counting_sort";       // very few unique values
    } else if (cardinality_ratio < 0.30 && n > 10000) {
        result.prediction = "radix_sort";           // bounded range, large n
    } else if (sortedness < 0.15) {
        result.prediction = "merge_sort";           // reverse or hostile input
    } else if (n > 100000) {
        result.prediction = "merge_sort";           // safe default at scale
    } else {
        result.prediction = "quicksort";            // general case
    }

    timer.stop();
    result.prediction_time_us = timer.elapsed_us();

    return result;
}
