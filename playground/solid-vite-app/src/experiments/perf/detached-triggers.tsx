import type { JSX } from '@solidjs/web';
import { Menu } from '@base-ui/solid/menu';
import { Tooltip } from '@base-ui/solid/tooltip';
import { Popover } from '@base-ui/solid/popover';
import { Dialog } from '@base-ui/solid/dialog';
import { PreviewCard } from '@base-ui/solid/preview-card';
import menuDemoStyles from 'docs/src/app/(docs)/react/components/menu/demos/submenu/css-modules/index.module.css';
import tooltipDemoStyles from 'docs/src/app/(docs)/react/components/tooltip/demos/hero/css-modules/index.module.css';
import popoverDemoStyles from 'docs/src/app/(docs)/react/components/popover/demos/_index.module.css';
import dialogDemoStyles from 'docs/src/app/(docs)/react/components/dialog/demos/_index.module.css';
import previewCardDemoStyles from 'docs/src/app/(docs)/react/components/preview-card/demos/index.module.css';
import PerformanceBenchmark from './utils/benchmark';
import { SettingsPanel, usePersistedSettings } from './SettingsPanel';
import type { Settings } from './SettingsPanel';
import styles from './perf.module.css';

interface RowData {
  label: string;
  index: number;
}

const rowCount = 500;
const menuItemCount = 50;

const rows = Array.from({ length: rowCount }).map((_, i) => ({
  label: `Row ${i + 1}`,
  index: i + 1,
}));

const menuItems = Array.from({ length: menuItemCount }).map((_, i) => ({
  label: `Menu Item ${i + 1}`,
  index: i + 1,
}));

const rowMenuHandle = Menu.createHandle<RowData>();
const genericTooltipHandle = Tooltip.createHandle<RowData>();
const rowPopoverHandle = Popover.createHandle<RowData>();
const rowDialogHandle = Dialog.createHandle<RowData>();
const rowPreviewCardHandle = PreviewCard.createHandle<RowData>();

export default function PerfExperiment() {
  const [settings, setSettings] = usePersistedSettings();

  return (
    <div class={styles.container}>
      <h1>Initial render performance - detached triggers</h1>
      <SettingsPanel settings={settings()} onChange={setSettings} />
      <PerformanceBenchmark>
        <TestComponent settings={settings()} />
      </PerformanceBenchmark>
    </div>
  );
}

function TestComponent(props: { settings: Settings }) {
  return (
    <div>
      <div class={styles.rows}>
        {rows.map((row) => (
          <div class={styles.row}>
            <span class={styles.label}>{row.label}</span>
            <span class={styles.actions}>
              {props.settings.renderDialog && (
                <Dialog.Trigger
                  handle={rowDialogHandle}
                  payload={row}
                  class={styles.button}
                  data-id={row.index}
                >
                  Dialog
                </Dialog.Trigger>
              )}
              {props.settings.renderMenu && (
                <Menu.Trigger
                  handle={rowMenuHandle}
                  payload={row}
                  class={styles.button}
                  data-id={row.index}
                >
                  Menu
                </Menu.Trigger>
              )}
              {props.settings.renderPopover && (
                <Popover.Trigger
                  handle={rowPopoverHandle}
                  payload={row}
                  class={styles.button}
                  data-id={row.index}
                >
                  Popover
                </Popover.Trigger>
              )}

              {props.settings.renderPreviewCard && (
                <PreviewCard.Trigger
                  handle={rowPreviewCardHandle}
                  payload={row}
                  class={styles.button}
                  href="#"
                  data-id={row.index}
                  onClick={(event) => event.preventDefault()}
                >
                  Preview Card
                </PreviewCard.Trigger>
              )}
              {props.settings.renderTooltip && (
                <Tooltip.Trigger
                  handle={genericTooltipHandle}
                  payload={row}
                  class={styles.button}
                  data-id={row.index}
                >
                  Tooltip
                </Tooltip.Trigger>
              )}
            </span>
          </div>
        ))}
      </div>
      {props.settings.renderDialog && <StyledDialog />}
      {props.settings.renderMenu && <StyledMenu />}
      {props.settings.renderPopover && <StyledPopover />}
      {props.settings.renderPreviewCard && <StyledPreviewCard />}
      {props.settings.renderTooltip && <StyledTooltip />}
    </div>
  );
}

