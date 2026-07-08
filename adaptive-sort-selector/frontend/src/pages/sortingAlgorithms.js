// ============================================================================
// Sorting Algorithm Generators for Visualization
// Each generator yields step-by-step state snapshots of the sorting process.
// Algorithms mirror the C++ implementations in backend/src/algorithms/
// ============================================================================

/**
 * Creates a step snapshot object.
 * @param {number[]} array - Current array state (copied).
 * @param {Object} highlights - Which indices to highlight and how.
 * @param {Object} stats - Current statistics.
 * @param {string} phase - Short phase label.
 * @param {string} description - Human-readable step description.
 * @param {Object|null} auxiliary - Algorithm-specific auxiliary data.
 */
function step(array, highlights, stats, phase, description, auxiliary = null) {
  return {
    array: [...array],
    highlights: { ...highlights },
    stats: { ...stats },
    phase,
    description,
    auxiliary: auxiliary ? JSON.parse(JSON.stringify(auxiliary)) : null,
  };
}

function hl(overrides = {}) {
  return {
    comparing: [],
    swapping: [],
    sorted: [],
    pivot: [],
    heapRegion: null,
    activeSubarray: null,
    partitionBounds: [],
    inserting: [],
    shifting: [],
    bucketHighlight: null,
    ...overrides,
  };
}

function emptyStats() {
  return {
    comparisons: 0,
    swaps: 0,
    arrayAccesses: 0,
    recursionDepth: 0,
    maxRecursionDepth: 0,
    heapifyCalls: 0,
    mergeOperations: 0,
    currentPass: 0,
    totalPasses: 0,
  };
}

// ========================== INSERTION SORT ==================================
// Matches: backend/src/algorithms/insertion_sort.cpp
// Yields on: key pick, comparison+shift (batched for large arrays), insertion
export function* insertionSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const detailed = n <= 50;

  yield step(arr, hl({ sorted: [0] }), s,
    'Initialize', 'Starting insertion sort. First element is trivially sorted.');

  for (let i = 1; i < n; i++) {
    const key = arr[i];
    let j = i - 1;
    s.arrayAccesses++;

    const sortedSoFar = Array.from({ length: i }, (_, k) => k);

    // Show key being picked
    yield step(arr, hl({ sorted: sortedSoFar, inserting: [i] }), s,
      'Pick Key', `Picking arr[${i}] = ${key} as the key to insert into the sorted prefix.`);

    // Shift elements
    let shiftCount = 0;
    while (j >= 0) {
      s.comparisons++;
      s.arrayAccesses += 2;

      if (arr[j] > key) {
        arr[j + 1] = arr[j];
        s.swaps++;
        s.arrayAccesses++;
        shiftCount++;

        if (detailed) {
          yield step(arr, hl({ sorted: sortedSoFar, comparing: [j], shifting: [j + 1] }), s,
            'Shift', `arr[${j}] = ${arr[j]} > ${key}, shifting right to index ${j + 1}.`);
        }
        j--;
      } else {
        if (detailed) {
          yield step(arr, hl({ sorted: sortedSoFar, comparing: [j, j + 1] }), s,
            'Compare', `arr[${j}] = ${arr[j]} ≤ ${key}, found insertion point.`);
        }
        break;
      }
    }

    // Insert key
    arr[j + 1] = key;
    s.arrayAccesses++;

    const newSorted = Array.from({ length: i + 1 }, (_, k) => k);
    yield step(arr, hl({ sorted: newSorted, inserting: [j + 1] }), s,
      'Insert', `Inserted ${key} at index ${j + 1}${shiftCount > 0 ? ` (shifted ${shiftCount} element${shiftCount > 1 ? 's' : ''})` : ' (no shifts needed)'}.`);
  }

  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s,
    'Complete', `Insertion sort complete! ${s.comparisons} comparisons, ${s.swaps} shifts.`);
}

