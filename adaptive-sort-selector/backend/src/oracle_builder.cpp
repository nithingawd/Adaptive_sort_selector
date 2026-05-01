// Oracle Builder — Runs full experiments across all distributions and sizes,
// generates oracle_results.json for ML training.
// This program runs all 6 algorithms on all 10 distributions at multiple sizes,
// determines the fastest (oracle) algorithm for each, and exports labeled data.

#include <iostream>
#include <fstream>
#include <iomanip>
#include <vector>
#include <string>
#include <map>
#include <chrono>
#include <sstream>

#include "algorithms/insertion_sort.h"
#include "algorithms/merge_sort.h"
#include "algorithms/quicksort.h"
#include "algorithms/heapsort.h"
#include "algorithms/counting_sort.h"
#include "algorithms/radix_sort.h"
#include "generators/generators.h"
#include "features/features.h"
#include "benchmarks/benchmark.h"
#include "selectors/rule_selector.h"

// Simple JSON output helpers (avoids nlohmann dependency for this standalone tool)
static std::string escape_json(const std::string& s) {
    std::string result;
    for (char c : s) {
        if (c == '"') result += "\\\"";
        else if (c == '\\') result += "\\\\";
        else result += c;
    }
    return result;
}

int main(int argc, char* argv[]) {
    // Configuration
    std::vector<int> sizes = {500, 1000, 5000, 10000, 50000, 100000};
    int num_runs = 5;
    int base_seed = 42;
    std::string output_path = "backend/data/oracle_results.json";

    // Parse optional args
    if (argc > 1) {
        output_path = argv[1];
    }
    if (argc > 2) {
        num_runs = std::atoi(argv[2]);
    }

    // Add 500000 only if user explicitly requests it (slow)
    bool include_large = false;
    for (int i = 1; i < argc; i++) {
        if (std::string(argv[i]) == "--large") {
            include_large = true;
        }
    }
    if (include_large) {
        sizes.push_back(500000);
    }

    auto distributions = get_all_distributions();
    auto algorithms = get_all_algorithms();

    int total_experiments = (int)(distributions.size() * sizes.size());
    int completed = 0;

    std::cout << "========================================" << std::endl;
    std::cout << "  Oracle Builder" << std::endl;
    std::cout << "  Distributions: " << distributions.size() << std::endl;
    std::cout << "  Sizes: ";
    for (int s : sizes) std::cout << s << " ";
    std::cout << std::endl;
    std::cout << "  Runs per algorithm: " << num_runs << std::endl;
    std::cout << "  Total experiments: " << total_experiments << std::endl;
    std::cout << "  Output: " << output_path << std::endl;
    std::cout << "========================================\n" << std::endl;

    auto total_start = std::chrono::high_resolution_clock::now();

    // Collect all results
    std::ostringstream json_entries;
    bool first_entry = true;

    // Track oracle distribution
    std::map<std::string, int> oracle_wins;
    for (const auto& algo : algorithms) oracle_wins[algo] = 0;

    // Track rule-based accuracy
    int rule_correct = 0;

    for (const auto& dist : distributions) {
        for (int n : sizes) {
            completed++;

            std::cout << "[" << completed << "/" << total_experiments << "] "
                      << dist << " n=" << n << " ... " << std::flush;

            auto exp_start = std::chrono::high_resolution_clock::now();

            // Generate dataset
            std::vector<int> data = generate_dataset(dist, n, base_seed);

            // Run full benchmark
            FullBenchmarkResult fbr = run_full_benchmark(data, dist, base_seed, num_runs);

            // Get rule-based prediction
            SelectorResult rule_pred = rule_based_select(
                fbr.features.n, fbr.features.sortedness, fbr.features.cardinality_ratio);

            if (rule_pred.prediction == fbr.oracle_algorithm) {
                rule_correct++;
            }

            oracle_wins[fbr.oracle_algorithm]++;

            // Build JSON entry
            if (!first_entry) json_entries << ",\n";
            first_entry = false;

            json_entries << "    {\n";
            json_entries << "      \"distribution\": \"" << escape_json(dist) << "\",\n";
            json_entries << "      \"n\": " << n << ",\n";
            json_entries << "      \"seed\": " << base_seed << ",\n";
            json_entries << "      \"features\": {\n";
            json_entries << "        \"n\": " << fbr.features.n << ",\n";
            json_entries << "        \"sortedness\": " << std::fixed << std::setprecision(6) << fbr.features.sortedness << ",\n";
            json_entries << "        \"cardinality_ratio\": " << std::fixed << std::setprecision(6) << fbr.features.cardinality_ratio << "\n";
            json_entries << "      },\n";
            json_entries << "      \"feature_extraction_time_us\": " << std::fixed << std::setprecision(2) << fbr.features.extraction_time_us << ",\n";
            json_entries << "      \"oracle_algorithm\": \"" << escape_json(fbr.oracle_algorithm) << "\",\n";
            json_entries << "      \"oracle_time_ms\": " << std::fixed << std::setprecision(4) << fbr.oracle_time_ms << ",\n";
            json_entries << "      \"rule_prediction\": \"" << escape_json(rule_pred.prediction) << "\",\n";
            json_entries << "      \"rule_correct\": " << (rule_pred.prediction == fbr.oracle_algorithm ? "true" : "false") << ",\n";
            json_entries << "      \"algorithm_times\": {\n";

            bool first_algo = true;
            for (const auto& pair : fbr.results) {
                if (!first_algo) json_entries << ",\n";
                first_algo = false;

                const auto& br = pair.second;
                json_entries << "        \"" << escape_json(pair.first) << "\": {\n";
                json_entries << "          \"time_ms\": " << std::fixed << std::setprecision(4) << br.median_result.time_ms << ",\n";
                json_entries << "          \"comparisons\": " << br.median_result.comparisons << ",\n";
                json_entries << "          \"swaps\": " << br.median_result.swaps << ",\n";
                json_entries << "          \"memory_bytes\": " << br.median_result.memory_bytes << ",\n";
                json_entries << "          \"applicable\": " << (br.median_result.applicable ? "true" : "false") << "\n";
                json_entries << "        }";
            }
            json_entries << "\n      }\n";
            json_entries << "    }";

            auto exp_end = std::chrono::high_resolution_clock::now();
            double exp_time = std::chrono::duration_cast<std::chrono::milliseconds>(exp_end - exp_start).count() / 1000.0;

            std::cout << "oracle=" << fbr.oracle_algorithm
                      << " (" << std::fixed << std::setprecision(1) << exp_time << "s)" << std::endl;
        }
    }

    // Write JSON file
    std::ofstream outfile(output_path);
    if (!outfile.is_open()) {
        std::cerr << "ERROR: Cannot open output file: " << output_path << std::endl;
        return 1;
    }

    outfile << "{\n";
    outfile << "  \"metadata\": {\n";
    outfile << "    \"num_experiments\": " << total_experiments << ",\n";
    outfile << "    \"num_runs_per_algo\": " << num_runs << ",\n";
    outfile << "    \"base_seed\": " << base_seed << ",\n";
    outfile << "    \"sizes\": [";
    for (size_t i = 0; i < sizes.size(); i++) {
        if (i > 0) outfile << ", ";
        outfile << sizes[i];
    }
    outfile << "],\n";
    outfile << "    \"distributions\": [";
    for (size_t i = 0; i < distributions.size(); i++) {
        if (i > 0) outfile << ", ";
        outfile << "\"" << escape_json(distributions[i]) << "\"";
    }
    outfile << "],\n";
    outfile << "    \"rule_based_accuracy\": " << std::fixed << std::setprecision(4)
            << (double)rule_correct / total_experiments << ",\n";
    outfile << "    \"oracle_distribution\": {\n";
    bool first_win = true;
    for (const auto& pair : oracle_wins) {
        if (!first_win) outfile << ",\n";
        first_win = false;
        outfile << "      \"" << escape_json(pair.first) << "\": " << pair.second;
    }
    outfile << "\n    }\n";
    outfile << "  },\n";
    outfile << "  \"results\": [\n";
    outfile << json_entries.str() << "\n";
    outfile << "  ]\n";
    outfile << "}\n";

    outfile.close();

    auto total_end = std::chrono::high_resolution_clock::now();
    double total_time = std::chrono::duration_cast<std::chrono::milliseconds>(total_end - total_start).count() / 1000.0;

    // Print summary
    std::cout << "\n========================================" << std::endl;
    std::cout << "  Oracle Builder Complete" << std::endl;
    std::cout << "  Total time: " << std::fixed << std::setprecision(1) << total_time << "s" << std::endl;
    std::cout << "  Results saved to: " << output_path << std::endl;
    std::cout << "\n  Rule-based accuracy: " << std::fixed << std::setprecision(1)
              << (100.0 * rule_correct / total_experiments) << "% ("
              << rule_correct << "/" << total_experiments << ")" << std::endl;
    std::cout << "\n  Oracle distribution:" << std::endl;
    for (const auto& pair : oracle_wins) {
        if (pair.second > 0) {
            std::cout << "    " << std::setw(16) << std::left << pair.first
                      << " " << pair.second << " wins ("
                      << std::fixed << std::setprecision(1)
                      << (100.0 * pair.second / total_experiments) << "%)" << std::endl;
        }
    }
    std::cout << "========================================" << std::endl;

    return 0;
}
