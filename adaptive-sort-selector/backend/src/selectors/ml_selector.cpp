#include "ml_selector.h"
#include "algorithms/sort_common.h"
#include <fstream>
#include <sstream>
#include <iostream>

// Minimal JSON parser for the decision tree model
// Expected JSON format:
// {
//   "nodes": [
//     { "is_leaf": false, "feature_index": 0, "threshold": 64.5,
//       "left_child": 1, "right_child": 2 },
//     { "is_leaf": true, "class_label": "insertion_sort" },
//     ...
//   ],
//   "classes": ["insertion_sort", "merge_sort", ...]
// }

// Simple JSON value extraction helpers (avoids nlohmann dependency for this small file)
static std::string extract_string(const std::string& json, const std::string& key) {
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return "";
    pos = json.find(":", pos);
    if (pos == std::string::npos) return "";
    pos = json.find("\"", pos + 1);
    if (pos == std::string::npos) return "";
    size_t end = json.find("\"", pos + 1);
    return json.substr(pos + 1, end - pos - 1);
}

static double extract_double(const std::string& json, const std::string& key) {
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return 0;
    pos = json.find(":", pos);
    if (pos == std::string::npos) return 0;
    pos++;
    while (pos < json.size() && (json[pos] == ' ' || json[pos] == '\t')) pos++;
    return std::stod(json.substr(pos));
}

static int extract_int(const std::string& json, const std::string& key) {
    return (int)extract_double(json, key);
}

static bool extract_bool(const std::string& json, const std::string& key) {
    std::string search = "\"" + key + "\"";
    size_t pos = json.find(search);
    if (pos == std::string::npos) return false;
    pos = json.find(":", pos);
    if (pos == std::string::npos) return false;
    return json.find("true", pos) < json.find(",", pos);
}

MLSelector::MLSelector() : loaded(false) {}

bool MLSelector::load_model(const std::string& model_path) {
    std::ifstream file(model_path);
    if (!file.is_open()) {
        std::cerr << "MLSelector: cannot open model file: " << model_path << std::endl;
        return false;
    }

    std::stringstream ss;
    ss << file.rdbuf();
    std::string content = ss.str();
    file.close();

    // Parse nodes array
    nodes.clear();
    size_t nodes_start = content.find("\"nodes\"");
    if (nodes_start == std::string::npos) {
        std::cerr << "MLSelector: no 'nodes' array in model file" << std::endl;
        return false;
    }

    // Find the opening bracket of the nodes array
    size_t arr_start = content.find("[", nodes_start);
    if (arr_start == std::string::npos) return false;

    // Parse each node object
    size_t pos = arr_start;
    while (true) {
        size_t obj_start = content.find("{", pos);
        if (obj_start == std::string::npos) break;

        // Check if we've gone past the end of the nodes array
        size_t arr_end = content.find("]", pos);
        if (arr_end != std::string::npos && obj_start > arr_end) break;

        size_t obj_end = content.find("}", obj_start);
        if (obj_end == std::string::npos) break;

        std::string node_json = content.substr(obj_start, obj_end - obj_start + 1);

        TreeNode node;
        node.is_leaf = extract_bool(node_json, "is_leaf");

        if (node.is_leaf) {
            node.class_label = extract_string(node_json, "class_label");
            node.feature_index = -1;
            node.threshold = 0;
            node.left_child = -1;
            node.right_child = -1;
        } else {
            node.class_label = "";
            node.feature_index = extract_int(node_json, "feature_index");
            node.threshold = extract_double(node_json, "threshold");
            node.left_child = extract_int(node_json, "left_child");
            node.right_child = extract_int(node_json, "right_child");
        }

        nodes.push_back(node);
        pos = obj_end + 1;
    }

    loaded = !nodes.empty();
    if (loaded) {
        std::cout << "MLSelector: loaded model with " << nodes.size() << " nodes" << std::endl;
    }
    return loaded;
}

std::string MLSelector::traverse(double features[3]) const {
    if (nodes.empty()) return "quicksort";  // fallback

    int idx = 0;
    while (idx >= 0 && idx < (int)nodes.size()) {
        const TreeNode& node = nodes[idx];
        if (node.is_leaf) {
            return node.class_label;
        }

        if (node.feature_index < 0 || node.feature_index > 2) {
            return "quicksort";  // invalid feature index, fallback
        }

        if (features[node.feature_index] <= node.threshold) {
            idx = node.left_child;
        } else {
            idx = node.right_child;
        }
    }

    return "quicksort";  // fallback
}

SelectorResult MLSelector::predict(int n, double sortedness, double cardinality_ratio) {
    SelectorResult result;

    if (!loaded) {
        // Fall back to rule-based if no model loaded
        result.prediction = "quicksort";
        result.prediction_time_us = 0;
        return result;
    }

    Timer timer;
    timer.start();

    double features[3] = {(double)n, sortedness, cardinality_ratio};
    result.prediction = traverse(features);

    timer.stop();
    result.prediction_time_us = timer.elapsed_us();

    return result;
}