// ========================== MERGE SORT ======================================
// Matches: backend/src/algorithms/merge_sort.cpp
// Uses recursive splitting, merge with buffer. Shows insertion sort fallback
// for subarrays ≤ 4 elements during visualization.
export function* mergeSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const globalSorted = new Set();

  yield step(arr, hl(), s, 'Initialize', 'Starting merge sort (top-down recursive).');

  function* mergeSortRec(left, right, depth) {
    if (depth > s.maxRecursionDepth) s.maxRecursionDepth = depth;
    s.recursionDepth = depth;

    if (left >= right) {
      globalSorted.add(left);
      return;
    }

    if (right - left + 1 <= 2) {
      // Base case: 2 elements, simple compare-and-swap
      s.comparisons++;
      s.arrayAccesses += 2;

      yield step(arr, hl({ sorted: [...globalSorted], comparing: [left, right], activeSubarray: [left, right] }), s,
        'Base Case', `Subarray [${left}..${right}]: comparing arr[${left}]=${arr[left]} with arr[${right}]=${arr[right]}.`);

      if (arr[left] > arr[right]) {
        [arr[left], arr[right]] = [arr[right], arr[left]];
        s.swaps++;

        yield step(arr, hl({ sorted: [...globalSorted], swapping: [left, right], activeSubarray: [left, right] }), s,
          'Swap', `Swapped arr[${left}] and arr[${right}].`);
      }
      globalSorted.add(left);
      globalSorted.add(right);
      return;
    }

    const mid = left + Math.floor((right - left) / 2);

    // Show split
    yield step(arr, hl({ sorted: [...globalSorted], activeSubarray: [left, right] }), s,
      'Split', `Splitting [${left}..${right}] → [${left}..${mid}] and [${mid + 1}..${right}].`);

    // Recurse left half
    yield* mergeSortRec(left, mid, depth + 1);
    // Recurse right half
    yield* mergeSortRec(mid + 1, right, depth + 1);

    // Merge the two halves
    s.recursionDepth = depth;
    s.mergeOperations++;

    const buffer = arr.slice(left, right + 1);

    yield step(arr, hl({ sorted: [...globalSorted], activeSubarray: [left, right] }), s,
      'Merge Start', `Merging [${left}..${mid}] and [${mid + 1}..${right}].`,
      { type: 'mergeBuffer', buffer: [...buffer], left, right, mid });

    let i = 0;                    // pointer into left half of buffer
    let j = mid - left + 1;      // pointer into right half of buffer
    let k = left;                 // write pointer into arr
    const bufLen = right - left + 1;

    while (i <= mid - left && j < bufLen) {
      s.comparisons++;
      s.arrayAccesses += 2;

      if (buffer[i] <= buffer[j]) {
        arr[k] = buffer[i];
        i++;
      } else {
        arr[k] = buffer[j];
        j++;
      }
      s.swaps++;
      s.arrayAccesses++;
      k++;
    }

    while (i <= mid - left) {
      arr[k] = buffer[i];
      s.swaps++;
      s.arrayAccesses++;
      i++;
      k++;
    }

    while (j < bufLen) {
      arr[k] = buffer[j];
      s.swaps++;
      s.arrayAccesses++;
      j++;
      k++;
    }

    // Mark merged range
    for (let idx = left; idx <= right; idx++) globalSorted.add(idx);

    yield step(arr, hl({ sorted: [...globalSorted], activeSubarray: [left, right] }), s,
      'Merge Done', `Merged [${left}..${right}] — ${right - left + 1} elements now in order.`,
      { type: 'mergeBuffer', buffer: arr.slice(left, right + 1), left, right, mid });
  }

  yield* mergeSortRec(0, n - 1, 1);

  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s,
    'Complete', `Merge sort complete! ${s.comparisons} comparisons, ${s.mergeOperations} merges. Max depth: ${s.maxRecursionDepth}.`);
}

