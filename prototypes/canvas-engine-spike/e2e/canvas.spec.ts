import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import type { CanvasDocument } from '../src/domain/model';
type ProbeDocument = CanvasDocument;
declare global {
  interface Window { __canvasSpike?: { getDocument: () => CanvasDocument; getSelection: () => string[]; getPerformanceSamples: () => { frameIntervalsMs: number[]; interactionNextFrameMs: number[]; frameSequence: number; interactionSequence: number } }; }
}
const engines = [
  { id: 'xyflow', label: '@xyflow/react' },
  { id: 'pixi', label: 'PixiJS' },
  { id: 'hybrid', label: 'DOM + PixiJS' },
] as const;
async function documentState(page: Page): Promise<ProbeDocument> {
  return page.evaluate(() => {
    if (!window.__canvasSpike) throw new Error('Canvas test probe is not ready');
    return window.__canvasSpike.getDocument();
  });
}
async function readyEngine(page: Page, engine: typeof engines[number]['id']) {
  await page.getByTestId('engine-' + engine).click();
  await page.getByTestId('engine-surface').waitFor();
  if (engine !== 'xyflow') await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-engine-ready', 'true');
}
async function nodePoint(page: Page, id: string, point: 'center' | 'header' | 'input' | 'output' | 'task' | 'resize'): Promise<{x:number;y:number}> {
  return page.evaluate(({id,point}) => {
    const api = window.__canvasSpike;
    const surface = document.querySelector('.engine-surface');
    if (!api || !surface) throw new Error('Canvas surface unavailable');
    const doc = api.getDocument(), node = doc.nodes.find((item) => item.id === id);
    if (!node) throw new Error('Missing node: ' + id);
    const rect = surface.getBoundingClientRect(), v = doc.viewport, zoom = v.zoom;
    let x = node.x + node.width / 2, y = node.y + node.height / 2;
    if (point === 'header') { x = node.x + 70; y = node.y + 18; }
    if (point === 'input') { x = node.x + 2; y = node.y + node.height / 2; }
    if (point === 'output') { x = node.x + node.width - 2; y = node.y + node.height / 2; }
    if (point === 'task') { x = node.x + node.width - 56; y = node.y + node.height - 22; }
    if (point === 'resize') { x = node.x + node.width - 8; y = node.y + node.height - 8; }
    return { x: rect.left + v.x + x * zoom, y: rect.top + v.y + y * zoom };
  }, {id,point});
}
async function clickPort(page: Page, engine: typeof engines[number]['id'], id: string, direction: 'input'|'output') {
  if (engine === 'xyflow') {
    await page.locator('.react-flow__node[data-id="' + id + '"] button[data-port="' + (direction === 'input' ? 'in' : 'out') + '"]').click();
  } else if (engine === 'hybrid') {
    await page.locator('.hybrid-node[data-node-id="' + id + '"] button[data-port="' + (direction === 'input' ? 'in' : 'out') + '"]').click();
  } else {
    const point = await nodePoint(page, id, direction === 'input' ? 'input' : 'output');
    await page.mouse.click(point.x, point.y);
  }
}

/**
 * UI-04-REUSE-CONNECTION-FIX: real mouse trajectory (mousedown -> mousemove steps ->
 * mouseup) from a React Flow source Handle to a target Handle. This reproduces the
 * human interaction that an atomic `.click()` cannot, and is the regression guard
 * for the "click dot drags node instead of connecting" defect.
 */
