#ifndef INSERTION_SORT_H
#define INSERTION_SORT_H

#include "sort_common.h"

// Standard O(n^2) insertion sort.
// Optimal for small n (<~50) and nearly-sorted arrays.
// Tracks comparisons and shifts separately.
SortResult insertion_sort(std::vector<int>& arr);

// Internal helper used by merge_sort for small subarrays
void insertion_sort_range(std::vector<int>& arr, int left, int right,
                          long long& comparisons, long long& swaps);

#endif // INSERTION_SORT_H
