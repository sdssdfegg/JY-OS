import { describe, expect, it } from 'vitest';
import { connectNodes, createFixture, hashDocument, validateConnection } from '../src/domain/model';
describe('shared canvas domain', () => {
  it.each([100, 500, 1000])('creates deterministic %i-node fixtures', (count) => {
    const first = createFixture(count, 'mixed', 20261130);
    const second = createFixture(count, 'mixed', 20261130);
    expect(first.nodes).toHaveLength(count);
    expect(hashDocument(first)).toBe(hashDocument(second));
    expect(new Set(first.nodes.map((node) => node.id)).size).toBe(count);
  });
  it('keeps free nodes independent from optional relationships', () => {
    const doc = createFixture(100, 'free');
    expect(doc.nodes.length).toBe(100);
    expect(doc.edges).toHaveLength(0);
  });
  it('validates supported relationships and rejects duplicates/self/cycles', () => {
    const doc = createFixture(100, 'free');
    const text = doc.nodes.find((node) => node.kind === 'text')!;
    const task = doc.nodes.find((node) => node.kind === 'modelTask')!;
    const output = doc.nodes.find((node) => node.kind === 'output')!;
    expect(validateConnection(doc, text.id, task.id).valid).toBe(true);
    const connected = connectNodes(doc, text.id, task.id);
    expect(validateConnection(connected, text.id, task.id).valid).toBe(false);
    expect(validateConnection(doc, text.id, text.id).valid).toBe(false);
    const taskOutput = connectNodes(connected, task.id, output.id);
    expect(validateConnection(taskOutput, output.id, task.id).valid).toBe(false);
  });
});