async function dragHandleConnect(page: Page, sourceId: string, sourceHandle = 'out', targetId: string, targetHandle = 'in') {
  const source = page.locator('.react-flow__node[data-id="' + sourceId + '"] .react-flow__handle[data-handleid="' + sourceHandle + '"]');
  const target = page.locator('.react-flow__node[data-id="' + targetId + '"] .react-flow__handle[data-handleid="' + targetHandle + '"]');
  const sBox = await source.boundingBox();
  const tBox = await target.boundingBox();
  if (!sBox || !tBox) throw new Error('Handles not visible for drag connection');
  await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(tBox.x + tBox.width / 2, tBox.y + tBox.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** Connect ports using the engine's real interaction path. */
async function connectPorts(page: Page, engine: typeof engines[number]['id'], sourceId: string, targetId: string) {
  if (engine === 'xyflow') {
    await dragHandleConnect(page, sourceId, 'out', targetId, 'in');
  } else {
    await clickPort(page, engine, sourceId, 'output');
    await clickPort(page, engine, targetId, 'input');
  }
}
async function dragNode(page: Page, engine: typeof engines[number]['id'], id: string) {
  let start: {x:number;y:number};
  if (engine === 'xyflow') {
    const box = await page.locator('.react-flow__node[data-id="' + id + '"] header').boundingBox();
    if (!box) throw new Error('React Flow node header is not visible');
    start = { x: box.x + Math.min(70, box.width / 2), y: box.y + 14 };
  } else if (engine === 'hybrid') {
    const box = await page.locator('.hybrid-node[data-node-id="' + id + '"] header').boundingBox();
    if (!box) throw new Error('Hybrid node header is not visible');
    // Hybrid DOM nodes are transformed by the canvas zoom. At 23% zoom,
    // header height is only ~4px; a fixed +14px offset lands in the textarea,
    // whose pointer handler intentionally stops propagation. Start inside the
    // measured visible header instead of using a world-space pixel constant.
    start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  } else start = await nodePoint(page, id, 'header');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 88, start.y + 52, { steps: 8 });
  await page.mouse.up();
}
async function resizeNode(page: Page, engine: typeof engines[number]['id'], id: string) {
  let start: {x:number;y:number};
  if (engine === 'xyflow') {
    const handle = page.locator('.react-flow__node[data-id="' + id + '"] .react-flow__resize-control').last();
    const box = await handle.boundingBox();
    if (!box) throw new Error('React Flow resize control is not visible');
    start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  } else if (engine === 'hybrid') {
    const box = await page.locator('.hybrid-node[data-node-id="' + id + '"] button.resize-corner').boundingBox();
    if (!box) throw new Error('Hybrid DOM resize control is not visible');
    start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  } else {
    start = await nodePoint(page, id, 'resize');
  }
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 44, start.y + 32, { steps: 8 });
  await page.mouse.up();
}
async function clickNode(page: Page, engine: typeof engines[number]['id'], id: string, shift = false) {
  if (engine === 'xyflow') {
    await page.locator('.react-flow__node[data-id="' + id + '"] header').click({ modifiers: shift ? ['Shift'] : [] });
  } else if (engine === 'hybrid') {
    await page.locator('.hybrid-node[data-node-id="' + id + '"] header').click({ modifiers: shift ? ['Shift'] : [] });
  } else {
    const point = await nodePoint(page, id, 'header');
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.click(point.x, point.y);
    if (shift) await page.keyboard.up('Shift');
  }
}
async function blankCanvasPoint(page: Page, engine: typeof engines[number]['id']) {
  return page.evaluate((engineId) => {
    const api = window.__canvasSpike, surface = document.querySelector('.engine-surface');
    if (!api || !surface) throw new Error('Canvas surface unavailable');
    const doc = api.getDocument(), rect = surface.getBoundingClientRect(), v = doc.viewport;
    const blocks = doc.nodes.filter((node) => node.kind !== 'group').map((node) => ({
      left: v.x + node.x * v.zoom, top: v.y + node.y * v.zoom,
      right: v.x + (node.x + node.width) * v.zoom, bottom: v.y + (node.y + node.height) * v.zoom,
    }));
    if (engineId === 'pixi' || engineId === 'hybrid') {
      for (const group of doc.nodes.filter((node) => node.kind === 'group')) {
        blocks.push({ left: v.x + group.x * v.zoom, top: v.y + group.y * v.zoom,
          right: v.x + (group.x + group.width) * v.zoom,
          bottom: v.y + (group.y + 48) * v.zoom });
      }
    }
    for (let y = 70; y < rect.height - 55; y += 27) {
      for (let x = 28; x < rect.width - 28; x += 31) {
        const blocked = blocks.some((box) => x >= box.left - 6 && x <= box.right + 6 && y >= box.top - 6 && y <= box.bottom + 6);
        if (!blocked) return { x: rect.left + x, y: rect.top + y };
      }
    }
    throw new Error('No blank canvas area available for gesture test');
  }, engine);
}
async function dragViewport(page: Page, engine: typeof engines[number]['id']) {
  const point = await blankCanvasPoint(page, engine);
  const before = await documentState(page);
  await page.mouse.move(point.x, point.y);
  if (engine === 'xyflow') {
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(point.x + 65, point.y + 42, { steps: 6 });
    await page.mouse.up({ button: 'middle' });
  } else {
    await page.keyboard.down('Space');
    await page.mouse.down();
    await page.mouse.move(point.x + 65, point.y + 42, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Space');
  }
  await expect.poll(async () => {
    const current = (await documentState(page)).viewport;
    return Math.abs(current.x - before.viewport.x) + Math.abs(current.y - before.viewport.y);
  }).toBeGreaterThan(20);
  const beforeZoom = (await documentState(page)).viewport.zoom;
  await page.mouse.move(point.x + 20, point.y + 20);
  await page.mouse.wheel(0, -160);
  await expect.poll(async () => (await documentState(page)).viewport.zoom).not.toBe(beforeZoom);
  await page.getByTestId('fit-view').click();
  await expect.poll(async () => (await documentState(page)).viewport.zoom).not.toBe(beforeZoom);
}
async function selectionGestures(page: Page, engine: typeof engines[number]['id']) {
  const doc = await documentState(page);
  const first = doc.nodes.find((node) => node.kind === 'text')!;
  const second = doc.nodes.find((node) => node.kind === 'image')!;
  const blank = await blankCanvasPoint(page, engine);
  await page.mouse.click(blank.x, blank.y);
  await expect.poll(async () => page.evaluate(() => window.__canvasSpike?.getSelection().length ?? 0)).toBe(0);
  const region = await page.evaluate(({ ids }) => {
    const api = window.__canvasSpike, surface = document.querySelector('.engine-surface');
    if (!api || !surface) throw new Error('Canvas surface unavailable');
    const value = api.getDocument(), rect = surface.getBoundingClientRect(), v = value.viewport;
    const nodes = ids.map((id) => value.nodes.find((node) => node.id === id)!);
    const left = Math.min(...nodes.map((node) => v.x + node.x * v.zoom));
    const top = Math.min(...nodes.map((node) => v.y + node.y * v.zoom));
    const right = Math.max(...nodes.map((node) => v.x + (node.x + node.width) * v.zoom));
    const bottom = Math.max(...nodes.map((node) => v.y + (node.y + node.height) * v.zoom));
    return { startX: rect.left + left - 12, startY: rect.top + top - 12, endX: rect.left + right + 12, endY: rect.top + bottom + 12 };
  }, { ids: [first.id, second.id] });
  await page.mouse.move(region.startX, region.startY);
  if (engine === 'xyflow') await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(region.endX, region.endY, { steps: 8 });
  await page.mouse.up();
  if (engine === 'xyflow') await page.keyboard.up('Shift');
  await expect.poll(async () => page.evaluate(({ ids }) => {
    const selected = window.__canvasSpike?.getSelection() ?? [];
    return ids.every((id) => selected.includes(id));
  }, { ids: [first.id, second.id] })).toBe(true);
  await clickNode(page, engine, first.id);
  await clickNode(page, engine, second.id, true);
  await expect.poll(async () => page.evaluate(() => window.__canvasSpike?.getSelection().length ?? 0)).toBe(2);
}

async function editTextNode(page: Page, engine: typeof engines[number]['id'], id: string) {
  if (engine === 'pixi') {
    const point = await nodePoint(page, id, 'header');
    await page.mouse.dblclick(point.x, point.y);
  }
  const editor = engine === 'pixi'
    ? page.locator('.pixi-text-editor')
    : page.locator('[data-node-id="' + id + '"] textarea').first();
  await editor.waitFor({ state: 'visible', timeout: 5000 });
  await editor.fill('R1 交互测试：自由创作文本，可不连接任何节点。');
  await page.locator('.canvas-caption strong').click();
  await page.waitForTimeout(400);
  await expect.poll(async () => (await documentState(page)).nodes.find((node) => node.id === id)?.text).toContain('R1 交互测试');
}
async function collectIndependentPerfSample(page: Page, engine: typeof engines[number]['id'], repetition: number) {
  const point = await blankCanvasPoint(page, engine);
  // Read monotonic sequence numbers BEFORE the interaction, so the sampling window
  // is identified by sequence, never by array length (buffers can shift at capacity).
  const before = await page.evaluate(() => window.__canvasSpike!.getPerformanceSamples());
  const startedAt = new Date().toISOString();
  await page.mouse.click(point.x, point.y);
  // Wait until a real interaction observation has been recorded in this window.
  // This is an event-driven wait, not a fixed sleep used to hide async persistence.
  await expect.poll(async () => page.evaluate(() => window.__canvasSpike!.getPerformanceSamples().interactionSequence), { timeout: 5000 })
    .toBeGreaterThan(before.interactionSequence);
  // Keep a real 1050ms observation window so frame intervals are representative.
  await page.waitForTimeout(1050);
  const captured = await page.evaluate(() => ({
    document: window.__canvasSpike!.getDocument(),
    samples: window.__canvasSpike!.getPerformanceSamples(),
    environment: {
      userAgent: navigator.userAgent,
      hardwareConcurrency: navigator.hardwareConcurrency ?? null,
      deviceMemory: (navigator as Navigator & {deviceMemory?: number}).deviceMemory ?? null,
      fixtureHash: document.querySelector('[data-testid="fixture-hash"]')?.textContent ?? null,
      renderedNodes: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-rendered-node-count') ?? String(document.querySelectorAll('.react-flow__node').length),
      renderedGroups: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-rendered-group-count') ?? String(document.querySelectorAll('.react-flow__node[data-id^="group-"]').length),
      textureCount: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-loaded-textures') ?? null,
    },
  }));
  // Sequence delta selects exactly the observations produced in this window.
  const newFrameCount = captured.samples.frameSequence - before.frameSequence;
  const newInteractionCount = captured.samples.interactionSequence - before.interactionSequence;
  const frames = captured.samples.frameIntervalsMs.slice(-newFrameCount);
  const interactions = captured.samples.interactionNextFrameMs.slice(-newInteractionCount);
  const percentile = (values: number[], ratio: number) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))] : null;
  };
  // Keep the original strict assertion: every independent sample must have real observations.
  if (newFrameCount <= 0 || newInteractionCount <= 0 || frames.length !== newFrameCount || interactions.length !== newInteractionCount) {
    throw new Error('Independent sample ' + repetition + ' has no frame or interaction observations (frames=' + frames.length + '/' + newFrameCount + ', interactions=' + interactions.length + '/' + newInteractionCount + ')');
  }
  const endedAt = new Date().toISOString();
  return {
    sampleRunId: engine + '-' + captured.document.scene + '-' + captured.document.nodes.length + '-' + String(repetition).padStart(2, '0'),
    repetition, engine, scene: captured.document.scene, nodeCount: captured.document.nodes.length,
    seed: captured.document.seed, fixtureHash: captured.environment.fixtureHash,
    runner: 'GitHub Actions Windows Hosted Runner',
    browser: captured.environment.userAgent,
    environment: captured.environment,
    startedAt, endedAt,
    frameSampleCount: frames.length, frameIntervalsMs: frames,
    frameP50Ms: percentile(frames, .5), frameP95Ms: percentile(frames, .95),
    longFrameCountOver33_3ms: frames.filter((value) => value > 33.3).length,
    longFrameRatio: frames.filter((value) => value > 33.3).length / frames.length,
    interactionSampleCount: interactions.length, interactionNextFrameMs: interactions,
    interactionNextFrameP50Ms: percentile(interactions, .5),
    interactionNextFrameP95Ms: percentile(interactions, .95),
  };
}

