import { Menu, type MenuItemConstructorOptions } from 'electron';

/**
 * UI-04-MENU-I18N-01: Chinese application menu for the JY-OS desktop workbench.
 *
 * Electron's built-in Windows menu showed File / Edit / View / Window in English.
 * This template is a 1:1 translation of Electron 45's actual default menu
 * (verified at runtime: 4 top-level menus, 22 items). Every item keeps its native
 * `role`, so all original behaviour and standard keyboard shortcuts are preserved
 * by Electron itself — no click handlers, no accelerators redefined, no items added
 * or removed. Only the display labels change.
 */
const template: MenuItemConstructorOptions[] = [
  {
    label: '文件',
    role: 'fileMenu',
    submenu: [
      { label: '退出', role: 'quit' },
    ],
  },
  {
    label: '编辑',
    role: 'editMenu',
    submenu: [
      { label: '撤销', role: 'undo' },
      { label: '重做', role: 'redo' },
      { type: 'separator' },
      { label: '剪切', role: 'cut' },
      { label: '复制', role: 'copy' },
      { label: '粘贴', role: 'paste' },
      { label: '删除', role: 'delete' },
      { type: 'separator' },
      { label: '全选', role: 'selectAll' },
    ],
  },
  {
    label: '视图',
    role: 'viewMenu',
    submenu: [
      { label: '重新加载', role: 'reload' },
      { label: '强制重新加载', role: 'forceReload' },
      { label: '切换开发者工具', role: 'toggleDevTools' },
      { type: 'separator' },
      { label: '实际大小', role: 'resetZoom' },
      { label: '放大', role: 'zoomIn' },
      { label: '缩小', role: 'zoomOut' },
      { type: 'separator' },
      { label: '切换全屏', role: 'togglefullscreen' },
    ],
  },
  {
    label: '窗口',
    role: 'windowMenu',
    submenu: [
      { label: '最小化', role: 'minimize' },
      { label: '缩放', role: 'zoom' },
      { label: '关闭', role: 'close' },
    ],
  },
];

/** Install the Chinese application menu. Called once from app.whenReady(). */
export function installChineseMenu(): void {
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