// ========================== QUICKSORT =======================================
// Matches: backend/src/algorithms/quicksort.cpp
// Median-of-three pivot selection + Hoare partition scheme.
export function* quickSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const finalSorted = new Set();
  const partitionStack = [];

  function* medianOfThree(left, right) {
    const mid = left + Math.floor((right - left) / 2);

    yield step(arr, hl({ sorted: [...finalSorted], comparing: [left, mid, right], partitionBounds: [...partitionStack] }), s,
      'Median-of-3', `Selecting pivot: comparing arr[${left}]=${arr[left]}, arr[${mid}]=${arr[mid]}, arr[${right}]=${arr[right]}.`);

    s.comparisons++;
    if (arr[mid] < arr[left]) { [arr[left], arr[mid]] = [arr[mid], arr[left]]; s.swaps++; }
    s.comparisons++;
    if (arr[right] < arr[left]) { [arr[left], arr[right]] = [arr[right], arr[left]]; s.swaps++; }
    s.comparisons++;
    if (arr[right] < arr[mid]) { [arr[mid], arr[right]] = [arr[right], arr[mid]]; s.swaps++; }

    // Place median at left
    [arr[left], arr[mid]] = [arr[mid], arr[left]];
    s.swaps++;

    yield step(arr, hl({ sorted: [...finalSorted], pivot: [left], partitionBounds: [...partitionStack] }), s,
      'Pivot Chosen', `Pivot = ${arr[left]} (median of three, placed at index ${left}).`);
  }

  function* hoarePartition(left, right) {
    const pivot = arr[left];
    let i = left - 1;
    let j = right + 1;

    yield step(arr, hl({ sorted: [...finalSorted], pivot: [left], activeSubarray: [left, right], partitionBounds: [...partitionStack] }), s,
      'Partition', `Hoare partitioning [${left}..${right}] around pivot ${pivot}.`);

    while (true) {
      do { i++; s.comparisons++; s.arrayAccesses++; } while (arr[i] < pivot);
      do { j--; s.comparisons++; s.arrayAccesses++; } while (arr[j] > pivot);

      if (i >= j) {
        yield step(arr, hl({ sorted: [...finalSorted], activeSubarray: [left, right], partitionBounds: [...partitionStack] }), s,
          'Partition Done', `Pointers crossed at j=${j}. Partition boundary established.`);
        return j;
      }

      // Show the pointers about to swap
      yield step(arr, hl({ sorted: [...finalSorted], comparing: [i, j], pivot: [left], activeSubarray: [left, right], partitionBounds: [...partitionStack] }), s,
        'Partition Swap', `Swapping arr[${i}]=${arr[i]} ↔ arr[${j}]=${arr[j]} around pivot ${pivot}.`);

      [arr[i], arr[j]] = [arr[j], arr[i]];
      s.swaps++;

      yield step(arr, hl({ sorted: [...finalSorted], swapping: [i, j], pivot: [left], activeSubarray: [left, right], partitionBounds: [...partitionStack] }), s,
        'Swapped', `Swapped. arr[${i}]=${arr[i]}, arr[${j}]=${arr[j]}.`);
    }
  }

  function* qsRec(left, right, depth) {
    if (left >= right) {
      if (left === right) finalSorted.add(left);
      return;
    }

    if (depth > s.maxRecursionDepth) s.maxRecursionDepth = depth;
    s.recursionDepth = depth;

    partitionStack.push([left, right]);

    yield step(arr, hl({ sorted: [...finalSorted], activeSubarray: [left, right], partitionBounds: [...partitionStack] }), s,
      'Recurse', `Quicksort [${left}..${right}], depth ${depth}.`);

    if (right - left >= 2) {
      yield* medianOfThree(left, right);
    }

    const p = yield* hoarePartition(left, right);
    partitionStack.pop();

    yield* qsRec(left, p, depth + 1);
    yield* qsRec(p + 1, right, depth + 1);
  }

  yield step(arr, hl(), s, 'Initialize',
    'Starting quicksort with median-of-three pivot selection and Hoare partitioning.');

  yield* qsRec(0, n - 1, 1);

  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s,
    'Complete', `Quicksort complete! ${s.comparisons} comparisons, ${s.swaps} swaps. Max depth: ${s.maxRecursionDepth}.`);
}

