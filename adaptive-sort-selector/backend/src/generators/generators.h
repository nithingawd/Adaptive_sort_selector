#ifndef GENERATORS_H
#define GENERATORS_H

#include <vector>
#include <string>

// All 10 dataset generators.
// Each accepts n (size) and a seed for reproducibility.
// Returns a vector of integers with the specified distribution.

std::vector<int> gen_random_uniform(int n, int seed);
std::vector<int> gen_nearly_sorted(int n, int seed);
std::vector<int> gen_reverse_sorted(int n, int seed);
std::vector<int> gen_many_duplicates(int n, int seed);
std::vector<int> gen_few_unique(int n, int seed);
std::vector<int> gen_pipe_organ(int n, int seed);
std::vector<int> gen_sorted(int n, int seed);
std::vector<int> gen_small_range(int n, int seed);
std::vector<int> gen_large_range(int n, int seed);
std::vector<int> gen_clustered(int n, int seed);

// Generate dataset by distribution name
std::vector<int> generate_dataset(const std::string& distribution, int n, int seed);

// List of all distribution names
std::vector<std::string> get_all_distributions();

#endif // GENERATORS_H
