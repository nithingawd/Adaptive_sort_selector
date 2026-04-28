#include "radix_sort.h"

SortResult radix_sort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "radix_sort";
    result.extra_metric_name = "passes";

    int n = (int)arr.size();
    if (n <= 1) {
        result.time_ms = 0;
        result.extra_metric = 0;
        return result;
    }

    Timer timer;
    timer.start();

    // Handle negative numbers: offset all values so they're non-negative
    int min_val = arr[0];
    for (int i = 1; i < n; i++) {
        if (arr[i] < min_val) min_val = arr[i];
    }
    if (min_val < 0) {
        for (int i = 0; i < n; i++) {
            arr[i] -= min_val;
        }
    }

    std::vector<int> output(n);
    result.memory_bytes = n * sizeof(int) + 256 * sizeof(int);  // output + count arrays

    int passes = 4;  // 4 bytes in a 32-bit integer
    result.extra_metric = passes;

    // LSD radix sort, base 256
    for (int pass = 0; pass < passes; pass++) {
        int shift = pass * 8;
        int count[256] = {0};

        // Count occurrences of each byte value
        for (int i = 0; i < n; i++) {
            int byte_val = (arr[i] >> shift) & 0xFF;
            count[byte_val]++;
            result.comparisons++;  // track operations
        }

        // Cumulative count
        for (int i = 1; i < 256; i++) {
            count[i] += count[i - 1];
        }

        // Build output (traverse backwards for stability)
        for (int i = n - 1; i >= 0; i--) {
            int byte_val = (arr[i] >> shift) & 0xFF;
            output[count[byte_val] - 1] = arr[i];
            count[byte_val]--;
            result.swaps++;
        }

        // Copy back
        for (int i = 0; i < n; i++) {
            arr[i] = output[i];
        }
    }

    // Restore original values if we offset
    if (min_val < 0) {
        for (int i = 0; i < n; i++) {
            arr[i] += min_val;
        }
    }

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    return result;
}
