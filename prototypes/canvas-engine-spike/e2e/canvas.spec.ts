import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

type ProbeNode = { id: string; kind: string; title: string; x: number; y: number; width: number; height: number; text?: string; taskStatus?: string };
type ProbeDocument = { id: string; seed: number; scene: string; nodes: ProbeNode[]; edges: Array<{id: string;source: string;target: string}>; viewport: {x:number;y:number;zoom:number} };
declare global {
  interface Window { __canvasSpike?: { getDocument: () => ProbeDocument; getSelection: () => string[] }; }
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
async function nodePoint(page: Page, id: string, point: 'center' | 'header' | 'input' | 'output' | 'task'): Promise<{x:number;y:number}> {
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
    return { x: rect.left + v.x + x * zoom, y: rect.top + v.y + y * zoom };
  }, {id,point});
}
async function clickPort(page: Page, engine: typeof engines[number]['id'], id: string, direction: 'input'|'output') {
  if (engine === 'xyflow') {
    await page.locator('.react-flow__node[data-id="' + id + '"] .react-flow__handle[data-handleid="' + (direction === 'input' ? 'in' : 'out') + '"]').click();
  } else if (engine === 'hybrid') {
    await page.locator('.hybrid-node[data-node-id="' + id + '"] button[data-port="' + (direction === 'input' ? 'in' : 'out') + '"]').click();
  } else {
    const point = await nodePoint(page, id, direction === 'input' ? 'input' : 'output');
    await page.mouse.click(point.x, point.y);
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
    start = { x: box.x + Math.min(70, box.width / 2), y: box.y + 14 };
  } else start = await nodePoint(page, id, 'header');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 88, start.y + 52, { steps: 8 });
  await page.mouse.up();
}
async function editTextNode(page: Page, engine: typeof engines[number]['id'], id: string) {
  if (engine === 'pixi') {
    const point = await nodePoint(page, id, 'header');
    await page.mouse.dblclick(point.x, point.y);
  }
  const editor = engine === 'pixi'
    ? page.locator('.pixi-text-editor')
    : page.locator('[data-node-id="' + id + '"] textarea').first();
  await editor.waitFor();
  await editor.fill('R1 交互测试：自由创作文本，可不连接任何节点。');
  await page.locator('.canvas-caption strong').click();
  await page.waitForTimeout(400);
  await expect.poll(async () => (await documentState(page)).nodes.find((node) => node.id === id)?.text).toContain('R1 交互测试');
}
async function collectPerf(page: Page, engine: string, count: number) {
  await page.waitForTimeout(1050);
  const doc = await documentState(page);
  const counts = doc.nodes.reduce<Record<string, number>>((result, node) => { result[node.kind] = (result[node.kind] ?? 0) + 1; return result; }, {});
  const metrics = await page.locator('.right-panel .metric-row').allTextContents();
  const rendered = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemory: (navigator as Navigator & {deviceMemory?: number}).deviceMemory ?? null,
    fixtureHash: document.querySelector('[data-testid="fixture-hash"]')?.textContent ?? null,
    renderedNodes: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-rendered-node-count') ?? null,
    renderedGroups: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-rendered-group-count') ?? null,
    textureCount: document.querySelector('[data-testid="engine-surface"]')?.getAttribute('data-loaded-textures') ?? null,
  }));
  return { engine, count, seed: doc.seed, scene: doc.scene, typeCounts: counts, edgeCount: doc.edges.length, fixtureHash: rendered.fixtureHash, metrics, environment: rendered };
}