const performanceCells = engines.flatMap((engine) =>
  (['free', 'relationship', 'media-dense', 'mixed'] as const).flatMap((scene) =>
    ([100, 500, 1000] as const).map((count) => ({ engine, scene, count })),
  ),
);

for (const cell of performanceCells) {
  test('performance 30 independent samples: ' + cell.engine.id + ' / ' + cell.scene + ' / ' + cell.count, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByTestId('engine-' + cell.engine.id).click();
    await page.getByTestId('scene-select').selectOption(cell.scene);
    await page.getByTestId('size-' + cell.count).click();
    await expect(page.getByTestId('canvas-count')).toContainText(cell.count + ' 节点');
    if (cell.engine.id !== 'xyflow') await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-engine-ready','true');
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(cell.count);
    const doc = await documentState(page);
    expect(doc.scene).toBe(cell.scene);
    expect(doc.seed).toBe(20261130);
    const expectedHash = await page.locator('[data-testid="fixture-hash"]').textContent();
    // A fresh engine/fixture is warmed for two seconds; warmup and route switching are excluded.
    await page.waitForTimeout(2000);
    const samples = [];
    for (let repetition = 1; repetition <= 30; repetition += 1) {
      const sample = await collectIndependentPerfSample(page, cell.engine.id, repetition);
      expect(sample.nodeCount).toBe(cell.count);
      expect(sample.scene).toBe(cell.scene);
      expect(sample.fixtureHash).toBe(expectedHash);
      samples.push(sample);
    }
    expect(samples).toHaveLength(30);
    const path = resolve(process.cwd(), 'artifacts', 'performance-samples', cell.engine.id + '-' + cell.scene + '-' + cell.count + '.json');
    await mkdir(resolve(process.cwd(), 'artifacts', 'performance-samples'), { recursive: true });
    await writeFile(path, JSON.stringify({
      suite: 'UI-04-TECH-R1-EVIDENCE-02', cell, seed: 20261130,
      fixtureHash: expectedHash, warmupMs: 2000, independentRepetitions: samples.length,
      statisticDefinition: 'Each repetition is a separate pointer interaction and 1050ms measurement window; RAF frame intervals are within-run observations and are not counted as repetitions.',
      samples,
    }, null, 2), 'utf8');
    await testInfo.attach('performance-' + cell.engine.id + '-' + cell.scene + '-' + cell.count + '.json', { path, contentType: 'application/json' });
  });
}

