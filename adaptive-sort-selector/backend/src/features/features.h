#ifndef FEATURES_H
#define FEATURES_H

#include <vector>
#include <string>

// Feature vector extracted from an input array before sorting
struct FeatureVector {
    int    n;                  // array size
    double sortedness;         // fraction of sampled adjacent pairs in order [0, 1]
    double cardinality_ratio;  // fraction of unique values in sample [0, 1]
    double extraction_time_us; // microseconds taken to compute features
};

// Compute all three features in O(n) time with a single pass.
// Measures its own overhead.
FeatureVector extract_features(const std::vector<int>& arr);

// Individual feature functions (for testing)
double compute_sortedness(const std::vector<int>& arr);
double compute_cardinality_ratio(const std::vector<int>& arr);

#endif // FEATURES_H
