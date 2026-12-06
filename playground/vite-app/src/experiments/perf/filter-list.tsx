import { Menu } from '@base-ui/react/menu';
import { Select } from '@base-ui/react/select';
import styles from './perf.module.css';

/**
 * A filterable Menu and Select with long, unvirtualized lists, for `compare --scenario filter`.
 * The item count comes from `localStorage['base-ui:perf-filter-items']` (default 500). Every 50th
 * item contains "match", so that query hides 98% of the list. The Solid app has the same page.
 */
export default function FilterList() {
  const count = readItemCount();
  const items = Array.from({ length: count }, (_, i) => {
    const label = i % 50 === 0 ? `Item ${i + 1} match` : `Item ${i + 1}`;
    return { value: `item-${i + 1}`, label };
  });

  return (
    <div className={styles.container}>
      <h1>Filtering long lists ({count} items)</h1>
      <Menu.FilterProvider>
        <Menu.Root>
          <Menu.Trigger data-testid="menu-trigger">Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter menu" data-testid="menu-input" />
                <Menu.List>
                  {items.map((item) => (
                    <Menu.Item key={item.value}>{item.label}</Menu.Item>
                  ))}
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
      <Select.FilterProvider>
        <Select.Root items={items}>
          <Select.Trigger data-testid="select-trigger">
            <Select.Value placeholder="Select" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Input aria-label="Filter select" data-testid="select-input" />
                <Select.List>
                  {items.map((item) => (
                    <Select.Item key={item.value} value={item.value}>
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Select.FilterProvider>
    </div>
  );
}

function readItemCount() {
  try {
    const value = Number(localStorage.getItem('base-ui:perf-filter-items'));
    return Number.isInteger(value) && value > 0 ? value : 500;
  } catch {
    return 500;
  }
}