test('A/B/C complete the same core editing and relation interactions', async ({ page }) => {
  // This single parity test deliberately executes the complete interaction
  // matrix three times (XYFlow, Pixi, Hybrid) on the same Windows runner.
  // Keep every assertion; give the combined route matrix its own time budget.
  test.setTimeout(420_000);
  for (const engine of engines) {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await readyEngine(page, engine.id);
    await page.getByTestId('scene-select').selectOption('free');
    await page.getByTestId('size-100').click();
    await selectionGestures(page, engine.id);
    await dragViewport(page, engine.id);

    // Text content can be edited in every renderer.
    await page.getByTestId('add-text').click();
    let doc = await documentState(page);
    const textNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'text').at(-1);
    expect(textNode).toBeTruthy();
    await editTextNode(page, engine.id, textNode!.id);
    expect((await documentState(page)).nodes.find((node) => node.id === textNode!.id)?.text).toContain('R1 交互测试');

    // A complete drag is one undoable operation.
    const beforeDrag = await documentState(page);
    const beforeNode = beforeDrag.nodes.find((node) => node.id === textNode!.id)!;
    await dragNode(page, engine.id, textNode!.id);
    await expect.poll(async () => {
      const current = (await documentState(page)).nodes.find((node) => node.id === textNode!.id)!;
      return Math.abs(current.x - beforeNode.x) + Math.abs(current.y - beforeNode.y);
    }).toBeGreaterThan(15);
    await page.getByTestId('undo').click();
    await expect.poll(async () => {
      const current = (await documentState(page)).nodes.find((node) => node.id === textNode!.id)!;
      return Math.abs(current.x - beforeNode.x) + Math.abs(current.y - beforeNode.y);
    }).toBeLessThan(1);
    await page.getByTestId('redo').click();

    // Resize controls in all routes write back to the same domain dimensions.
    const beforeResize = (await documentState(page)).nodes.find((node) => node.id === textNode!.id)!;
    await resizeNode(page, engine.id, textNode!.id);
    await expect.poll(async () => {
      const node = (await documentState(page)).nodes.find((item) => item.id === textNode!.id)!;
      return node.width + node.height;
    }).toBeGreaterThan(beforeResize.width + beforeResize.height + 15);
    await page.getByTestId('undo').click();
    await expect.poll(async () => {
      const node = (await documentState(page)).nodes.find((item) => item.id === textNode!.id)!;
      return node.width === beforeResize.width && node.height === beforeResize.height;
    }).toBe(true);
    await page.getByTestId('redo').click();

    // Blank-canvas drag marquee selects more than one node in all renderers.
    const surfaceBox = await page.getByTestId('engine-surface').boundingBox();
    if (!surfaceBox) throw new Error('Canvas surface bounds unavailable');
    await page.mouse.move(surfaceBox.x + 12, surfaceBox.y + 12);
    if (engine.id === 'xyflow') await page.keyboard.down('Shift');
    await page.mouse.down();
    await page.mouse.move(surfaceBox.x + surfaceBox.width * .78, surfaceBox.y + surfaceBox.height * .72, { steps: 8 });
    await page.mouse.up();
    if (engine.id === 'xyflow') await page.keyboard.up('Shift');
    await expect.poll(async () => (await page.evaluate(() => window.__canvasSpike?.getSelection().length ?? 0))).toBeGreaterThan(1);

    // Real connections: invalid image->output is rejected, image->task and task->output are accepted.
    // UI-04-REUSE-CONNECTION-FIX: xyflow uses real Handle drag trajectory; other engines keep click path.
    await page.getByTestId('add-image').click();
    await page.getByTestId('add-modelTask').click();
    await page.getByTestId('add-output').click();
    doc = await documentState(page);
    const imageNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'image').at(-1)!;
    const taskNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'modelTask').at(-1)!;
    const outputNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'output').at(-1)!;
    const initialEdges = doc.edges.length;
    await connectPorts(page, engine.id, imageNode.id, outputNode.id);
    await expect(page.getByTestId('status-notice')).toContainText('端口类型不兼容');
    expect((await documentState(page)).edges).toHaveLength(initialEdges);
    await connectPorts(page, engine.id, imageNode.id, taskNode.id);
    await expect.poll(async () => (await documentState(page)).edges.length).toBe(initialEdges + 1);
    await connectPorts(page, engine.id, taskNode.id, outputNode.id);
    await expect.poll(async () => (await documentState(page)).edges.length).toBe(initialEdges + 2);

    // Shared relationship selection/deletion and undo use the same domain command.
    const edge = (await documentState(page)).edges.at(-1)!;
    await page.getByTestId('select-edge-' + edge.id).click();
    await page.getByTestId('delete-selected-edge').click();
    await expect.poll(async () => (await documentState(page)).edges.length).toBe(initialEdges + 1);
    await page.getByTestId('undo').click();
    await expect.poll(async () => (await documentState(page)).edges.length).toBe(initialEdges + 2);

    // Mock Task advances locally; no remote provider is involved.
    const statusBefore = taskNode.taskStatus;
    if (engine.id === 'xyflow') {
      await page.locator('.react-flow__node[data-id="' + taskNode.id + '"] .task-row button').click();
    } else if (engine.id === 'hybrid') {
      await page.locator('.hybrid-node[data-node-id="' + taskNode.id + '"] .task-row button').click();
    } else {
      const taskPoint = await nodePoint(page, taskNode.id, 'task');
      await page.mouse.click(taskPoint.x, taskPoint.y);
    }
    await expect.poll(async () => (await documentState(page)).nodes.find((node) => node.id === taskNode.id)?.taskStatus).not.toBe(statusBefore);

    // Real wheel zoom changes the same persisted viewport in every engine.
    const zoomBefore = (await documentState(page)).viewport.zoom;
    const surfaceForWheel = await page.getByTestId('engine-surface').boundingBox();
    if (!surfaceForWheel) throw new Error('Canvas surface bounds unavailable');
    await page.mouse.move(surfaceForWheel.x + surfaceForWheel.width * .6, surfaceForWheel.y + surfaceForWheel.height * .5);
    await page.mouse.wheel(0, -180);
    await expect.poll(async () => (await documentState(page)).viewport.zoom).not.toBe(zoomBefore);

    // Node removal and undo are domain commands in all three routes.
    await page.getByTestId('add-group').click();
    doc = await documentState(page);
    const newGroup = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'group').at(-1)!;
    const countBeforeDelete = doc.nodes.length;

    // Keyboard focus/selection is native DOM for A/C and an explicit accessible
    // visible-node picker for Pixi's non-DOM scene graph.
    if (engine.id === 'pixi') {
      const picker = page.getByLabel('键盘选择可见节点');
      await picker.selectOption(newGroup.id);
      const selectButton = page.locator('.pixi-node-picker button');
      await selectButton.focus();
      await page.keyboard.press('Enter');
    } else {
      const card = engine.id === 'xyflow'
        ? page.locator('.react-flow__node[data-id="' + newGroup.id + '"] .node-card')
        : page.locator('.hybrid-node[data-node-id="' + newGroup.id + '"] .node-card');
      await card.focus();
      await expect(card).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect.poll(async () => (await page.evaluate(() => window.__canvasSpike?.getSelection() ?? []))).toContain(newGroup.id);

    // Delete, Ctrl+Z and Ctrl+Y must operate on the same domain command.
    await page.keyboard.press('Delete');
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(countBeforeDelete - 1);
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(countBeforeDelete);
    await page.keyboard.press('Control+y');
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(countBeforeDelete - 1);

    // Export, localStorage persistence, and actual rehydration after browser reload.
    const snapshotHash = JSON.stringify(await documentState(page));
    await page.waitForTimeout(450);
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-json').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.json');
    await page.reload();
    await expect.poll(async () => JSON.stringify(await documentState(page))).toBe(snapshotHash);
  }
});


