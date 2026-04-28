#include "quicksort.h"

// Median-of-three: pick median of arr[left], arr[mid], arr[right]
// and move it to arr[left] as the pivot
static void median_of_three(std::vector<int>& arr, int left, int right,
                             long long& comparisons, long long& swaps) {
    int mid = left + (right - left) / 2;

    // Sort the three elements: arr[left], arr[mid], arr[right]
    comparisons++;
    if (arr[mid] < arr[left]) {
        std::swap(arr[left], arr[mid]);
        swaps++;
    }
    comparisons++;
    if (arr[right] < arr[left]) {
        std::swap(arr[left], arr[right]);
        swaps++;
    }
    comparisons++;
    if (arr[right] < arr[mid]) {
        std::swap(arr[mid], arr[right]);
        swaps++;
    }
    // Now arr[left] <= arr[mid] <= arr[right]
    // Place median (arr[mid]) at arr[left] as pivot
    std::swap(arr[left], arr[mid]);
    swaps++;
}

// Hoare partition scheme
static int hoare_partition(std::vector<int>& arr, int left, int right,
                            long long& comparisons, long long& swaps) {
    int pivot = arr[left];
    int i = left - 1;
    int j = right + 1;

    while (true) {
        do {
            i++;
            comparisons++;
        } while (arr[i] < pivot);

        do {
            j--;
            comparisons++;
        } while (arr[j] > pivot);

        if (i >= j) return j;

        std::swap(arr[i], arr[j]);
        swaps++;
    }
}

static void quicksort_recursive(std::vector<int>& arr, int left, int right,
                                  long long& comparisons, long long& swaps,
                                  int depth, int& max_depth) {
    if (left >= right) return;

    if (depth > max_depth) max_depth = depth;

    // Median-of-three pivot selection (only when subarray is large enough)
    if (right - left >= 2) {
        median_of_three(arr, left, right, comparisons, swaps);
    }

    int p = hoare_partition(arr, left, right, comparisons, swaps);
    quicksort_recursive(arr, left, p, comparisons, swaps, depth + 1, max_depth);
    quicksort_recursive(arr, p + 1, right, comparisons, swaps, depth + 1, max_depth);
}

SortResult quicksort(std::vector<int>& arr) {
    SortResult result;
    result.algorithm_name = "quicksort";
    result.memory_bytes = 0;  // in-place (stack frames not counted)
    result.extra_metric_name = "max_recursion_depth";

    int n = (int)arr.size();
    if (n <= 1) {
        result.time_ms = 0;
        return result;
    }

    int max_depth = 0;

    Timer timer;
    timer.start();

    quicksort_recursive(arr, 0, n - 1, result.comparisons, result.swaps, 1, max_depth);

    timer.stop();
    result.time_ms = timer.elapsed_ms();
    result.extra_metric = max_depth;
    return result;
}
