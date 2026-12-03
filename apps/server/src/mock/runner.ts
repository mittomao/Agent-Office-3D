import { randomUUID } from "node:crypto";
import { parseEventEnvelope, type EventEnvelope } from "@agent-office/protocol";
import { MOCK_EVENT_SCRIPT } from "./script.js";

export type EventListener = (envelope: EventEnvelope) => void;

export interface MockRunnerOptions {
  minDelayMs?: number;
  maxDelayMs?: number;
}

export class MockEventRunner {
  private readonly minDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly listeners = new Set<EventListener>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private cursor = 0;
  private running = false;

  constructor(options: MockRunnerOptions = {}) {
    this.minDelayMs = options.minDelayMs ?? 2000;
    this.maxDelayMs = options.maxDelayMs ?? 4000;
  }

  subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  emitNext(): EventEnvelope {
    const event = MOCK_EVENT_SCRIPT[this.cursor];
    if (!event) {
      throw new Error("Mock event script is empty");
    }

    this.cursor = (this.cursor + 1) % MOCK_EVENT_SCRIPT.length;
    this.seq += 1;

    const envelope = parseEventEnvelope({
      id: randomUUID(),
      ts: Date.now(),
      seq: this.seq,
      event,
    });

    for (const listener of this.listeners) {
      listener(envelope);
    }

    return envelope;
  }

  private scheduleNext(): void {
    if (!this.running) return;
    const delay =
      this.minDelayMs + Math.floor(Math.random() * (this.maxDelayMs - this.minDelayMs + 1));

    this.timer = setTimeout(() => {
      if (!this.running) return;
      this.emitNext();
      this.scheduleNext();
    }, delay);
  }
}
