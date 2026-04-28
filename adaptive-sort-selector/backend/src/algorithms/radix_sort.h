#ifndef RADIX_SORT_H
#define RADIX_SORT_H

#include "sort_common.h"

// LSD Radix sort operating on 32-bit integers, base 256.
// Four passes over the array (one per byte).
// Uses a 256-bucket counting array per pass.
// Tracks total passes and memory.
SortResult radix_sort(std::vector<int>& arr);

#endif // RADIX_SORT_H