test('A/B/C JSON import and explicit snapshot restore preserve document integrity', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const engine of engines) {
    // Each route gets an isolated context: no localStorage or pending auto-save timer
    // can leak from a previous route and corrupt the next route's snapshot checks.
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByTestId('engine-' + engine.id).click();
    if (engine.id !== 'xyflow') await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-engine-ready','true');
    const original = await documentState(page);
    const imported = structuredClone(original);
    imported.nodes[0].x += 123;
    imported.nodes[0].width += 17;
    imported.viewport = { x: 211, y: 137, zoom: 0.91 };
    const importedText = JSON.stringify(imported);
    await page.locator('input[type="file"]').setInputFiles({
      name: 'valid-canvas-document.json', mimeType: 'application/json', buffer: Buffer.from(importedText),
    });
    await expect.poll(async () => JSON.stringify(await documentState(page))).toBe(importedText);
    const afterValidImport = await documentState(page);
    expect(afterValidImport.nodes.map((node) => node.id)).toEqual(imported.nodes.map((node) => node.id));
    expect(afterValidImport.edges.map((edge) => edge.id)).toEqual(imported.edges.map((edge) => edge.id));
    expect(afterValidImport.nodes.map((node) => node.kind)).toEqual(imported.nodes.map((node) => node.kind));
    expect(afterValidImport.viewport).toEqual(imported.viewport);

    await page.locator('input[type="file"]').setInputFiles({
      name: 'invalid-json.json', mimeType: 'application/json', buffer: Buffer.from('{ definitely not json'),
    });
    await expect(page.getByTestId('status-notice')).toContainText('JSON');
    expect(await documentState(page)).toEqual(afterValidImport);

    const incompatible = { ...imported, schemaVersion: 999 };
    await page.locator('input[type="file"]').setInputFiles({
      name: 'incompatible-version.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incompatible)),
    });
    await expect(page.getByTestId('status-notice')).toContainText('兼容');
    expect(await documentState(page)).toEqual(afterValidImport);

    // Explicit restore is distinct from reload: restore the previously auto-saved
    // snapshot after replacing the in-memory document with a fresh fixture.
    await page.waitForTimeout(450);
    const savedSnapshot = await documentState(page);
    await page.getByTestId('reload-fixture').click();
    await expect.poll(async () => JSON.stringify(await documentState(page))).not.toBe(JSON.stringify(savedSnapshot));
    await page.getByTestId('restore-snapshot').click();
    await expect.poll(async () => JSON.stringify(await documentState(page))).toBe(JSON.stringify(savedSnapshot));

    // A corrupted snapshot must be rejected without replacing the current document.
    const beforeCorruptRestore = await documentState(page);
    const snapshotId = beforeCorruptRestore.id, snapshotRaw = await page.evaluate((id) => localStorage.getItem('jyos-canvas-spike:snapshot:' + id), snapshotId);
    await page.evaluate((id) => localStorage.setItem('jyos-canvas-spike:snapshot:' + id, '{broken'), snapshotId);
    await page.getByTestId('restore-snapshot').click();
    await expect(page.getByTestId('status-notice')).toContainText('恢复失败');
    expect(await documentState(page)).toEqual(beforeCorruptRestore);
    // Restore the original snapshot so the corrupted-probe does not contaminate the
    // subsequent document-ID switching checks (which depend on this document's snapshot).
    await page.evaluate(([id, raw]) => {
      if (raw === null) localStorage.removeItem('jyos-canvas-spike:snapshot:' + id);
      else localStorage.setItem('jyos-canvas-spike:snapshot:' + id, raw);
    }, [snapshotId, snapshotRaw]);

    // Save two different fixture documents and switch between their IDs.
    await page.waitForTimeout(450);
    const docA = await documentState(page);
    await page.getByTestId('size-500').click();
    await expect(page.getByTestId('canvas-count')).toContainText('500 节点');
    await page.waitForTimeout(450);
    const docB = await documentState(page);
    expect(docB.id).not.toBe(docA.id);
    await page.getByTestId('size-100').click();
    await expect.poll(async () => (await documentState(page)).id).toBe(docA.id);
    expect(await documentState(page)).toEqual(docA);
    await page.getByTestId('size-500').click();
    await expect.poll(async () => (await documentState(page)).id).toBe(docB.id);
    expect(await documentState(page)).toEqual(docB);
    await context.close();
  }
});
