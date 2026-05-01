"""
train_model.py — Train a decision tree classifier on oracle data.

Reads oracle_results.json, trains a DecisionTreeClassifier from scikit-learn,
exports the tree structure as a JSON file for C++ inference, and reports accuracy.

Usage:
    python backend/train_model.py
    python backend/train_model.py --oracle backend/data/oracle_results.json --output backend/models/decision_tree.json
"""

import json
import argparse
import os
import sys
import numpy as np


class NumpyEncoder(json.JSONEncoder):
    """Custom JSON encoder that handles numpy types."""
    def default(self, obj):
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            return float(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        return super().default(obj)

def load_oracle_data(oracle_path):
    """Load oracle results and extract feature vectors + labels."""
    with open(oracle_path, 'r') as f:
        data = json.load(f)

    X = []  # feature vectors: [n, sortedness, cardinality_ratio]
    y = []  # labels: oracle algorithm name

    for result in data['results']:
        features = result['features']
        X.append([
            features['n'],
            features['sortedness'],
            features['cardinality_ratio']
        ])
        y.append(result['oracle_algorithm'])

    return X, y, data['metadata']


def export_tree_to_json(tree, feature_names, class_names):
    """Convert a sklearn DecisionTreeClassifier to a JSON-serializable structure."""
    tree_ = tree.tree_
    nodes = []

    def build_node(node_id):
        """Recursively build node list."""
        idx = len(nodes)

        if tree_.feature[node_id] == -2:  # leaf node (TREE_UNDEFINED)
            # Find the class with most samples
            class_idx = int(tree_.value[node_id].argmax())
            nodes.append({
                "is_leaf": True,
                "class_label": class_names[class_idx],
                "samples": int(tree_.n_node_samples[node_id])
            })
            return idx

        # Internal node
        nodes.append(None)  # placeholder

        left_idx = build_node(tree_.children_left[node_id])
        right_idx = build_node(tree_.children_right[node_id])

        nodes[idx] = {
            "is_leaf": False,
            "feature_index": int(tree_.feature[node_id]),
            "feature_name": feature_names[int(tree_.feature[node_id])],
            "threshold": float(tree_.threshold[node_id]),
            "left_child": int(left_idx),
            "right_child": int(right_idx),
            "samples": int(tree_.n_node_samples[node_id])
        }

        return idx

    build_node(0)
    return nodes


def print_tree_rules(tree, feature_names, class_names, indent=0):
    """Print human-readable if-else rules from the tree."""
    tree_ = tree.tree_

    def recurse(node, depth):
        prefix = "  " * depth
        if tree_.feature[node] == -2:  # leaf
            class_idx = tree_.value[node].argmax()
            samples = int(tree_.n_node_samples[node])
            print(f"{prefix}-> {class_names[class_idx]} (samples={samples})")
            return

        feat = feature_names[tree_.feature[node]]
        thresh = tree_.threshold[node]
        print(f"{prefix}if {feat} <= {thresh:.4f}:")
        recurse(tree_.children_left[node], depth + 1)
        print(f"{prefix}else ({feat} > {thresh:.4f}):")
        recurse(tree_.children_right[node], depth + 1)

    recurse(0, 0)


def main():
    parser = argparse.ArgumentParser(description='Train ML selector on oracle data')
    parser.add_argument('--oracle', default='backend/data/oracle_results.json',
                        help='Path to oracle results JSON')
    parser.add_argument('--output', default='backend/models/decision_tree.json',
                        help='Path to save the trained model JSON')
    parser.add_argument('--max-depth', type=int, default=8,
                        help='Maximum depth of the decision tree')
    parser.add_argument('--test-size', type=float, default=0.2,
                        help='Fraction of data to use for testing')
    args = parser.parse_args()

    # Check if oracle data exists
    if not os.path.exists(args.oracle):
        print(f"ERROR: Oracle data not found at: {args.oracle}")
        print("Run the oracle builder first to generate this file.")
        sys.exit(1)

    # Try importing sklearn
    try:
        from sklearn.tree import DecisionTreeClassifier
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import classification_report, accuracy_score
    except ImportError:
        print("ERROR: scikit-learn is not installed.")
        print("Install it with: pip install scikit-learn")
        sys.exit(1)

    print("=" * 50)
    print("  ML Selector Training")
    print("=" * 50)

    # Load data
    print(f"\nLoading oracle data from: {args.oracle}")
    X, y, metadata = load_oracle_data(args.oracle)
    print(f"  Total samples: {len(X)}")
    print(f"  Distributions: {len(metadata['distributions'])}")
    print(f"  Sizes: {metadata['sizes']}")

    feature_names = ['n', 'sortedness', 'cardinality_ratio']
    class_names = sorted(list(set(y)))
    print(f"  Classes: {class_names}")

    # Show class distribution
    print(f"\n  Oracle distribution:")
    from collections import Counter
    counts = Counter(y)
    for cls in sorted(counts.keys()):
        pct = 100.0 * counts[cls] / len(y)
        print(f"    {cls:20s}: {counts[cls]:3d} ({pct:.1f}%)")

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=args.test_size, random_state=42, stratify=y if len(set(y)) > 1 else None
    )
    print(f"\n  Train set: {len(X_train)} samples")
    print(f"  Test set:  {len(X_test)} samples")

    # Train decision tree
    print(f"\n  Training DecisionTree (max_depth={args.max_depth})...")
    clf = DecisionTreeClassifier(
        max_depth=args.max_depth,
        random_state=42,
        min_samples_leaf=2
    )
    clf.fit(X_train, y_train)

    # Evaluate
    y_pred_train = clf.predict(X_train)
    y_pred_test = clf.predict(X_test)

    train_acc = accuracy_score(y_train, y_pred_train)
    test_acc = accuracy_score(y_test, y_pred_test)

    print(f"\n  Train accuracy: {train_acc:.4f} ({int(train_acc * len(X_train))}/{len(X_train)})")
    print(f"  Test accuracy:  {test_acc:.4f} ({int(test_acc * len(X_test))}/{len(X_test)})")

    print(f"\n  Classification Report (test set):")
    print(classification_report(y_test, y_pred_test, zero_division=0))

    # Print tree rules
    print("\n  Decision Tree Rules:")
    print("  " + "-" * 40)
    print_tree_rules(clf, feature_names, class_names)

    # Export model
    print(f"\n  Exporting model to: {args.output}")
    os.makedirs(os.path.dirname(args.output), exist_ok=True)

    nodes = export_tree_to_json(clf, feature_names, class_names)

    model_data = {
        "metadata": {
            "feature_names": feature_names,
            "class_names": class_names,
            "max_depth": args.max_depth,
            "train_accuracy": train_acc,
            "test_accuracy": test_acc,
            "train_samples": len(X_train),
            "test_samples": len(X_test),
            "tree_depth": clf.get_depth(),
            "tree_leaves": clf.get_n_leaves(),
            "num_nodes": len(nodes)
        },
        "nodes": nodes
    }

    with open(args.output, 'w') as f:
        json.dump(model_data, f, indent=2, cls=NumpyEncoder)

    print(f"  Model saved: {len(nodes)} nodes, depth={clf.get_depth()}, leaves={clf.get_n_leaves()}")

    # Compare with rule-based
    rule_acc = metadata.get('rule_based_accuracy', 0)
    print(f"\n  Comparison:")
    print(f"    Rule-based accuracy: {rule_acc:.4f} ({rule_acc*100:.1f}%)")
    print(f"    ML test accuracy:    {test_acc:.4f} ({test_acc*100:.1f}%)")
    if test_acc > rule_acc:
        print(f"    ML is better by {(test_acc - rule_acc)*100:.1f} percentage points")
    elif test_acc < rule_acc:
        print(f"    Rule-based is better by {(rule_acc - test_acc)*100:.1f} percentage points")
    else:
        print(f"    Both are equal")

    print("\n" + "=" * 50)
    print("  Training complete!")
    print("=" * 50)

    return 0


if __name__ == '__main__':
    sys.exit(main())