function StyledMenu() {
  return (
    <Menu.Root handle={rowMenuHandle}>
      {(state) => (
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} class={menuDemoStyles.Positioner}>
            <Menu.Popup class={menuDemoStyles.Popup}>
              <Menu.Arrow class={menuDemoStyles.Arrow}>
                <ArrowSvg />
              </Menu.Arrow>
              {state.payload && (
                <>
                  {menuItems.map((item) => (
                    <Menu.Item
                      onClick={() =>
                        console.log(`Clicked ${item.label} for ${state.payload?.label}`)
                      }
                      class={menuDemoStyles.Item}
                    >
                      {item.label} for {state.payload?.label}
                    </Menu.Item>
                  ))}
                </>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      )}
    </Menu.Root>
  );
}

function StyledPopover() {
  return (
    <Popover.Root handle={rowPopoverHandle}>
      {(state) => (
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} class={popoverDemoStyles.Positioner}>
            <Popover.Popup class={popoverDemoStyles.Popup}>
              <Popover.Arrow class={popoverDemoStyles.Arrow}>
                <ArrowSvg />
              </Popover.Arrow>
              {state.payload && <div>Popover for {state.payload?.label}</div>}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}

function StyledTooltip() {
  return (
    <Tooltip.Root handle={genericTooltipHandle}>
      {(state) =>
        state.payload ? (
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={10}>
              <Tooltip.Popup class={tooltipDemoStyles.Popup}>
                <Tooltip.Arrow class={tooltipDemoStyles.Arrow}>
                  <ArrowSvg />
                </Tooltip.Arrow>
                Tooltip for {state.payload?.label}
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        ) : null
      }
    </Tooltip.Root>
  );
}

function StyledDialog() {
  return (
    <Dialog.Root handle={rowDialogHandle}>
      {(state) =>
        state.payload ? (
          <Dialog.Portal>
            <Dialog.Backdrop class={dialogDemoStyles.Backdrop} />
            <Dialog.Popup class={dialogDemoStyles.Popup}>
              <Dialog.Title class={dialogDemoStyles.Title}>Dialog</Dialog.Title>
              <Dialog.Description class={dialogDemoStyles.Description}>
                Dialog content for {state.payload?.label}
              </Dialog.Description>
              <div class={dialogDemoStyles.Actions}>
                <Dialog.Close class={dialogDemoStyles.Button}>Close</Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        ) : null
      }
    </Dialog.Root>
  );
}

function StyledPreviewCard() {
  return (
    <PreviewCard.Root handle={rowPreviewCardHandle}>
      {(state) =>
        state.payload ? (
          <PreviewCard.Portal>
            <PreviewCard.Positioner sideOffset={8} class={previewCardDemoStyles.Positioner}>
              <PreviewCard.Popup class={previewCardDemoStyles.Popup}>
                <PreviewCard.Arrow class={previewCardDemoStyles.Arrow}>
                  <PreviewCardArrowSvg />
                </PreviewCard.Arrow>
                <div class={previewCardDemoStyles.PopupContent} style={{ width: 'max-content' }}>
                  <p class={previewCardDemoStyles.Summary}>Preview for {state.payload?.label}</p>
                </div>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        ) : null
      }
    </PreviewCard.Root>
  );
}

function ArrowSvg(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg width="20" height="10" viewBox="0 0 20 10" fill="none" {...props}>
      <path
        d="M9.66437 2.60207L4.80758 6.97318C4.07308 7.63423 3.11989 8 2.13172 8H0V10H20V8H18.5349C17.5468 8 16.5936 7.63423 15.8591 6.97318L11.0023 2.60207C10.622 2.2598 10.0447 2.25979 9.66437 2.60207Z"
        class={menuDemoStyles.ArrowFill}
      />
      <path
        d="M8.99542 1.85876C9.75604 1.17425 10.9106 1.17422 11.6713 1.85878L16.5281 6.22989C17.0789 6.72568 17.7938 7.00001 18.5349 7.00001L15.89 7L11.0023 2.60207C10.622 2.2598 10.0447 2.2598 9.66436 2.60207L4.77734 7L2.13171 7.00001C2.87284 7.00001 3.58774 6.72568 4.13861 6.22989L8.99542 1.85876Z"
        class={menuDemoStyles.ArrowOuterStroke}
      />
      <path
        d="M10.3333 3.34539L5.47654 7.71648C4.55842 8.54279 3.36693 9 2.13172 9H0V8H2.13172C3.11989 8 4.07308 7.63423 4.80758 6.97318L9.66437 2.60207C10.0447 2.25979 10.622 2.2598 11.0023 2.60207L15.8591 6.97318C16.5936 7.63423 17.5468 8 18.5349 8H20V9H18.5349C17.2998 9 16.1083 8.54278 15.1901 7.71648L10.3333 3.34539Z"
        class={menuDemoStyles.ArrowInnerStroke}
      />
    </svg>
  );
}

function PreviewCardArrowSvg(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg width="20" height="10" viewBox="0 0 20 10" fill="none" {...props}>
      <path
        d="M9.66437 2.60207L4.80758 6.97318C4.07308 7.63423 3.11989 8 2.13172 8H0V10H20V8H18.5349C17.5468 8 16.5936 7.63423 15.8591 6.97318L11.0023 2.60207C10.622 2.2598 10.0447 2.25979 9.66437 2.60207Z"
        class={previewCardDemoStyles.ArrowFill}
      />
      <path
        d="M8.99542 1.85876C9.75604 1.17425 10.9106 1.17422 11.6713 1.85878L16.5281 6.22989C17.0789 6.72568 17.7938 7.00001 18.5349 7.00001L15.89 7L11.0023 2.60207C10.622 2.2598 10.0447 2.2598 9.66436 2.60207L4.77734 7L2.13171 7.00001C2.87284 7.00001 3.58774 6.72568 4.13861 6.22989L8.99542 1.85876Z"
        class={previewCardDemoStyles.ArrowOuterStroke}
      />
      <path
        d="M10.3333 3.34539L5.47654 7.71648C4.55842 8.54279 3.36693 9 2.13172 9H0V8H2.13172C3.11989 8 4.07308 7.63423 4.80758 6.97318L9.66437 2.60207C10.0447 2.25979 10.622 2.2598 11.0023 2.60207L15.8591 6.97318C16.5936 7.63423 17.5468 8 18.5349 8H20V9H18.5349C17.2998 9 16.1083 8.54278 15.1901 7.71648L10.3333 3.34539Z"
        class={previewCardDemoStyles.ArrowInnerStroke}
      />
    </svg>
  );
}
