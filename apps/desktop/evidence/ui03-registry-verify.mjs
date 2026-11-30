/**
 * UI-03 module registry / page resolver verification.
 * Run from apps/desktop: pnpm verify:ui03
 * Uses Node's built-in assertions and the Node 22 TypeScript type-stripper;
 * no test framework or additional dependency is introduced.
 */
import assert from 'node:assert/strict';
import { appendFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_ITEMS,
  MODULE_DEFINITIONS,
  MODULE_GROUP_DEFINITIONS,
  MODULE_REGISTRY_ISSUES,
  NAV_GROUPS,
  SETTINGS_GROUP_LABEL,
  SETTINGS_ITEM,
  WORKBENCH_ENTRY_GROUPS,
  buildModuleRegistry,
  findGroupLabel,
  findNavItem
} from '../src/renderer/state/moduleRegistry.ts';
import { resolveModulePage } from '../src/renderer/state/pageResolver.ts';

const output = resolve(fileURLToPath(new URL('.', import.meta.url)), 'ui03-registry-verify.jsonl');
const records = [];
writeFileSync(output, '');

function record(id, action, expected, actual, run) {
  let result = 'PASS';
  let error;
  try {
    run();
  } catch (cause) {
    result = 'FAIL';
    error = cause instanceof Error ? cause.message : String(cause);
  }
  const entry = { id, action, expected, actual, result, ...(error ? { error } : {}), iso: new Date().toISOString() };
  records.push(entry);
  appendFileSync(output, JSON.stringify(entry) + '\n');
  console.log(JSON.stringify(entry));
}

const expectedIds = [
  'workbench', 'canvas', 'image', 'video', 'outfit', 'detail',
  'agent', 'skills', 'mcp', 'assets', 'settings'
];
const expectedGroups = [
  ['workspace', '工作区'],
  ['creation', '创作工具'],
  ['intelligence', '智能与扩展'],
  ['resources', '资源']
];
const expectedBreadcrumbs = {
  workbench: '工作区',
  canvas: '创作工具',
  image: '创作工具',
  video: '创作工具',
  outfit: '创作工具',
  detail: '创作工具',
  agent: '智能与扩展',
  skills: '智能与扩展',
  mcp: '智能与扩展',
  assets: '资源',
  settings: '系统'
};

record('U03-01-ids', '导航 ID 与顺序', expectedIds, ALL_ITEMS.map(item => item.id), () => {
  assert.deepEqual(ALL_ITEMS.map(item => item.id), expectedIds);
  assert.equal(new Set(ALL_ITEMS.map(item => item.id)).size, ALL_ITEMS.length);
  assert.deepEqual(MODULE_DEFINITIONS.map(item => item.id), expectedIds);
});

record('U03-02-groups', '导航分组与分组顺序', expectedGroups, NAV_GROUPS.map(group => [group.id, group.label]), () => {
  assert.deepEqual(NAV_GROUPS.map(group => [group.id, group.label]), expectedGroups);
  assert.equal(NAV_GROUPS.flatMap(group => group.items).length, 10);
  assert.equal(MODULE_GROUP_DEFINITIONS.length, 4);
});

record('U03-03-breadcrumbs', '所有页面面包屑分组', expectedBreadcrumbs, Object.fromEntries(ALL_ITEMS.map(item => [item.id, findGroupLabel(item.id)])), () => {
  for (const [id, expected] of Object.entries(expectedBreadcrumbs)) {
    assert.equal(findGroupLabel(id), expected, `breadcrumb mismatch: ${id}`);
  }
  assert.equal(findGroupLabel('not-registered'), undefined);
});

const workbenchIds = WORKBENCH_ENTRY_GROUPS.flatMap(entry => entry.group.items.map(item => item.id));
record('U03-04-workbench-sidebar', '工作台入口与侧栏模块数据一致', expectedIds.slice(1, 9), workbenchIds, () => {
  assert.deepEqual(workbenchIds, expectedIds.slice(1, 9));
  for (const entry of WORKBENCH_ENTRY_GROUPS) {
    for (const item of entry.group.items) {
      assert.equal(findNavItem(item.id), item);
    }
  }
});

