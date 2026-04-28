#include "heapsort.h"

static void sift_down(std::vector<int>& arr, int n, int i,
                       long long& comparisons, long long& swaps, int& heapify_calls) {
    heapify_calls++;
    int largest = i;
    int left  = 2 * i + 1;
    int right = 2 * i + 2;

    if (left < n) {
        comparisons++;
        if (arr[left] > arr[largest]) {
            largest = left;
        }
    }

    if (right < n) {
        comparisons++;
        if (arr[right] > arr[largest]) {
            largest = right;
        }
    }

    if (largest != i) {
        std::swap(arr[i], arr[largest]);
        swaps++;
        sift_down(arr, n, largest, comparisons, swaps, heapify_calls);
    }
}

SortResult heapsort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "heapsort";
    result.memory_bytes = 0;  // in-place
    result.extra_metric_name = "heapify_calls";

    int n = (int)arr.size();
    if (n <= 1) {
        result.time_ms = 0;
        return result;
    }

    int heapify_calls = 0;

    Timer timer;
    timer.start();

    // Build max heap
    for (int i = n / 2 - 1; i >= 0; i--) {
        sift_down(arr, n, i, result.comparisons, result.swaps, heapify_calls);
    }

    // Extract elements from heap one by one
    for (int i = n - 1; i > 0; i--) {
        std::swap(arr[0], arr[i]);
        result.swaps++;
        sift_down(arr, i, 0, result.comparisons, result.swaps, heapify_calls);
    }

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    result.extra_metric = heapify_calls;
    return result;
}
