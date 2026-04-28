#ifndef COUNTING_SORT_H
#define COUNTING_SORT_H

#include "sort_common.h"

// Counting sort for bounded integer ranges.
// Returns applicable=false when range > 10*n to avoid huge allocations.
// Tracks memory as O(n + range).
SortResult counting_sort(std::vector<int>& arr);

#endif // COUNTING_SORT_H
