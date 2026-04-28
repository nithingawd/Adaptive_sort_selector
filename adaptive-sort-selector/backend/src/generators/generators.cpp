#include "generators.h"
#include <random>
#include <algorithm>
#include <cmath>
#include <numeric>

std::vector<std::string> get_all_distributions() {
    return {
        "random_uniform", "nearly_sorted", "reverse_sorted",
        "many_duplicates", "few_unique", "pipe_organ",
        "sorted", "small_range", "large_range", "clustered"
    };
}

// Distribution 1: Random uniform — values in [1, n]
std::vector<int> gen_random_uniform(int n, int seed) {
    std::mt19937 rng(seed);
    std::uniform_int_distribution<int> dist(1, n);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) {
        arr[i] = dist(rng);
    }
    return arr;
}

// Distribution 2: Nearly sorted — sorted then swap 5% random pairs
std::vector<int> gen_nearly_sorted(int n, int seed) {
    std::mt19937 rng(seed);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) arr[i] = i + 1;

    int swaps = std::max(1, (int)std::floor(0.05 * n));
    std::uniform_int_distribution<int> idx_dist(0, n - 1);
    for (int i = 0; i < swaps; i++) {
        int a = idx_dist(rng);
        int b = idx_dist(rng);
        std::swap(arr[a], arr[b]);
    }
    return arr;
}

// Distribution 3: Reverse sorted — descending sequence
std::vector<int> gen_reverse_sorted(int n, int seed) {
    (void)seed;  // deterministic
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) arr[i] = n - i;
    return arr;
}

// Distribution 4: Many duplicates — values in [1, n/10]
std::vector<int> gen_many_duplicates(int n, int seed) {
    std::mt19937 rng(seed);
    int max_val = std::max(1, n / 10);
    std::uniform_int_distribution<int> dist(1, max_val);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) {
        arr[i] = dist(rng);
    }
    return arr;
}

// Distribution 5: Few unique values — only 5 distinct integers
std::vector<int> gen_few_unique(int n, int seed) {
    std::mt19937 rng(seed);
    int values[5] = {10, 50, 100, 500, 1000};
    std::uniform_int_distribution<int> dist(0, 4);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) {
        arr[i] = values[dist(rng)];
    }
    return arr;
}

// Distribution 6: Pipe organ — first half ascending, second half descending
std::vector<int> gen_pipe_organ(int n, int seed) {
    (void)seed;  // deterministic
    std::vector<int> arr(n);
    int mid = n / 2;
    for (int i = 0; i < mid; i++) arr[i] = i + 1;
    for (int i = mid; i < n; i++) arr[i] = n - i;
    return arr;
}

// Distribution 7: Sorted — already fully sorted
std::vector<int> gen_sorted(int n, int seed) {
    (void)seed;  // deterministic
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) arr[i] = i + 1;
    return arr;
}

// Distribution 8: Small range integers — values in [1, 100]
std::vector<int> gen_small_range(int n, int seed) {
    std::mt19937 rng(seed);
    std::uniform_int_distribution<int> dist(1, 100);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) {
        arr[i] = dist(rng);
    }
    return arr;
}

// Distribution 9: Large range integers — values in [1, 10^9]
std::vector<int> gen_large_range(int n, int seed) {
    std::mt19937 rng(seed);
    std::uniform_int_distribution<int> dist(1, 1000000000);
    std::vector<int> arr(n);
    for (int i = 0; i < n; i++) {
        arr[i] = dist(rng);
    }
    return arr;
}

// Distribution 10: Clustered — k clusters of nearby values with Gaussian noise
std::vector<int> gen_clustered(int n, int seed) {
    std::mt19937 rng(seed);
    int k = 5;  // number of clusters

    // Generate k center values spread across [1, n]
    std::uniform_int_distribution<int> center_dist(1, n);
    std::vector<int> centers(k);
    for (int i = 0; i < k; i++) {
        centers[i] = center_dist(rng);
    }

    // Standard deviation for each cluster
    double stddev = std::max(1.0, n / (10.0 * k));

    std::uniform_int_distribution<int> cluster_dist(0, k - 1);
    std::vector<int> arr(n);

    for (int i = 0; i < n; i++) {
        int c = cluster_dist(rng);
        std::normal_distribution<double> noise(0, stddev);
        int val = centers[c] + (int)noise(rng);
        arr[i] = std::max(1, val);  // keep positive
    }
    return arr;
}

// Dispatch by distribution name
std::vector<int> generate_dataset(const std::string& distribution, int n, int seed) {
    if (distribution == "random_uniform")  return gen_random_uniform(n, seed);
    if (distribution == "nearly_sorted")   return gen_nearly_sorted(n, seed);
    if (distribution == "reverse_sorted")  return gen_reverse_sorted(n, seed);
    if (distribution == "many_duplicates") return gen_many_duplicates(n, seed);
    if (distribution == "few_unique")      return gen_few_unique(n, seed);
    if (distribution == "pipe_organ")      return gen_pipe_organ(n, seed);
    if (distribution == "sorted")          return gen_sorted(n, seed);
    if (distribution == "small_range")     return gen_small_range(n, seed);
    if (distribution == "large_range")     return gen_large_range(n, seed);
    if (distribution == "clustered")       return gen_clustered(n, seed);

    // Unknown distribution — return empty
    return {};
}
