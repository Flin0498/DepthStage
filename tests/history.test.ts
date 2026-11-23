import { describe, expect, it } from 'vitest';
import { History } from '../src/history';

describe('History', () => {
  it('cannot undo before the baseline and after a reset', () => {
    const history = new History(5);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBeNull();

    history.reset('a');
    expect(history.canUndo).toBe(false);
    expect(history.size).toBe(1);
  });

  it('records commits and steps back one at a time', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('b');
    history.commit('c');

    expect(history.canUndo).toBe(true);
    expect(history.undo()).toBe('b');
    expect(history.undo()).toBe('a');
    expect(history.undo()).toBeNull();
    expect(history.canUndo).toBe(false);
  });

  it('redo walks forward through the undone states', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('b');
    history.commit('c');

    expect(history.undo()).toBe('b');
    expect(history.canRedo).toBe(true);
    expect(history.redo()).toBe('c');
    expect(history.canRedo).toBe(false);
    expect(history.redo()).toBeNull();

    expect(history.undo()).toBe('b');
    expect(history.undo()).toBe('a');
    expect(history.redo()).toBe('b');
    expect(history.redo()).toBe('c');
  });

  it('clears the redo branch on a new commit', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('b');
    history.undo();
    expect(history.canRedo).toBe(true);

    history.commit('d');
    expect(history.canRedo).toBe(false);
    expect(history.redo()).toBeNull();
    expect(history.undo()).toBe('a');
  });

  it('keeps redo when a commit duplicates the current state', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('b');
    history.undo();
    expect(history.canRedo).toBe(true);

    history.commit('a');
    expect(history.canRedo).toBe(true);
    expect(history.redo()).toBe('b');
  });

  it('ignores a commit identical to the current state', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('a');
    history.commit('b');
    history.commit('b');

    expect(history.size).toBe(2);
    expect(history.undo()).toBe('a');
  });

  it('drops the oldest entries once the limit is reached', () => {
    const history = new History(3);
    history.reset('s0');
    for (let i = 1; i <= 6; i++) history.commit(`s${i}`);

    expect(history.size).toBe(3);
    expect(history.undo()).toBe('s5');
    expect(history.undo()).toBe('s4');
    expect(history.undo()).toBeNull();
  });

  it('bounds the redo stack with the same limit', () => {
    const history = new History(3);
    history.reset('s0');
    for (let i = 1; i <= 6; i++) history.commit(`s${i}`);
    while (history.canUndo) history.undo();

    expect(history.redoSize).toBe(2);
    expect(history.redo()).toBe('s5');
    expect(history.redo()).toBe('s6');
    expect(history.redo()).toBeNull();
  });

  it('starts a fresh baseline on reset and drops redo', () => {
    const history = new History(5);
    history.reset('a');
    history.commit('b');
    history.undo();
    expect(history.canRedo).toBe(true);

    history.reset('c');
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.size).toBe(1);
  });

  it('rejects unusable limits', () => {
    expect(() => new History(1)).toThrow(RangeError);
    expect(() => new History(2.5)).toThrow(RangeError);
  });
});
