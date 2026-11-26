/** JY-OS overlay/navigation components on Base UI: Tabs, Dialog, Menu, Tooltip. */
import * as React from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { X } from 'lucide-react';

export interface TabItem { value: string; label: string; content: React.ReactNode }
export function Tabs({ items }: { items: TabItem[] }) {
  return (
    <BaseTabs.Root defaultValue={items[0]?.value}>
      <BaseTabs.List activateOnFocus className="inline-flex gap-1 border-b border-jy-border">
        {items.map(it => (
          <BaseTabs.Tab key={it.value} value={it.value}
            className="px-3 py-1.5 text-sm text-jy-text-secondary border-b-2 border-transparent -mb-px cursor-pointer hover:text-jy-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring data-[active]:text-jy-brand-strong data-[active]:border-jy-brand">
            {it.label}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      {items.map(it => (
        <BaseTabs.Panel key={it.value} value={it.value} className="pt-4 text-sm text-jy-text">{it.content}</BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}

export function Dialog({ trigger, title, children, footer }: {
  trigger: React.ReactElement; title: string; children: React.ReactNode;
  footer?: (close: () => void) => React.ReactNode; // R1-05: render-prop gives real close behavior
}) {
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  return (
    <BaseDialog.Root open={open} onOpenChange={setOpen}>
      <BaseDialog.Trigger render={trigger} />
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-jy-overlay bg-jy-overlay" />
        <BaseDialog.Popup className="fixed z-jy-dialog left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(92vw,440px)] rounded-jy-lg border border-jy-border bg-jy-surface shadow-jy-3 outline-none">
          <div className="flex items-center justify-between px-4 py-3 border-b border-jy-border">
            <BaseDialog.Title className="text-sm font-semibold text-jy-text">{title}</BaseDialog.Title>
            <BaseDialog.Close className="inline-flex size-7 items-center justify-center rounded-jy-sm text-jy-text-muted hover:bg-jy-surface-2 hover:text-jy-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jy-focus-ring" aria-label="关闭">
              <X size={16} />
            </BaseDialog.Close>
          </div>
          <div className="px-4 py-4 text-sm text-jy-text-secondary">{children}</div>
          {footer ? <div className="flex justify-end gap-2 px-4 py-3 border-t border-jy-border">{footer(close)}</div> : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

export interface MenuItem { label: string; onSelect?: () => void; disabled?: boolean; danger?: boolean }
export function Menu({ trigger, items }: { trigger: React.ReactElement; items: MenuItem[] }) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner className="z-jy-dropdown outline-none" sideOffset={4}>
          <BaseMenu.Popup className="min-w-44 rounded-jy-md border border-jy-border bg-jy-surface p-1 shadow-jy-2 outline-none">
            <BaseMenu.List>
              {items.map((it, i) => (
                <BaseMenu.Item key={i} disabled={it.disabled} onClick={it.onSelect}
                  className={`cursor-pointer rounded-jy-sm px-2.5 py-1.5 text-sm outline-none data-[highlighted]:bg-jy-surface-2 ${it.danger ? 'text-jy-danger-text' : 'text-jy-text'}`}>
                  {it.label}
                </BaseMenu.Item>
              ))}
            </BaseMenu.List>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export function Tooltip({ content, children }: { content: string; children: React.ReactElement }) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner className="z-jy-overlay outline-none" sideOffset={6}>
          <BaseTooltip.Popup className="rounded-jy-sm border border-jy-border bg-jy-surface px-2 py-1 text-xs text-jy-text shadow-jy-2">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