// ========================== HEAPSORT ========================================
// Matches: backend/src/algorithms/heapsort.cpp
// Max-heap build via sift-down, then repeated extraction.
export function* heapSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const sorted = new Set();
  const detailed = n <= 60;

  function* siftDown(heapSize, i) {
    s.heapifyCalls++;
    let largest = i;
    const left = 2 * i + 1;
    const right = 2 * i + 2;

    if (left < heapSize) {
      s.comparisons++;
      s.arrayAccesses += 2;
      if (arr[left] > arr[largest]) largest = left;
    }

    if (right < heapSize) {
      s.comparisons++;
      s.arrayAccesses += 2;
      if (arr[right] > arr[largest]) largest = right;
    }

    if (detailed && (left < heapSize || right < heapSize)) {
      yield step(arr, hl({ sorted: [...sorted], comparing: [i, largest], heapRegion: [0, heapSize - 1] }), s,
        'Sift Down', `Comparing node ${i} (${arr[i]}) with children. Largest at index ${largest} (${arr[largest]}).`);
    }

    if (largest !== i) {
      [arr[i], arr[largest]] = [arr[largest], arr[i]];
      s.swaps++;

      yield step(arr, hl({ sorted: [...sorted], swapping: [i, largest], heapRegion: [0, heapSize - 1] }), s,
        'Sift Swap', `Swapping arr[${i}] ↔ arr[${largest}] (${arr[largest]} ↔ ${arr[i]}).`);

      yield* siftDown(heapSize, largest);
    }
  }

  yield step(arr, hl(), s, 'Initialize',
    'Starting heapsort. Phase 1: Build a max-heap.');

  // Build max heap
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    if (detailed || i % Math.max(1, Math.floor(n / 20)) === 0) {
      yield step(arr, hl({ heapRegion: [0, n - 1], comparing: [i] }), s,
        'Build Heap', `Heapifying subtree rooted at index ${i}.`);
    }
    yield* siftDown(n, i);
  }

  yield step(arr, hl({ heapRegion: [0, n - 1] }), s,
    'Heap Built', `Max-heap constructed. ${s.heapifyCalls} heapify calls so far. Phase 2: Extract elements.`);

  // Extract
  for (let i = n - 1; i > 0; i--) {
    yield step(arr, hl({ sorted: [...sorted], swapping: [0, i], heapRegion: [0, i] }), s,
      'Extract Max', `Extracting max ${arr[0]} → position ${i}.`);

    [arr[0], arr[i]] = [arr[i], arr[0]];
    s.swaps++;
    sorted.add(i);

    yield* siftDown(i, 0);
  }

  sorted.add(0);
  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s,
    'Complete', `Heapsort complete! ${s.comparisons} comparisons, ${s.swaps} swaps, ${s.heapifyCalls} heapify calls.`);
}

// ========================== COUNTING SORT ===================================
// Matches: backend/src/algorithms/counting_sort.cpp
// Phases: count frequencies → prefix sums → reconstruct (stable, backwards).
export function* countingSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();

  yield step(arr, hl(), s, 'Initialize',
    'Starting counting sort. Finding value range.');

  // Find min/max
  let minVal = arr[0], maxVal = arr[0];
  for (let i = 1; i < n; i++) {
    s.comparisons += 2;
    s.arrayAccesses++;
    if (arr[i] < minVal) minVal = arr[i];
    if (arr[i] > maxVal) maxVal = arr[i];
  }

  const range = maxVal - minVal + 1;
  const count = new Array(range).fill(0);

  yield step(arr, hl(), s, 'Range Found',
    `Value range: [${minVal}, ${maxVal}], span = ${range}.`,
    { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'init' });

  // Count occurrences
  const yieldEveryCount = Math.max(1, Math.floor(n / 25));
  for (let i = 0; i < n; i++) {
    count[arr[i] - minVal]++;
    s.swaps++;
    s.arrayAccesses++;

    if (i % yieldEveryCount === 0 || i === n - 1) {
      yield step(arr, hl({ comparing: [i] }), s, 'Counting',
        `Counting arr[${i}] = ${arr[i]}. count[${arr[i] - minVal}] = ${count[arr[i] - minVal]}.`,
        { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'counting', activeIndex: arr[i] - minVal });
    }
  }

  yield step(arr, hl(), s, 'Count Done',
    'Frequency counting complete. Computing prefix sums.',
    { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'counted' });

  // Prefix sums
  const yieldEveryPrefix = Math.max(1, Math.floor(range / 15));
  for (let i = 1; i < range; i++) {
    count[i] += count[i - 1];
    if (i % yieldEveryPrefix === 0 || i === range - 1) {
      yield step(arr, hl(), s, 'Prefix Sum',
        `count[${i}] = ${count[i]} (cumulative).`,
        { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'prefix', activeIndex: i });
    }
  }

  yield step(arr, hl(), s, 'Prefix Done',
    'Prefix sums computed. Reconstructing sorted array (backwards for stability).',
    { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'prefixed' });

  // Reconstruct (stable — traverse backwards)
  const output = new Array(n).fill(0);
  const placed = new Set();
  const yieldEveryRecon = Math.max(1, Math.floor(n / 25));

  for (let i = n - 1; i >= 0; i--) {
    const idx = count[arr[i] - minVal] - 1;
    output[idx] = arr[i];
    count[arr[i] - minVal]--;
    s.swaps++;
    placed.add(idx);

    if (i % yieldEveryRecon === 0 || i === 0) {
      yield step(output, hl({ sorted: [...placed] }), s, 'Reconstruct',
        `Placing ${arr[i]} → output[${idx}].`,
        { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'reconstruct' });
    }
  }

  for (let i = 0; i < n; i++) arr[i] = output[i];

  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s, 'Complete',
    `Counting sort complete! Range: ${range}. ${s.comparisons} comparisons, ${s.swaps} array writes.`,
    { type: 'counting', countArray: [...count], minVal, maxVal, phase: 'done' });
}