test('A/B/C use identical fixtures and record 100/500/1000 renderer samples', async ({ page }, testInfo) => {
  const samples: unknown[] = [];
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (const engine of engines) {
    if (engine.id !== 'xyflow') await page.getByTestId('engine-' + engine.id).click();
    else await page.getByTestId('engine-xyflow').click();
    await page.getByTestId('scene-select').selectOption('mixed');
    await page.getByTestId('size-100').click();
    await expect(page.getByTestId('engine-surface')).toBeVisible();
    if (engine.id !== 'xyflow') await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-engine-ready','true');
    for (const count of [100, 500, 1000]) {
      const start = await page.evaluate(() => performance.now());
      await page.getByTestId('size-' + count).click();
      await expect(page.getByTestId('canvas-count')).toContainText(count + ' 节点');
      if (engine.id !== 'xyflow') await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-engine-ready','true');
      await expect.poll(async () => (await documentState(page)).nodes.length).toBe(count);
      const rendered = await page.evaluate((started) => performance.now() - started, start);
      const sample = await collectPerf(page, engine.id, count);
      samples.push({ ...sample, selectionChangeToReadyMs: rendered });
      const nodeTotal = Object.values(sample.typeCounts as Record<string, number>).reduce((a,b)=>a+b,0);
      expect(nodeTotal).toBe(count);
      for (const kind of ['group','text','image','reference','modelTask','output']) expect(sample.typeCounts).toHaveProperty(kind);
    }
    await page.getByTestId('size-100').click();
    await page.getByTestId('scene-select').selectOption('media-dense');
    const doc = await documentState(page);
    const mediaCount = doc.nodes.filter((node) => node.kind === 'image' || node.kind === 'reference').length;
    expect(mediaCount / doc.nodes.length).toBeGreaterThanOrEqual(.55);
    if (engine.id === 'pixi') {
      await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-loaded-textures','4');
      await expect(page.getByTestId('engine-surface')).toHaveAttribute('data-rendered-group-count','8');
    } else {
      expect(await page.locator('.node-card.node-group').count()).toBeGreaterThan(0);
      expect(await page.locator('.node-image').count()).toBeGreaterThan(0);
    }
  }
  const artifact = {
    suite: 'UI-04-TECH-R1',
    capturedAt: new Date().toISOString(),
    runner: 'GitHub Actions Windows Hosted Runner',
    browser: await page.evaluate(() => navigator.userAgent),
    sampleDefinition: '100/500/1000 nodes; same seed 20261130; mixed scene; Frame P50/P95 and interaction-next-frame samples are UI-side summaries, not physical input-to-paint latency.',
    samples,
    unavailable: ['GPU utilization','GPU memory','OS process CPU/memory breakdown','physical input-to-paint latency'],
  };
  const path = resolve(process.cwd(), 'artifacts', 'ui04-tech-performance.json');
  await mkdir(resolve(process.cwd(), 'artifacts'), { recursive: true });
  await writeFile(path, JSON.stringify(artifact, null, 2), 'utf8');
  await testInfo.attach('ui04-tech-performance.json', { path, contentType: 'application/json' });
});

test('A/B/C complete the same core editing and relation interactions', async ({ page }) => {
  for (const engine of engines) {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await readyEngine(page, engine.id);
    await page.getByTestId('scene-select').selectOption('free');
    await page.getByTestId('size-100').click();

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

    // Real port clicks: invalid image->output is rejected, image->task and task->output are accepted.
    await page.getByTestId('add-image').click();
    await page.getByTestId('add-modelTask').click();
    await page.getByTestId('add-output').click();
    doc = await documentState(page);
    const imageNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'image').at(-1)!;
    const taskNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'modelTask').at(-1)!;
    const outputNode = doc.nodes.filter((node) => node.id.startsWith('user-') && node.kind === 'output').at(-1)!;
    const initialEdges = doc.edges.length;
    await clickPort(page, engine.id, imageNode.id, 'output');
    await clickPort(page, engine.id, outputNode.id, 'input');
    await expect(page.getByTestId('status-notice')).toContainText('端口类型不兼容');
    expect((await documentState(page)).edges).toHaveLength(initialEdges);
    await clickPort(page, engine.id, imageNode.id, 'output');
    await clickPort(page, engine.id, taskNode.id, 'input');
    await expect.poll(async () => (await documentState(page)).edges.length).toBe(initialEdges + 1);
    await clickPort(page, engine.id, taskNode.id, 'output');
    await clickPort(page, engine.id, outputNode.id, 'input');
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
      await page.locator('.react-flow__node[data-id="' + taskNode.id + '"] button').click();
    } else if (engine.id === 'hybrid') {
      await page.locator('.hybrid-node[data-node-id="' + taskNode.id + '"] button:not(.dom-port)').click();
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
    const countBeforeDelete = doc.nodes.length;
    await page.getByTestId('delete-selected').click();
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(countBeforeDelete - 1);
    await page.getByTestId('undo').click();
    await expect.poll(async () => (await documentState(page)).nodes.length).toBe(countBeforeDelete);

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
