// API Server — HTTP REST server for the Adaptive Sort Selector
// Uses cpp-httplib (header-only) for HTTP, nlohmann/json for JSON serialization.
// All endpoints use relative paths for data/model files.

// Must define _WIN32_WINNT to Windows 10 BEFORE any includes (httplib requires it)
#ifdef _WIN32
#ifdef _WIN32_WINNT
#undef _WIN32_WINNT
#endif
#define _WIN32_WINNT 0x0A00
#endif

#include <iostream>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
#include <map>
#include <mutex>
#include <chrono>
#include <iomanip>
#include <cstdlib>
#include <algorithm>

#include <nlohmann/json.hpp>
#include <httplib.h>

#include "algorithms/sort_common.h"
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
#include "selectors/ml_selector.h"

using json = nlohmann::json;

// Global state
static std::mutex g_mutex;
static MLSelector g_ml_selector;
static std::map<std::string, std::vector<int>> g_datasets;  // key -> dataset
static int g_dataset_counter = 0;

// Helper: convert SortResult to JSON
static json sort_result_to_json(const SortResult& sr) {
    return {
        {"algorithm_name", sr.algorithm_name},
        {"time_ms", sr.time_ms},
        {"comparisons", sr.comparisons},
        {"swaps", sr.swaps},
        {"memory_bytes", sr.memory_bytes},
        {"applicable", sr.applicable},
        {"extra_metric_name", sr.extra_metric_name},
        {"extra_metric", sr.extra_metric}
    };
}

// Helper: convert FeatureVector to JSON
static json features_to_json(const FeatureVector& fv) {
    return {
        {"n", fv.n},
        {"sortedness", fv.sortedness},
        {"cardinality_ratio", fv.cardinality_ratio},
        {"extraction_time_us", fv.extraction_time_us}
    };
}

// Helper: convert BenchmarkResult to JSON
static json benchmark_result_to_json(const BenchmarkResult& br) {
    json runs = json::array();
    for (const auto& sr : br.all_runs) {
        runs.push_back(sort_result_to_json(sr));
    }
    return {
        {"median", sort_result_to_json(br.median_result)},
        {"all_runs", runs}
    };
}

// Helper: convert FullBenchmarkResult to JSON
static json full_benchmark_to_json(const FullBenchmarkResult& fbr) {
    json algo_results = json::object();
    for (const auto& pair : fbr.results) {
        algo_results[pair.first] = benchmark_result_to_json(pair.second);
    }

    return {
        {"distribution", fbr.distribution},
        {"n", fbr.n},
        {"seed", fbr.seed},
        {"features", features_to_json(fbr.features)},
        {"algorithm_results", algo_results},
        {"oracle_algorithm", fbr.oracle_algorithm},
        {"oracle_time_ms", fbr.oracle_time_ms}
    };
}

// Load oracle results from disk
static json load_oracle_results(const std::string& path) {
    std::ifstream file(path);
    if (!file.is_open()) {
        return json::object();
    }
    json data;
    try {
        file >> data;
    } catch (...) {
        return json::object();
    }
    return data;
}

