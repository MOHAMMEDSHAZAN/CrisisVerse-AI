import type { CausalEvent } from "../types/disaster";

/**
 * Deterministic Directed Acyclic Graph (DAG) for tracking causal relationships
 * between disaster events, simulation rules, and player decisions.
 * Note: Represents simulated rule dependencies, not proven real-world causality.
 */
export class ButterflyEffectGraph {
  private events: CausalEvent[] = [];
  private byId = new Map<string, CausalEvent>();
  private childrenMap = new Map<string, string[]>();
  private seq = 1;

  constructor(initialEvents: CausalEvent[] = []) {
    for (const ev of initialEvents) {
      this.byId.set(ev.id, ev);
      this.events.push(ev);
      for (const pId of ev.parentEventIds) {
        const list = this.childrenMap.get(pId) ?? [];
        list.push(ev.id);
        this.childrenMap.set(pId, list);
      }
      const num = Number(ev.id.replace("ce-", ""));
      if (!Number.isNaN(num) && num >= this.seq) {
        this.seq = num + 1;
      }
    }
  }

  recordEvent(input: Omit<CausalEvent, "id">): CausalEvent {
    const id = `ce-${this.seq++}`;
    // Filter parentEventIds to existing events to guarantee DAG & prevent self-loops/cycles
    const validParents = input.parentEventIds.filter(
      (pid) => pid !== id && this.byId.has(pid),
    );

    const event: CausalEvent = {
      ...input,
      id,
      parentEventIds: validParents,
    };

    this.events.push(event);
    this.byId.set(id, event);

    for (const pid of validParents) {
      const list = this.childrenMap.get(pid) ?? [];
      list.push(id);
      this.childrenMap.set(pid, list);
    }

    return event;
  }

  getAllEvents(): CausalEvent[] {
    return this.events;
  }

  getEvent(id: string): CausalEvent | undefined {
    return this.byId.get(id);
  }

  /** Returns all ancestor (cause) events for a given eventId via BFS. */
  getCauses(eventId: string): CausalEvent[] {
    const visited = new Set<string>();
    const queue: string[] = [...(this.byId.get(eventId)?.parentEventIds ?? [])];
    const result: CausalEvent[] = [];

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (visited.has(currId)) continue;
      visited.add(currId);
      const ev = this.byId.get(currId);
      if (ev) {
        result.push(ev);
        for (const p of ev.parentEventIds) {
          if (!visited.has(p)) queue.push(p);
        }
      }
    }
    return result;
  }

  /** Returns all descendant (consequence) events for a given eventId via BFS. */
  getConsequences(eventId: string): CausalEvent[] {
    const visited = new Set<string>();
    const queue: string[] = [...(this.childrenMap.get(eventId) ?? [])];
    const result: CausalEvent[] = [];

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (visited.has(currId)) continue;
      visited.add(currId);
      const ev = this.byId.get(currId);
      if (ev) {
        result.push(ev);
        for (const childId of this.childrenMap.get(currId) ?? []) {
          if (!visited.has(childId)) queue.push(childId);
        }
      }
    }
    return result;
  }

  getSummary(): {
    totalEvents: number;
    playerDecisions: number;
    simulationEvents: number;
    criticalEvents: number;
  } {
    let playerDecisions = 0;
    let criticalEvents = 0;
    for (const ev of this.events) {
      if (ev.origin === "PLAYER") playerDecisions++;
      if (ev.severity === "CRITICAL") criticalEvents++;
    }
    return {
      totalEvents: this.events.length,
      playerDecisions,
      simulationEvents: this.events.length - playerDecisions,
      criticalEvents,
    };
  }
}