record('U03-05-settings', 'Settings 位置和导航元数据', 'footer/settings/系统', {
  placement: SETTINGS_ITEM.navigation,
  groupLabel: SETTINGS_GROUP_LABEL,
  inGroups: NAV_GROUPS.some(group => group.items.some(item => item.id === 'settings'))
}, () => {
  assert.equal(SETTINGS_ITEM.id, 'settings');
  assert.deepEqual(SETTINGS_ITEM.navigation, { kind: 'settings', breadcrumbGroup: '系统' });
  assert.equal(SETTINGS_GROUP_LABEL, '系统');
  assert.equal(NAV_GROUPS.some(group => group.items.some(item => item.id === 'settings')), false);
  assert.equal(ALL_ITEMS.includes(SETTINGS_ITEM), true);
});

record('U03-06-planned', '未实现模块保持规划中状态', '除工作台外其余 10 项 planned', ALL_ITEMS.filter(item => item.status === 'planned').map(item => item.id), () => {
  assert.equal(ALL_ITEMS.find(item => item.id === 'workbench')?.status, undefined);
  assert.equal(ALL_ITEMS.filter(item => item.status === 'planned').length, 10);
});

const testPage = () => null;
const completePages = { workbench: testPage, placeholder: testPage };
record('U03-07-page-resolution', '工作台与占位页面解析', ['workbench', 'placeholder'], {
  workbench: resolveModulePage('workbench', ALL_ITEMS, completePages).status,
  placeholder: resolveModulePage('image', ALL_ITEMS, completePages).status
}, () => {
  assert.equal(resolveModulePage('workbench', ALL_ITEMS, completePages).status, 'resolved');
  assert.equal(resolveModulePage('image', ALL_ITEMS, completePages).status, 'resolved');
});

record('U03-08-missing-page', '缺失页面注册安全回退', 'missing-page', resolveModulePage('image', ALL_ITEMS, { workbench: testPage }).status, () => {
  const result = resolveModulePage('image', ALL_ITEMS, { workbench: testPage });
  assert.equal(result.status, 'missing-page');
  if (result.status === 'missing-page') assert.equal(result.module.id, 'image');
});

record('U03-09-unknown-module', '未知模块 ID 安全回退', 'unknown-module', resolveModulePage('not-registered', ALL_ITEMS, completePages).status, () => {
  assert.equal(resolveModulePage('not-registered', ALL_ITEMS, completePages).status, 'unknown-module');
});

const duplicate = { ...MODULE_DEFINITIONS[0], label: '重复定义' };
const duplicateRegistry = buildModuleRegistry([MODULE_DEFINITIONS[0], duplicate], MODULE_GROUP_DEFINITIONS);
record('U03-10-duplicate-id', '重复模块 ID 的确定性保护', 'first wins + issue', {
  modules: duplicateRegistry.modules.map(item => item.id),
  issues: duplicateRegistry.issues
}, () => {
  assert.equal(duplicateRegistry.modules.length, 1);
  assert.ok(duplicateRegistry.issues.includes('duplicate-module:workbench'));
});

const unknownGroup = {
  ...MODULE_DEFINITIONS[0],
  id: 'unknown-group-probe',
  navigation: { kind: 'group', groupId: 'not-registered' }
};
const unknownGroupRegistry = buildModuleRegistry([unknownGroup], MODULE_GROUP_DEFINITIONS);
record('U03-11-unknown-group', '未知导航分组注册检查', 'issue reported', unknownGroupRegistry.issues, () => {
  assert.ok(unknownGroupRegistry.issues.includes('unknown-group:unknown-group-probe:not-registered'));
});

record('U03-12-registry-integrity', '正式注册表无配置错误', [], MODULE_REGISTRY_ISSUES, () => {
  assert.deepEqual(MODULE_REGISTRY_ISSUES, []);
});

const tally = records.reduce((summary, item) => {
  summary[item.result] = (summary[item.result] ?? 0) + 1;
  return summary;
}, {});
const summary = { id: 'SUITE_RESULT', ...tally, total: records.length, output, timestamp: new Date().toISOString() };
appendFileSync(output, JSON.stringify(summary) + '\n');
console.log('SUITE_RESULT ' + JSON.stringify(summary));
if ((tally.FAIL ?? 0) > 0) process.exitCode = 1;
