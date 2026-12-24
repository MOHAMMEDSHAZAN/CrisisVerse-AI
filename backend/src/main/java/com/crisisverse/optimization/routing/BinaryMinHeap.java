package com.crisisverse.optimization.routing;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.NoSuchElementException;

/**
 * Array-backed generic Binary Min-Heap.
 * Time Complexity: insert O(log n), extractMin O(log n), peek O(1).
 * Space Complexity: O(n).
 * Uses lazy duplicate entries with stale-entry checks in shortest-path algorithms
 * to avoid extra O(n) index-map overhead while preserving O((V + E) log V) runtime.
 */
public final class BinaryMinHeap<T> {
    private final List<T> heap;
    private final Comparator<? super T> comparator;

    public BinaryMinHeap(Comparator<? super T> comparator) {
        if (comparator == null) {
            throw new IllegalArgumentException("Comparator must not be null.");
        }
        this.heap = new ArrayList<>();
        this.comparator = comparator;
    }

    public void insert(T item) {
        if (item == null) {
            throw new IllegalArgumentException("Null items are not permitted in BinaryMinHeap.");
        }
        heap.add(item);
        siftUp(heap.size() - 1);
    }

    public T peek() {
        if (heap.isEmpty()) {
            throw new NoSuchElementException("Heap is empty.");
        }
        return heap.get(0);
    }

    public T extractMin() {
        if (heap.isEmpty()) {
            throw new NoSuchElementException("Heap is empty.");
        }
        T min = heap.get(0);
        int lastIdx = heap.size() - 1;
        T last = heap.remove(lastIdx);
        if (lastIdx > 0) {
            heap.set(0, last);
            siftDown(0);
        }
        return min;
    }

    public int size() {
        return heap.size();
    }

    public boolean isEmpty() {
        return heap.isEmpty();
    }

    public void clear() {
        heap.clear();
    }

    private void siftUp(int idx) {
        T item = heap.get(idx);
        while (idx > 0) {
            int parentIdx = (idx - 1) >>> 1;
            T parent = heap.get(parentIdx);
            if (comparator.compare(item, parent) >= 0) {
                break;
            }
            heap.set(idx, parent);
            idx = parentIdx;
        }
        heap.set(idx, item);
    }

    private void siftDown(int idx) {
        int size = heap.size();
        T item = heap.get(idx);
        int half = size >>> 1;
        while (idx < half) {
            int childIdx = (idx << 1) + 1;
            T child = heap.get(childIdx);
            int rightIdx = childIdx + 1;
            if (rightIdx < size && comparator.compare(heap.get(rightIdx), child) < 0) {
                childIdx = rightIdx;
                child = heap.get(rightIdx);
            }
            if (comparator.compare(item, child) <= 0) {
                break;
            }
            heap.set(idx, child);
            idx = childIdx;
        }
        heap.set(idx, item);
    }
}