int main(int argc, char* argv[]) {
    int port = 8080;
    std::string model_path = "backend/models/decision_tree.json";
    std::string oracle_path = "backend/data/oracle_results.json";

    // Parse optional args
    for (int i = 1; i < argc; i++) {
        std::string arg = argv[i];
        if (arg == "--port" && i + 1 < argc) {
            port = std::atoi(argv[++i]);
        } else if (arg == "--model" && i + 1 < argc) {
            model_path = argv[++i];
        } else if (arg == "--oracle" && i + 1 < argc) {
            oracle_path = argv[++i];
        }
    }

    // Load ML model
    if (g_ml_selector.load_model(model_path)) {
        std::cout << "ML model loaded from: " << model_path << std::endl;
    } else {
        std::cout << "WARNING: ML model not loaded (predictions will use fallback)" << std::endl;
    }

    httplib::Server svr;

    // ------- CORS middleware -------
    svr.set_pre_routing_handler([](const httplib::Request& req, httplib::Response& res) -> httplib::Server::HandlerResponse {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization");

        if (req.method == "OPTIONS") {
            res.status = 204;
            return httplib::Server::HandlerResponse::Handled;
        }
        return httplib::Server::HandlerResponse::Unhandled;
    });

    // ======= ENDPOINT: Health Check =======
    svr.Get("/api/health", [&](const httplib::Request&, httplib::Response& res) {
        json response = {
            {"status", "ok"},
            {"ml_model_loaded", g_ml_selector.is_loaded()},
            {"algorithms", get_all_algorithms()},
            {"distributions", get_all_distributions()},
            {"stored_datasets", g_datasets.size()}
        };
        res.set_content(response.dump(2), "application/json");
    });

    // ======= ENDPOINT: Generate Dataset =======
    svr.Post("/api/generate", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);

            std::string distribution = body.value("distribution", "random_uniform");
            int n = body.value("n", 1000);
            int seed = body.value("seed", 42);
            bool store = body.value("store", true);

            // Validate
            if (n < 1 || n > 1000000) {
                res.status = 400;
                res.set_content(json({{"error", "n must be between 1 and 1,000,000"}}).dump(), "application/json");
                return;
            }

            // Generate
            auto data = generate_dataset(distribution, n, seed);

            // Extract features
            auto features = extract_features(data);

            // Store dataset if requested
            std::string dataset_id = "";
            if (store) {
                std::lock_guard<std::mutex> lock(g_mutex);
                g_dataset_counter++;
                dataset_id = "ds_" + std::to_string(g_dataset_counter);
                g_datasets[dataset_id] = data;
            }

            // Build preview (first 100 + last 20 elements)
            json preview = json::array();
            int preview_count = std::min((int)data.size(), 100);
            for (int i = 0; i < preview_count; i++) preview.push_back(data[i]);

            json response = {
                {"dataset_id", dataset_id},
                {"distribution", distribution},
                {"n", n},
                {"seed", seed},
                {"features", features_to_json(features)},
                {"preview", preview},
                {"preview_count", preview_count}
            };

            res.set_content(response.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(json({{"error", std::string("Invalid request: ") + e.what()}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: Benchmark =======
    svr.Post("/api/benchmark", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);

            // Get the dataset (either by ID or by generating inline)
            std::vector<int> data;
            std::string distribution = "custom";
            int seed = 42;

            if (body.contains("dataset_id")) {
                std::string id = body["dataset_id"];
                std::lock_guard<std::mutex> lock(g_mutex);
                if (g_datasets.find(id) == g_datasets.end()) {
                    res.status = 404;
                    res.set_content(json({{"error", "Dataset not found: " + id}}).dump(), "application/json");
                    return;
                }
                data = g_datasets[id];
            } else {
                distribution = body.value("distribution", "random_uniform");
                int n = body.value("n", 1000);
                seed = body.value("seed", 42);
                data = generate_dataset(distribution, n, seed);
            }

            // Which algorithms to run?
            std::vector<std::string> algorithms;
            if (body.contains("algorithms")) {
                algorithms = body["algorithms"].get<std::vector<std::string>>();
            } else {
                algorithms = get_all_algorithms();
            }

            int num_runs = body.value("num_runs", 5);

            // Run benchmark
            auto results = run_selected_benchmark(data, algorithms, num_runs);

            // Find oracle
            double best_time = 1e18;
            std::string oracle_algo = "none";
            for (const auto& pair : results) {
                if (pair.second.median_result.applicable &&
                    pair.second.median_result.time_ms < best_time) {
                    best_time = pair.second.median_result.time_ms;
                    oracle_algo = pair.first;
                }
            }

            // Features
            auto features = extract_features(data);

            // Build response
            json algo_results = json::object();
            for (const auto& pair : results) {
                algo_results[pair.first] = benchmark_result_to_json(pair.second);
            }

            json response = {
                {"distribution", distribution},
                {"n", (int)data.size()},
                {"seed", seed},
                {"features", features_to_json(features)},
                {"algorithm_results", algo_results},
                {"oracle_algorithm", oracle_algo},
                {"oracle_time_ms", best_time},
                {"num_runs", num_runs}
            };

            res.set_content(response.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(json({{"error", std::string("Benchmark error: ") + e.what()}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: Predict =======
    svr.Post("/api/predict", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);

            // Get the dataset
            std::vector<int> data;
            std::string distribution = "custom";

            if (body.contains("dataset_id")) {
                std::string id = body["dataset_id"];
                std::lock_guard<std::mutex> lock(g_mutex);
                if (g_datasets.find(id) == g_datasets.end()) {
                    res.status = 404;
                    res.set_content(json({{"error", "Dataset not found: " + id}}).dump(), "application/json");
                    return;
                }
                data = g_datasets[id];
            } else {
                distribution = body.value("distribution", "random_uniform");
                int n = body.value("n", 1000);
                int seed = body.value("seed", 42);
                data = generate_dataset(distribution, n, seed);
            }

            // Extract features
            auto features = extract_features(data);

            // Get predictions from both selectors
            auto rule_result = rule_based_select(features.n, features.sortedness, features.cardinality_ratio);
            auto ml_result = g_ml_selector.predict(features.n, features.sortedness, features.cardinality_ratio);

            json response = {
                {"distribution", distribution},
                {"n", (int)data.size()},
                {"features", features_to_json(features)},
                {"rule_selector", {
                    {"prediction", rule_result.prediction},
                    {"prediction_time_us", rule_result.prediction_time_us}
                }},
                {"ml_selector", {
                    {"prediction", ml_result.prediction},
                    {"prediction_time_us", ml_result.prediction_time_us},
                    {"model_loaded", g_ml_selector.is_loaded()}
                }}
            };

            res.set_content(response.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(json({{"error", std::string("Predict error: ") + e.what()}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: Full Experiment =======
    svr.Post("/api/experiment/full", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);

            // Parse parameters
            std::vector<std::string> distributions;
            if (body.contains("distributions")) {
                distributions = body["distributions"].get<std::vector<std::string>>();
            } else {
                distributions = get_all_distributions();
            }

            std::vector<int> sizes;
            if (body.contains("sizes")) {
                sizes = body["sizes"].get<std::vector<int>>();
            } else {
                sizes = {500, 1000, 5000, 10000, 50000};
            }

            int num_runs = body.value("num_runs", 5);
            int seed = body.value("seed", 42);

            // Run experiments
            json results = json::array();
            int total = (int)(distributions.size() * sizes.size());
            int completed = 0;

            // Track oracle distribution and selector accuracy
            std::map<std::string, int> oracle_wins;
            int rule_correct = 0;
            int ml_correct = 0;

            for (const auto& dist : distributions) {
                for (int n : sizes) {
                    completed++;
                    std::cout << "[" << completed << "/" << total << "] "
                              << dist << " n=" << n << " ... " << std::flush;

                    auto data = generate_dataset(dist, n, seed);
                    FullBenchmarkResult fbr = run_full_benchmark(data, dist, seed, num_runs);

                    // Get selector predictions
                    auto rule_pred = rule_based_select(fbr.features.n, fbr.features.sortedness,
                                                       fbr.features.cardinality_ratio);
                    auto ml_pred = g_ml_selector.predict(fbr.features.n, fbr.features.sortedness,
                                                          fbr.features.cardinality_ratio);

                    oracle_wins[fbr.oracle_algorithm]++;
                    if (rule_pred.prediction == fbr.oracle_algorithm) rule_correct++;
                    if (ml_pred.prediction == fbr.oracle_algorithm) ml_correct++;

                    // Get the time of each selector's chosen algorithm
                    double rule_time = fbr.results.count(rule_pred.prediction) ?
                        fbr.results[rule_pred.prediction].median_result.time_ms : -1;
                    double ml_time = fbr.results.count(ml_pred.prediction) ?
                        fbr.results[ml_pred.prediction].median_result.time_ms : -1;

                    json entry = full_benchmark_to_json(fbr);
                    entry["rule_prediction"] = rule_pred.prediction;
                    entry["rule_correct"] = (rule_pred.prediction == fbr.oracle_algorithm);
                    entry["rule_prediction_time_us"] = rule_pred.prediction_time_us;
                    entry["rule_chosen_sort_time_ms"] = rule_time;
                    entry["ml_prediction"] = ml_pred.prediction;
                    entry["ml_correct"] = (ml_pred.prediction == fbr.oracle_algorithm);
                    entry["ml_prediction_time_us"] = ml_pred.prediction_time_us;
                    entry["ml_chosen_sort_time_ms"] = ml_time;

                    results.push_back(entry);

                    std::cout << "oracle=" << fbr.oracle_algorithm << std::endl;
                }
            }

            // Build summary
            json oracle_dist = json::object();
            for (const auto& pair : oracle_wins) {
                oracle_dist[pair.first] = pair.second;
            }

            json response = {
                {"metadata", {
                    {"total_experiments", total},
                    {"num_runs_per_algo", num_runs},
                    {"seed", seed},
                    {"distributions", distributions},
                    {"sizes", sizes},
                    {"rule_accuracy", (double)rule_correct / total},
                    {"ml_accuracy", (double)ml_correct / total},
                    {"oracle_distribution", oracle_dist}
                }},
                {"results", results}
            };

            res.set_content(response.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(json({{"error", std::string("Experiment error: ") + e.what()}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: Results Summary (from oracle_results.json) =======
    svr.Get("/api/results/summary", [&](const httplib::Request&, httplib::Response& res) {
        json oracle_data = load_oracle_results(oracle_path);
        if (oracle_data.empty()) {
            res.status = 404;
            res.set_content(json({{"error", "No oracle results found. Run the oracle builder first."}}).dump(), "application/json");
            return;
        }
        res.set_content(oracle_data.dump(), "application/json");
    });

    // ======= ENDPOINT: Upload custom array =======
    svr.Post("/api/upload", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);

            if (!body.contains("data") || !body["data"].is_array()) {
                res.status = 400;
                res.set_content(json({{"error", "Request must contain a 'data' array of integers"}}).dump(), "application/json");
                return;
            }

            std::vector<int> data = body["data"].get<std::vector<int>>();

            if (data.empty()) {
                res.status = 400;
                res.set_content(json({{"error", "Array must not be empty"}}).dump(), "application/json");
                return;
            }

            if (data.size() > 1000000) {
                res.status = 400;
                res.set_content(json({{"error", "Array too large (max 1,000,000 elements)"}}).dump(), "application/json");
                return;
            }

            // Extract features
            auto features = extract_features(data);

            // Store dataset
            std::string dataset_id;
            {
                std::lock_guard<std::mutex> lock(g_mutex);
                g_dataset_counter++;
                dataset_id = "ds_" + std::to_string(g_dataset_counter);
                g_datasets[dataset_id] = data;
            }

            // Build preview (first 100 elements)
            json preview = json::array();
            int preview_count = std::min((int)data.size(), 100);
            for (int i = 0; i < preview_count; i++) preview.push_back(data[i]);

            json response = {
                {"dataset_id", dataset_id},
                {"distribution", "custom"},
                {"n", (int)data.size()},
                {"seed", -1},
                {"features", features_to_json(features)},
                {"preview", preview},
                {"preview_count", preview_count}
            };

            res.set_content(response.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(json({{"error", std::string("Upload error: ") + e.what()}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: List stored datasets =======
    svr.Get("/api/datasets", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(g_mutex);
        json list = json::array();
        for (const auto& pair : g_datasets) {
            list.push_back({
                {"id", pair.first},
                {"size", pair.second.size()}
            });
        }
        json response = {
            {"count", g_datasets.size()},
            {"datasets", list}
        };
        res.set_content(response.dump(), "application/json");
    });

    // ======= ENDPOINT: Delete stored dataset =======
    svr.Delete("/api/datasets/(.*)", [&](const httplib::Request& req, httplib::Response& res) {
        std::string id = req.matches[1];
        std::lock_guard<std::mutex> lock(g_mutex);
        if (g_datasets.erase(id)) {
            res.set_content(json({{"deleted", id}}).dump(), "application/json");
        } else {
            res.status = 404;
            res.set_content(json({{"error", "Dataset not found: " + id}}).dump(), "application/json");
        }
    });

    // ======= ENDPOINT: Model info =======
    svr.Get("/api/model/info", [&](const httplib::Request&, httplib::Response& res) {
        // Read model metadata
        std::ifstream file(model_path);
        if (!file.is_open()) {
            res.status = 404;
            res.set_content(json({{"error", "Model file not found"}}).dump(), "application/json");
            return;
        }
        json model_data;
        try {
            file >> model_data;
            json response = {
                {"loaded", g_ml_selector.is_loaded()},
                {"model_path", model_path},
                {"metadata", model_data.value("metadata", json::object())}
            };
            res.set_content(response.dump(2), "application/json");
        } catch (...) {
            res.status = 500;
            res.set_content(json({{"error", "Failed to parse model file"}}).dump(), "application/json");
        }
    });

    // Start server
    std::cout << "\n========================================" << std::endl;
    std::cout << "  Adaptive Sort Selector API Server" << std::endl;
    std::cout << "  Port: " << port << std::endl;
    std::cout << "  Endpoints:" << std::endl;
    std::cout << "    GET  /api/health" << std::endl;
    std::cout << "    POST /api/generate" << std::endl;
    std::cout << "    POST /api/upload" << std::endl;
    std::cout << "    POST /api/benchmark" << std::endl;
    std::cout << "    POST /api/predict" << std::endl;
    std::cout << "    POST /api/experiment/full" << std::endl;
    std::cout << "    GET  /api/results/summary" << std::endl;
    std::cout << "    GET  /api/datasets" << std::endl;
    std::cout << "    GET  /api/model/info" << std::endl;
    std::cout << "========================================\n" << std::endl;

    svr.listen("0.0.0.0", port);

    return 0;
}
