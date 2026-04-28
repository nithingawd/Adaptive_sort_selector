#ifndef SORT_COMMON_H
#define SORT_COMMON_H

#include <vector>
#include <string>
#include <chrono>
#include <algorithm>

// Unified result structure returned by every sorting algorithm
struct SortResult {
    long long   comparisons;
    long long   swaps;          // or shifts, depending on the algorithm
    double      time_ms;
    size_t      memory_bytes;
    std::string algorithm_name;
    bool        applicable;     // false if counting_sort declines the input
    int         extra_metric;   // algorithm-specific: recursion depth, heapify calls, radix passes, etc.
    std::string extra_metric_name;

    SortResult()
        : comparisons(0), swaps(0), time_ms(0.0), memory_bytes(0),
          algorithm_name(""), applicable(true), extra_metric(0), extra_metric_name("") {}
};

// High-resolution timer helper
class Timer {
public:
    void start() { t_start = std::chrono::high_resolution_clock::now(); }
    void stop()  { t_end   = std::chrono::high_resolution_clock::now(); }
    double elapsed_ms() const {
        auto ns = std::chrono::duration_cast<std::chrono::nanoseconds>(t_end - t_start).count();
        return ns / 1e6;
    }
    double elapsed_us() const {
        auto ns = std::chrono::duration_cast<std::chrono::nanoseconds>(t_end - t_start).count();
        return ns / 1e3;
    }
private:
    std::chrono::high_resolution_clock::time_point t_start, t_end;
};

#endif // SORT_COMMON_H
