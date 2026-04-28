#include "counting_sort.h"

SortResult counting_sort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "counting_sort";
    result.extra_metric_name = "range";

    int n = (int)arr.size();
    if (n <= 1) {
        result.time_ms = 0;
        return result;
    }

    Timer timer;
    timer.start();

    // Find min and max to determine range
    int min_val = arr[0];
    int max_val = arr[0];
    for (int i = 1; i < n; i++) {
        result.comparisons += 2;
        if (arr[i] < min_val) min_val = arr[i];
        if (arr[i] > max_val) max_val = arr[i];
    }

    long long range = (long long)max_val - min_val + 1;
    result.extra_metric = (int)std::min(range, (long long)INT_MAX);

    // Decline if range is too large relative to n
    if (range > 10LL * n) {
        timer.stop();
        result.time_ms = timer.elapsed_ms();
        result.applicable = false;
        result.memory_bytes = 0;
        return result;
    }

    // Allocate count array
    std::vector<int> count((int)range, 0);
    std::vector<int> output(n);
    result.memory_bytes = (range + n) * sizeof(int);

    // Count occurrences
    for (int i = 0; i < n; i++) {
        count[arr[i] - min_val]++;
        result.swaps++;  // count each access
    }

    // Cumulative count
    for (int i = 1; i < (int)range; i++) {
        count[i] += count[i - 1];
    }

    // Build output array (stable sort — traverse backwards)
    for (int i = n - 1; i >= 0; i--) {
        output[count[arr[i] - min_val] - 1] = arr[i];
        count[arr[i] - min_val]--;
        result.swaps++;
    }

    // Copy back
    for (int i = 0; i < n; i++) {
        arr[i] = output[i];
    }

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    return result;
}
