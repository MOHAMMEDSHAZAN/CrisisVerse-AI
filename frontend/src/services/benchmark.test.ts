import { describe, expect, it } from 'vitest';
import {
  findAStarPath,
  findConnectedComponentsDFS,
  findReachableRegionBFS,
  findShortestPath,
  generateBengaluruInspiredCity,
  type RoadEdge,
  type RoadGraph,
  type RoadNode,
} from '@sim/index';

function buildSyntheticGridGraph(size: number): RoadGraph {
  const nodes: Record<string, RoadNode> = {};
  const edges: Record<string, RoadEdge> = {};
  const adjacency: Record<string, string[]> = {};

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const id = `N_${r}_${c}`;
      nodes[id] = {
        id,
        position: { x: c * 10, y: 0, z: r * 10 },
        isIntersection: true,
        hasTrafficSignal: false,
        flooded: false,
      };
      adjacency[id] = [];
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (c + 1 < size) {
        const a = `N_${r}_${c}`;
        const b = `N_${r}_${c + 1}`;
        const id = `E_${a}_${b}`;
        edges[id] = {
          id,
          fromNodeId: a,
          toNodeId: b,
          length: 10,
          isBridge: false,
          blocked: false,
          floodDepth: 0,
          speedLimit: 7,
        };
        adjacency[a].push(id);
        adjacency[b].push(id);
      }
      if (r + 1 < size) {
        const a = `N_${r}_${c}`;
        const b = `N_${r + 1}_${c}`;
        const id = `E_${a}_${b}`;
        edges[id] = {
          id,
          fromNodeId: a,
          toNodeId: b,
          length: 10,
          isBridge: false,
          blocked: false,
          floodDepth: 0,
          speedLimit: 7,
        };
        adjacency[a].push(id);
        adjacency[b].push(id);
      }
    }
  }
  return { nodes, edges, adjacency };
}

describe('Algorithm Benchmarks (6x6 & 20x20)', () => {
  it('benchmarks Dijkstra, A*, BFS, and DFS on 6x6 and 20x20 graphs', () => {
    const city6 = generateBengaluruInspiredCity(20261224);
    const graph20 = buildSyntheticGridGraph(20);

    const bench = (label: string, fn: () => void, iterations = 100) => {
      const t0 = performance.now();
      for (let i = 0; i < iterations; i++) fn();
      const totalMs = performance.now() - t0;
      console.log(
        `[BENCH] ${label}: total=${totalMs.toFixed(2)}ms (${iterations} runs), avg=${(totalMs / iterations).toFixed(4)}ms`,
      );
      expect(totalMs).toBeGreaterThanOrEqual(0);
    };

    bench('6x6 Dijkstra (36 nodes)', () => findShortestPath(city6.roadGraph, 'N_0_0', 'N_5_5'));
    bench('6x6 A* (36 nodes)', () => findAStarPath(city6.roadGraph, 'N_0_0', 'N_5_5'));
    bench('6x6 BFS (36 nodes)', () => findReachableRegionBFS(city6.roadGraph, 'N_0_0'));
    bench('6x6 DFS (36 nodes)', () => findConnectedComponentsDFS(city6.roadGraph));

    bench('20x20 Dijkstra (400 nodes)', () => findShortestPath(graph20, 'N_0_0', 'N_19_19'));
    bench('20x20 A* (400 nodes)', () => findAStarPath(graph20, 'N_0_0', 'N_19_19'));
    bench('20x20 BFS (400 nodes)', () => findReachableRegionBFS(graph20, 'N_0_0'));
    bench('20x20 DFS (400 nodes)', () => findConnectedComponentsDFS(graph20));
  });
});
