#include "insertion_sort.h"

void insertion_sort_range(std::vector<int>& arr, int left, int right,
                          long long& comparisons, long long& swaps) {
    for (int i = left + 1; i <= right; i++) {
        int key = arr[i];
        int j = i - 1;
        while (j >= left) {
            comparisons++;
            if (arr[j] > key) {
                arr[j + 1] = arr[j];
                swaps++;  // count each shift
                j--;
            } else {
                break;
            }
        }
        arr[j + 1] = key;
    }
}

SortResult insertion_sort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "insertion_sort";
    result.memory_bytes = 0;  // in-place, only a few variables
    result.extra_metric_name = "shifts";

    Timer timer;
    timer.start();

    int n = (int)arr.size();
    for (int i = 1; i < n; i++) {
        int key = arr[i];
        int j = i - 1;
        while (j >= 0) {
            result.comparisons++;
            if (arr[j] > key) {
                arr[j + 1] = arr[j];
                result.swaps++;
                j--;
            } else {
                break;
            }
        }
        arr[j + 1] = key;
    }

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    result.extra_metric = (int)result.swaps;  // shifts = swaps for insertion sort
    return result;
}
