#ifndef ML_SELECTOR_H
#define ML_SELECTOR_H

#include "rule_selector.h"  // for SelectorResult
#include <string>
#include <vector>

// ML-based selector that loads a decision tree from a JSON file
// and traverses it to make predictions.
class MLSelector {
public:
    MLSelector();

    // Load model from a JSON file. Returns true on success.
    bool load_model(const std::string& model_path);

    // Whether a model is loaded
    bool is_loaded() const { return loaded; }

    // Make a prediction given features
    SelectorResult predict(int n, double sortedness, double cardinality_ratio);

private:
    struct TreeNode {
        bool is_leaf;
        std::string class_label;  // only valid if is_leaf
        int feature_index;        // 0=n, 1=sortedness, 2=cardinality_ratio
        double threshold;
        int left_child;           // index into nodes array
        int right_child;          // index into nodes array
    };

    std::vector<TreeNode> nodes;
    bool loaded;

    // Traverse the tree
    std::string traverse(double features[3]) const;
};

#endif // ML_SELECTOR_H
