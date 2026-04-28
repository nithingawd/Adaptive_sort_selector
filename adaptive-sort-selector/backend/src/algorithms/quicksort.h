#ifndef QUICKSORT_H
#define QUICKSORT_H

#include "sort_common.h"

// Quicksort with median-of-three pivot selection and Hoare partition.
// Tracks comparisons, swaps, and recursion depth.
SortResult quicksort(std::vector<int>& arr);

#endif // QUICKSORT_H
