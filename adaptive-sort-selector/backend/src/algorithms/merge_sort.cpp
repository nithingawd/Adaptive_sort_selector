#include "merge_sort.h"
#include "insertion_sort.h"

static const int INSERTION_THRESHOLD = 16;

static void merge(std::vector<int>& arr, std::vector<int>& buffer,
                  int left, int mid, int right,
                  long long& comparisons, long long& swaps) {
    // Copy to buffer
    for (int i = left; i <= right; i++) {
        buffer[i] = arr[i];
    }

    int i = left;
    int j = mid + 1;
    int k = left;

    while (i <= mid && j <= right) {
        comparisons++;
        if (buffer[i] <= buffer[j]) {
            arr[k++] = buffer[i++];
        } else {
            arr[k++] = buffer[j++];
        }
        swaps++;  // each write-back counts as a move
    }

    while (i <= mid) {
        arr[k++] = buffer[i++];
        swaps++;
    }

    while (j <= right) {
        arr[k++] = buffer[j++];
        swaps++;
    }
}

static void merge_sort_recursive(std::vector<int>& arr, std::vector<int>& buffer,
                                  int left, int right,
                                  long long& comparisons, long long& swaps) {
    if (right - left + 1 <= INSERTION_THRESHOLD) {
        // Switch to insertion sort for small subarrays
        insertion_sort_range(arr, left, right, comparisons, swaps);
        return;
    }

    int mid = left + (right - left) / 2;
    merge_sort_recursive(arr, buffer, left, mid, comparisons, swaps);
    merge_sort_recursive(arr, buffer, mid + 1, right, comparisons, swaps);
    merge(arr, buffer, left, mid, right, comparisons, swaps);
}

SortResult merge_sort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "merge_sort";
    result.extra_metric_name = "buffer_size";

    int n = (int)arr.size();
    if (n <= 1) {
        result.time_ms = 0;
        return result;
    }

    // Allocate auxiliary buffer
    std::vector<int> buffer(n);
    result.memory_bytes = n * sizeof(int);
    result.extra_metric = n;

    Timer timer;
    timer.start();

    merge_sort_recursive(arr, buffer, 0, n - 1, result.comparisons, result.swaps);

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    return result;
}
