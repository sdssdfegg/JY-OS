import { expect, test, type Page } from '@playwright/test';
import type { CanvasDocument, CanvasNode } from '../src/domain/model';

type Probe = CanvasDocument;
declare global {
  interface Window { __canvasSpike?: {
    getDocument: () => CanvasDocument;
    getSelection: () => string[];
    getPerformanceSamples: () => { frameIntervalsMs: number[]; interactionNextFrameMs: number[]; frameSequence: number; interactionSequence: number };
  } }
}

async function doc(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    if (!window.__canvasSpike) throw new Error('Canvas probe not ready');
    return window.__canvasSpike.getDocument();
  });
}

/** Real mouse trajectory from a React Flow source Handle to a target Handle. */
async function dragConnect(page: Page, sourceId: string, targetId: string, sourceHandle = 'out', targetHandle = 'in') {
  const source = page.locator(`.react-flow__node[data-id="${sourceId}"] .react-flow__handle[data-handleid="${sourceHandle}"]`);
  const target = page.locator(`.react-flow__node[data-id="${targetId}"] .react-flow__handle[data-handleid="${targetHandle}"]`);
  const sBox = await source.boundingBox();
  const tBox = await target.boundingBox();
  if (!sBox || !tBox) throw new Error(`Handles not visible: ${sourceId}:${sourceHandle} -> ${targetId}:${targetHandle}`);
  const sx = sBox.x + sBox.width / 2, sy = sBox.y + sBox.height / 2;
  const tx = tBox.x + tBox.width / 2, ty = tBox.y + tBox.height / 2;
  // Record the node positions BEFORE the drag to detect accidental node movement.
  const before = await doc(page);
  const sNode = before.nodes.find(n => n.id === sourceId)!;
  const tNode = before.nodes.find(n => n.id === targetId)!;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(tx, ty, { steps: 14 });
  await page.mouse.up();
  const after = await doc(page);
  const sAfter = after.nodes.find(n => n.id === sourceId)!;
  const tAfter = after.nodes.find(n => n.id === targetId)!;
  return {
    edgesBefore: before.edges.length,
    edgesAfter: after.edges.length,
    nodeMoved: sNode.x !== sAfter.x || sNode.y !== sAfter.y || tNode.x !== tAfter.x || tNode.y !== tAfter.y,
    before: { s: { x: sNode.x, y: sNode.y }, t: { x: tNode.x, y: tNode.y } },
    after: { s: { x: sAfter.x, y: sAfter.y }, t: { x: tAfter.x, y: tAfter.y } },
  };
}

async function addNode(page: Page, kind: string): Promise<CanvasNode> {
  await page.getByTestId('add-' + kind).click();
  const current = await doc(page);
  return current.nodes.filter(n => n.id.startsWith('user-') && n.kind === kind).at(-1)!;
}

test.describe('UI-04-REUSE-CONNECTION-FIX: real mouse Handle drag', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('engine-xyflow').click();
    await page.getByTestId('canvas-app').waitFor();
    await page.getByTestId('engine-surface').waitFor();
  });

  test('1+2. drag from output Handle to input Handle creates a visible edge without moving nodes', async ({ page }) => {
    const source = await addNode(page, 'image');
    const target = await addNode(page, 'modelTask');
    const result = await dragConnect(page, source.id, target.id);
    expect(result.edgesAfter).toBe(result.edgesBefore + 1);
    expect(result.nodeMoved).toBe(false);
    // Edge is rendered by React Flow as a visible path.
    await expect(page.locator('.react-flow__edge').filter({ has: page.locator('.react-flow__edge-path') }).first()).toBeVisible();
  });

  test('3. normal node drag still moves the node', async ({ page }) => {
    const node = await addNode(page, 'text');
    const before = (await doc(page)).nodes.find(n => n.id === node.id)!;
    const box = await page.locator(`.react-flow__node[data-id="${node.id}"] header`).boundingBox();
    if (!box) throw new Error('node header not visible');
    const sx = box.x + Math.min(60, box.width / 2), sy = box.y + 10;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 90, sy + 50, { steps: 8 });
    await page.mouse.up();
    const after = (await doc(page)).nodes.find(n => n.id === node.id)!;
    expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeGreaterThan(20);
  });

  test('4. invalid connection (image -> output) is rejected', async ({ page }) => {
    const source = await addNode(page, 'image');
    const target = await addNode(page, 'output');
    const result = await dragConnect(page, source.id, target.id);
    expect(result.edgesAfter).toBe(result.edgesBefore);
    await expect(page.getByTestId('status-notice')).toContainText('端口类型不兼容');
  });

  test('5. an existing edge can be selected and deleted', async ({ page }) => {
    const source = await addNode(page, 'image');
    const target = await addNode(page, 'modelTask');
    const baseline = (await doc(page)).edges.length;
    await dragConnect(page, source.id, target.id);
    await expect.poll(async () => (await doc(page)).edges.length).toBe(baseline + 1);
    const edge = (await doc(page)).edges.at(-1)!;
    await page.getByTestId('select-edge-' + edge.id).click();
    await page.getByTestId('delete-selected-edge').click();
    await expect.poll(async () => (await doc(page)).edges.length).toBe(baseline);
  });

  test('6. undo / redo restore connection state', async ({ page }) => {
    const source = await addNode(page, 'image');
    const target = await addNode(page, 'modelTask');
    const before = (await doc(page)).edges.length;
    await dragConnect(page, source.id, target.id);
    await expect.poll(async () => (await doc(page)).edges.length).toBe(before + 1);
    await page.getByTestId('undo').click();
    await expect.poll(async () => (await doc(page)).edges.length).toBe(before);
    await page.getByTestId('redo').click();
    await expect.poll(async () => (await doc(page)).edges.length).toBe(before + 1);
  });

  test('7. duplicate connection is rejected by domain rules', async ({ page }) => {
    const source = await addNode(page, 'image');
    const target = await addNode(page, 'modelTask');
    const baseline = (await doc(page)).edges.length;
    await dragConnect(page, source.id, target.id);
    await expect.poll(async () => (await doc(page)).edges.length).toBe(baseline + 1);
    // Second identical drag must not add an edge: store.connect -> connectNodes rejects duplicates.
    await dragConnect(page, source.id, target.id);
    expect((await doc(page)).edges.length).toBe(baseline + 1);
    await expect(page.getByTestId('status-notice')).toContainText('重复连接');
  });
});
