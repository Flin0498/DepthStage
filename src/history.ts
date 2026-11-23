/**
 * Bounded undo stack over serialized project snapshots.
 *
 * The first entry is the baseline (state at load / new project); every committed change
 * pushes the resulting state. Undo pops one entry and hands back the state before it, so
 * "undo" never needs to know what changed — it just restores a JSON document.
 */
export class History {
  private stack: string[] = [];

  constructor(private readonly limit = 25) {
    if (!Number.isInteger(limit) || limit < 2) throw new RangeError('limit must be an integer >= 2');
  }

  /** Drop every entry and start a new baseline. */
  reset(baseline: string): void {
    this.stack = [baseline];
  }

  /** Record the current state. Identical states are ignored so no-ops do not grow the stack. */
  commit(snapshot: string): void {
    if (!this.stack.length) {
      this.stack = [snapshot];
      return;
    }
    if (this.stack[this.stack.length - 1] === snapshot) return;
    this.stack.push(snapshot);
    const overflow = this.stack.length - this.limit;
    if (overflow > 0) this.stack.splice(0, overflow);
  }

  /** Step back one entry; returns the state to restore, or null when at the baseline. */
  undo(): string | null {
    if (this.stack.length < 2) return null;
    this.stack.pop();
    return this.stack[this.stack.length - 1];
  }

  get canUndo(): boolean {
    return this.stack.length > 1;
  }

  get size(): number {
    return this.stack.length;
  }
}
