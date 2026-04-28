#ifndef HEAPSORT_H
#define HEAPSORT_H

#include "sort_common.h"

// In-place binary heap sort. Always O(n log n), zero extra memory.
// Tracks comparisons, swaps, and heapify calls.
SortResult heapsort(std::vector<int>& arr);

#endif // HEAPSORT_H