// ========================== RADIX SORT (LSD, Base 10) =======================
// Based on: backend/src/algorithms/radix_sort.cpp (LSD radix, but using
// base 10 instead of base 256 for visual clarity — 10 visible buckets vs 256).
export function* radixSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();

  yield step(arr, hl(), s, 'Initialize',
    'Starting radix sort (LSD, base 10).');

  // Handle negatives: offset so all values are ≥ 0
  let minVal = arr[0];
  for (let i = 1; i < n; i++) {
    if (arr[i] < minVal) minVal = arr[i];
  }
  let offset = 0;
  if (minVal < 0) {
    offset = -minVal;
    for (let i = 0; i < n; i++) arr[i] += offset;
  }

  // Find max → determine # of digit passes
  let maxVal = arr[0];
  for (let i = 1; i < n; i++) {
    if (arr[i] > maxVal) maxVal = arr[i];
  }
  const numDigits = maxVal === 0 ? 1 : Math.floor(Math.log10(maxVal)) + 1;
  s.totalPasses = numDigits;

  const displayArr = () => offset > 0 ? arr.map(v => v - offset) : [...arr];

  yield step(displayArr(), hl(), s, 'Setup',
    `Max value: ${maxVal}${offset > 0 ? ` (offset by ${offset} for negatives)` : ''}. Need ${numDigits} digit pass${numDigits > 1 ? 'es' : ''}.`);

  for (let pass = 0; pass < numDigits; pass++) {
    s.currentPass = pass + 1;
    const divisor = Math.pow(10, pass);
    const digitName = ['ones', 'tens', 'hundreds', 'thousands'][pass] || `10^${pass}`;

    // Initialize 10 buckets
    const buckets = Array.from({ length: 10 }, () => []);

    yield step(displayArr(), hl(), s, `Pass ${pass + 1}`,
      `Pass ${pass + 1}/${numDigits}: Sorting by ${digitName} digit.`,
      { type: 'radix', buckets: buckets.map(b => [...b]), currentDigit: pass });

    // Distribute into buckets
    const yieldEveryDist = Math.max(1, Math.floor(n / 15));
    for (let i = 0; i < n; i++) {
      const digit = Math.floor(arr[i] / divisor) % 10;
      buckets[digit].push(arr[i]);
      s.comparisons++;
      s.arrayAccesses++;

      if (i % yieldEveryDist === 0 || i === n - 1) {
        const dispBuckets = buckets.map(b => b.map(v => offset > 0 ? v - offset : v));
        yield step(displayArr(), hl({ comparing: [i] }), s, 'Distribute',
          `arr[${i}] = ${offset > 0 ? arr[i] - offset : arr[i]} → ${digitName} digit = ${digit} → bucket ${digit}.`,
          { type: 'radix', buckets: dispBuckets, currentDigit: pass, activeBucket: digit });
      }
    }

    const dispBucketsFull = buckets.map(b => b.map(v => offset > 0 ? v - offset : v));
    yield step(displayArr(), hl(), s, 'Buckets Full',
      `All elements distributed into buckets for ${digitName} digit.`,
      { type: 'radix', buckets: dispBucketsFull, currentDigit: pass });

    // Collect from buckets back into array
    let k = 0;
    for (let d = 0; d < 10; d++) {
      for (let j = 0; j < buckets[d].length; j++) {
        arr[k] = buckets[d][j];
        s.swaps++;
        k++;
      }
    }

    yield step(displayArr(), hl(), s, 'Collected',
      `Pass ${pass + 1} complete. Array reconstructed from buckets in order 0→9.`,
      { type: 'radix', buckets: dispBucketsFull, currentDigit: pass });
  }

  // Restore offset
  if (offset > 0) {
    for (let i = 0; i < n; i++) arr[i] -= offset;
  }

  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s, 'Complete',
    `Radix sort complete! ${numDigits} passes, ${s.swaps} total moves.`);
}

