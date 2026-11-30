import { describe, expect, it } from 'vitest';
import { connectNodes, createFixture, getFixtureCounts, hashDocument, nextTaskStatus, validateConnection, type CanvasEdge } from '../src/domain/model';

describe('shared canvas domain and deterministic fixtures', () => {
  it.each([100, 500, 1000])('produces exact six-kind quotas and a stable hash for %i nodes', (count) => {
    const first = createFixture(count, 'mixed', 20261130);
    const second = createFixture(count, 'mixed', 20261130);
    const actual = first.nodes.reduce<Record<string, number>>((result, node) => { result[node.kind] = (result[node.kind] ?? 0) + 1; return result; }, {});
    expect(first.nodes).toHaveLength(count);
    expect(actual).toEqual(getFixtureCounts(count, 'mixed'));
    expect(hashDocument(first)).toBe(hashDocument(second));
    expect(new Set(first.nodes.map((node) => node.id)).size).toBe(count);
  });

  it('keeps the free scene independent from relationships', () => {
    const doc = createFixture(100, 'free');
    expect(doc.nodes).toHaveLength(100);
    expect(doc.edges).toHaveLength(0);
  });

  it('makes media-dense genuinely denser than mixed', () => {
    const dense = createFixture(1000, 'media-dense');
    const mixed = createFixture(1000, 'mixed');
    const media = (doc: typeof dense) => doc.nodes.filter((node) => node.kind === 'image' || node.kind === 'reference').length / doc.nodes.length;
    expect(media(dense)).toBeGreaterThanOrEqual(.6);
    expect(media(dense)).toBeGreaterThan(media(mixed));
    expect(dense.nodes.filter((node) => node.kind === 'image' || node.kind === 'reference').every((node) => node.assetIds.length > 0)).toBe(true);
  });

  it('validates supported relationships and rejects duplicates, self-links and incompatible ports', () => {
    const doc = createFixture(100, 'free');
    const text = doc.nodes.find((node) => node.kind === 'text')!;
    const image = doc.nodes.find((node) => node.kind === 'image')!;
    const task = doc.nodes.find((node) => node.kind === 'modelTask')!;
    const output = doc.nodes.find((node) => node.kind === 'output')!;
    expect(validateConnection(doc, text.id, task.id).valid).toBe(true);
    expect(validateConnection(doc, image.id, output.id).valid).toBe(false);
    expect(validateConnection(doc, text.id, text.id).valid).toBe(false);
    const connected = connectNodes(doc, text.id, task.id);
    expect(validateConnection(connected, text.id, task.id).valid).toBe(false);
    const taskOutput = connectNodes(connected, task.id, output.id);
    expect(validateConnection(taskOutput, output.id, task.id).valid).toBe(false);
    const syntheticCycle: CanvasEdge[] = [
      { id: 'x', source: task.id, sourcePort: 'out', target: output.id, targetPort: 'in', relation: 'result' },
      { id: 'y', source: output.id, sourcePort: 'out', target: image.id, targetPort: 'in', relation: 'input' },
      { id: 'z', source: image.id, sourcePort: 'out', target: text.id, targetPort: 'in', relation: 'input' },
    ];
    expect(validateConnection({ ...doc, edges: syntheticCycle }, text.id, task.id).reason).toContain('循环');
  });

  it('defines the complete local Mock Task state progression', () => {
    expect(nextTaskStatus('idle')).toBe('queued');
    expect(nextTaskStatus('queued')).toBe('running');
    expect(nextTaskStatus('running')).toBe('succeeded');
    expect(nextTaskStatus('succeeded')).toBe('failed');
    expect(nextTaskStatus('failed')).toBe('cancelled');
    expect(nextTaskStatus('cancelled')).toBe('idle');
  });
});
