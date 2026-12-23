# React Spreadsheet Filter

An Excel-like column filter component for React with full TypeScript support.

[![npm](https://img.shields.io/npm/v/react-spreadsheet-filter)](https://www.npmjs.com/package/react-spreadsheet-filter)
[![downloads](https://img.shields.io/npm/dm/react-spreadsheet-filter)](https://www.npmjs.com/package/react-spreadsheet-filter)
[![license](https://img.shields.io/npm/l/react-spreadsheet-filter)](./LICENSE)

## Features

- 🔍 **Search** - find options as you type
- ✅ **Select All** - tick or untick from one checkbox
- ♾️ **Lazy loading** - cursor-based pagination on scroll
- 🎛️ **Two triggers** - column header icon or filter bar button
- 🎨 **Themeable** - colors through CSS variables
- 💪 **TypeScript** - type definitions included

## Installation

```bash
npm install react-spreadsheet-filter
```

## Usage

```tsx
import { useState } from 'react';
import { SpreadsheetFilter } from 'react-spreadsheet-filter';
import 'react-spreadsheet-filter/styles.css';

const options = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
];

export function Example() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <SpreadsheetFilter
      label="Status"
      options={options}
      selectedValues={selected}
      onApply={setSelected}
      trigger="button"
    />
  );
}
```

An empty array from `onApply` means "no filter".

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | required | Column name |
| `selectedValues` | `string[]` | required | Applied values |
| `onApply` | `(values: string[]) => void` | required | Called on Apply |
| `options` | `{ value, label }[]` | `[]` | Static options |
| `loadOptions` | `(query, cursor) => Promise<{ options, nextCursor? }>` | - | Server-side options |
| `onClearAll` | `() => void` | calls `onApply([])` | Called on Clear All |
| `trigger` | `'icon' \| 'button'` | `'icon'` | Trigger style |
| `className` | `string` | `''` | Button trigger classes |
| `placeholder` | `string` | `All {label}s` | Button text when empty |
| `selectionLabel` | `(count) => string` | `{count} selected` | Button text when filtered |

Keep `options`, `loadOptions` and `selectedValues` stable (state, `useMemo`,
`useCallback` or constants).

## Theming

Override `--bg --surface --s2 --b --b2 --tx --tx-muted --dim` in your `:root`.

## Known limitation

With `loadOptions`, unticking an item before all pages are loaded applies only
the other loaded values.

## License

MIT
