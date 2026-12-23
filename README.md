# react-spreadsheet-filter
set -eo pipefail
cd /home/claude/spreadsheet-filter
cat > README.md <<'E'
# React Spreadsheet Filter

An Excel-like column filter component for React with full TypeScript support.

[![npm](https://img.shields.io/npm/v/react-spreadsheet-filter)](https://www.npmjs.com/package/react-spreadsheet-filter)
[![downloads](https://img.shields.io/npm/dm/react-spreadsheet-filter)](https://www.npmjs.com/package/react-spreadsheet-filter)
[![license](https://img.shields.io/npm/l/react-spreadsheet-filter)](./LICENSE)

## Features

- 🔍 **Search** - find options as you type
- ✅ **Select All** - tick or untick from one checkbox
- ♾� **Lazy loading** - cursor-based pagination on scroll
- 🎛� **Two triggers** - column header icon or filter bar button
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

… (+56 more rows)
Response
≈ tailwindcss v4.3.5

Done in 141ms
ESM ⚡ Build success in 18ms
CJS ⚡ Build success in 18ms
DTS ⚡ Build success in 783ms