// ========================== BUBBLE SORT =====================================
// Classic optimised bubble sort: each pass bubbles the largest unsorted
// element to its final position. Includes early-exit when already sorted.
export function* bubbleSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const sorted = new Set();
  const detailed = n <= 60;

  yield step(arr, hl(), s, 'Initialize',
    'Starting bubble sort. Each pass moves the largest unsorted element to the end.');

  for (let pass = 0; pass < n - 1; pass++) {
    s.currentPass = pass + 1;
    s.totalPasses = n - 1;
    let swapped = false;
    const limit = n - 1 - pass;      // elements after this index are sorted

    for (let i = 0; i < limit; i++) {
      s.comparisons++;
      s.arrayAccesses += 2;

      if (detailed) {
        yield step(arr, hl({ sorted: [...sorted], comparing: [i, i + 1] }), s,
          `Pass ${pass + 1}`, `Comparing arr[${i}]=${arr[i]} with arr[${i + 1}]=${arr[i + 1]}.`);
      }

      if (arr[i] > arr[i + 1]) {
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        s.swaps++;
        swapped = true;

        yield step(arr, hl({ sorted: [...sorted], swapping: [i, i + 1] }), s,
          'Swap', `arr[${i}] > arr[${i + 1}], swapped. Now arr[${i}]=${arr[i]}, arr[${i + 1}]=${arr[i + 1]}.`);
      }
    }

    // The element at position `limit` is now in its final sorted position
    sorted.add(limit);

    yield step(arr, hl({ sorted: [...sorted] }), s,
      'Pass Done', `Pass ${pass + 1} complete. arr[${limit}]=${arr[limit]} is in its final position.`);

    if (!swapped) {
      // Mark all remaining elements as sorted (array is already ordered)
      for (let k = 0; k <= limit; k++) sorted.add(k);
      yield step(arr, hl({ sorted: [...sorted] }), s,
        'Early Exit', 'No swaps this pass — array is already sorted. Terminating early.');
      break;
    }
  }

  sorted.add(0);
  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s, 'Complete',
    `Bubble sort complete! ${s.comparisons} comparisons, ${s.swaps} swaps across ${s.currentPass} pass${s.currentPass > 1 ? 'es' : ''}.`);
}

// ========================== SELECTION SORT ===================================
// Finds the minimum in the unsorted suffix, swaps it into place. Always
// performs exactly n*(n-1)/2 comparisons regardless of input order.
export function* selectionSort(inputArray) {
  const arr = [...inputArray];
  const n = arr.length;
  const s = emptyStats();
  const sorted = new Set();

  yield step(arr, hl(), s, 'Initialize',
    'Starting selection sort. Each pass selects the minimum from the unsorted portion and places it at the front.');

  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;

    yield step(arr, hl({ sorted: [...sorted], inserting: [i] }), s,
      'Find Min', `Searching for minimum in arr[${i}..${n - 1}]. Current candidate: arr[${i}]=${arr[i]}.`);

    for (let j = i + 1; j < n; j++) {
      s.comparisons++;
      s.arrayAccesses += 2;

      yield step(arr, hl({ sorted: [...sorted], inserting: [minIdx], comparing: [j] }), s,
        'Compare', `Comparing arr[${j}]=${arr[j]} with current min arr[${minIdx}]=${arr[minIdx]}.`);

      if (arr[j] < arr[minIdx]) {
        minIdx = j;
        yield step(arr, hl({ sorted: [...sorted], inserting: [minIdx], comparing: [j] }), s,
          'New Min', `New minimum found: arr[${minIdx}]=${arr[minIdx]}.`);
      }
    }

    if (minIdx !== i) {
      yield step(arr, hl({ sorted: [...sorted], swapping: [i, minIdx] }), s,
        'Swap', `Swapping arr[${i}]=${arr[i]} with min arr[${minIdx}]=${arr[minIdx]}.`);
      [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
      s.swaps++;
    } else {
      yield step(arr, hl({ sorted: [...sorted], inserting: [i] }), s,
        'In Place', `arr[${i}]=${arr[i]} is already the minimum — no swap needed.`);
    }

    sorted.add(i);
    yield step(arr, hl({ sorted: [...sorted] }), s,
      'Placed', `arr[${i}]=${arr[i]} is now in its final sorted position.`);
  }

  sorted.add(n - 1);
  const allIdx = Array.from({ length: n }, (_, i) => i);
  yield step(arr, hl({ sorted: allIdx }), s, 'Complete',
    `Selection sort complete! ${s.comparisons} comparisons, ${s.swaps} swaps.`);
}

