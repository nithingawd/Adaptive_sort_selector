#ifndef RULE_SELECTOR_H
#define RULE_SELECTOR_H

#include <string>

struct SelectorResult {
    std::string prediction;
    double prediction_time_us;  // microseconds
};

// Hand-coded decision tree based on algorithmic theory and oracle data.
SelectorResult rule_based_select(int n, double sortedness, double cardinality_ratio);

#endif // RULE_SELECTOR_H
