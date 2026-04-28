#ifndef MERGE_SORT_H
#define MERGE_SORT_H

#include "sort_common.h"

// Recursive top-down merge sort with auxiliary buffer.
// Switches to insertion sort for subarrays below size 16.
// Tracks buffer allocation as memory overhead.
SortResult merge_sort(std::vector<int>& arr);

#endif // MERGE_SORT_H