// ========================== ALGORITHM METADATA ==============================
export const ALGORITHM_INFO = {
  insertion_sort: {
    key: 'insertion_sort',
    name: 'Insertion Sort',
    icon: '',
    generator: insertionSort,
    description: 'Builds the sorted array one element at a time by repeatedly inserting the next element into its correct position within the already-sorted prefix.',
    stable: true,
    inPlace: true,
    recursive: false,
    adaptive: true,
    time: { best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)' },
    space: 'O(1)',
  },
  merge_sort: {
    key: 'merge_sort',
    name: 'Merge Sort',
    icon: '',
    generator: mergeSort,
    description: 'Recursively divides the array in half, sorts each half, then merges them. Guarantees O(n log n) but requires extra space for the merge buffer.',
    stable: true,
    inPlace: false,
    recursive: true,
    adaptive: false,
    time: { best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)' },
    space: 'O(n)',
  },
  quicksort: {
    key: 'quicksort',
    name: 'Quicksort',
    icon: '',
    generator: quickSort,
    description: 'Selects a pivot via median-of-three, partitions using Hoare\'s scheme, then recursively sorts both sides. Typically the fastest comparison sort in practice.',
    stable: false,
    inPlace: true,
    recursive: true,
    adaptive: false,
    time: { best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n²)' },
    space: 'O(log n)',
  },
  heapsort: {
    key: 'heapsort',
    name: 'Heapsort',
    icon: '',
    generator: heapSort,
    description: 'Builds a max-heap from the array, then repeatedly extracts the maximum element to the sorted portion. Guarantees O(n log n) with no extra memory.',
    stable: false,
    inPlace: true,
    recursive: false,
    adaptive: false,
    time: { best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)' },
    space: 'O(1)',
  },
  counting_sort: {
    key: 'counting_sort',
    name: 'Counting Sort',
    icon: '',
    generator: countingSort,
    description: 'Non-comparison sort that counts occurrences of each value, computes prefix sums, then reconstructs the sorted array. Efficient when the value range is small.',
    stable: true,
    inPlace: false,
    recursive: false,
    adaptive: false,
    time: { best: 'O(n + k)', avg: 'O(n + k)', worst: 'O(n + k)' },
    space: 'O(n + k)',
  },
  radix_sort: {
    key: 'radix_sort',
    name: 'Radix Sort',
    icon: '',
    generator: radixSort,
    description: 'Non-comparison sort that processes digits from least significant to most significant, distributing elements into buckets and collecting them in order each pass.',
    stable: true,
    inPlace: false,
    recursive: false,
    adaptive: false,
    time: { best: 'O(d·n)', avg: 'O(d·n)', worst: 'O(d·n)' },
    space: 'O(n + b)',
  },
  bubble_sort: {
    key: 'bubble_sort',
    name: 'Bubble Sort',
    icon: '',
    generator: bubbleSort,
    description: 'Repeatedly steps through the array, comparing adjacent elements and swapping them if out of order. Includes an early-exit optimisation when no swaps occur in a pass.',
    stable: true,
    inPlace: true,
    recursive: false,
    adaptive: true,
    time: { best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)' },
    space: 'O(1)',
  },
  selection_sort: {
    key: 'selection_sort',
    name: 'Selection Sort',
    icon: '',
    generator: selectionSort,
    description: 'Divides the array into a sorted prefix and an unsorted suffix. Each pass scans the suffix for its minimum element and swaps it to the front of the suffix.',
    stable: false,
    inPlace: true,
    recursive: false,
    adaptive: false,
    time: { best: 'O(n²)', avg: 'O(n²)', worst: 'O(n²)' },
    space: 'O(1)',
  },
};
