/**
 * Bounded undo/redo history over serialized project snapshots.
 *
 * The first undo entry is the baseline (state at load / new project); every committed
 * change pushes the resulting state and clears the redo stack. Undo moves the current
 * state onto the redo stack and hands back the previous one; redo moves it back. Neither
 * needs to know what changed — they just swap JSON documents.
 */
export class History {
  private undoStack: string[] = [];
  private redoStack: string[] = [];

  constructor(private readonly limit = 25) {
    if (!Number.isInteger(limit) || limit < 2) throw new RangeError('limit must be an integer >= 2');
  }

  /** Drop every entry and start a new baseline. */
  reset(baseline: string): void {
    this.undoStack = [baseline];
    this.redoStack = [];
  }

  /** Record the current state. Identical states are ignored so no-ops do not grow the stack. */
  commit(snapshot: string): void {
    if (!this.undoStack.length) {
      this.undoStack = [snapshot];
      this.redoStack = [];
      return;
    }
    if (this.undoStack[this.undoStack.length - 1] === snapshot) return;
    this.undoStack.push(snapshot);
    // Any new edit invalidates the redo branch.
    this.redoStack = [];
    this.trim(this.undoStack);
  }

  /** Step back one entry; returns the state to restore, or null when at the baseline. */
  undo(): string | null {
    if (this.undoStack.length < 2) return null;
    const current = this.undoStack.pop()!;
    this.redoStack.push(current);
    this.trim(this.redoStack);
    return this.undoStack[this.undoStack.length - 1];
  }

  /** Step forward again; returns the state to restore, or null when nothing was undone. */
  redo(): string | null {
    const target = this.redoStack.pop();
    if (target === undefined) return null;
    this.undoStack.push(target);
    this.trim(this.undoStack);
    return target;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 1;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get size(): number {
    return this.undoStack.length;
  }

  get redoSize(): number {
    return this.redoStack.length;
  }

  private trim(stack: string[]): void {
    const overflow = stack.length - this.limit;
    if (overflow > 0) stack.splice(0, overflow);
  }
}
