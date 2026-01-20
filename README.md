# FTokens - Figma Design Tokens Exporter

A powerful Figma plugin that exports your design tokens (variables) to multiple formats including **Mantine Theme.ts**, **Global CSS**, and **JSON**.

## ✨ Features

- 🎨 **Export to Mantine Theme** - Generate a complete Mantine v7 theme with color palettes, spacing, radius, and CSS variable resolvers
- 🎯 **Export to Global CSS** - Create CSS custom properties for all your design tokens with automatic light/dark mode support
- 📦 **Export to JSON** - Get a comprehensive JSON dump of all variables, collections, and modes for custom processing
- 🌓 **Automatic Light/Dark Mode** - Intelligently handles multi-mode collections for seamless theming
- 🔄 **Alias Resolution** - Automatically resolves variable aliases to their actual values
- ⚡ **All Variables Included** - No filtering! Exports ALL color primitives, semantic tokens, and numeric values

## 🚀 Quick Start

### Installation

1. Clone this repository:
   ```bash
   git clone <your-repo-url>
   cd ftokens
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the plugin:
   ```bash
   npm run build
   ```

4. Load in Figma:
   - Open Figma Desktop
   - Go to **Plugins** → **Development** → **Import plugin from manifest...**
   - Select the `manifest.json` file from this directory

### Usage

1. Open your Figma file with design variables
2. Run the plugin: **Plugins** → **ftokens**
3. Choose your export format:
   - **Export JSON** - Complete variable data in JSON format
   - **Export Theme.ts** - Mantine theme file for React/Next.js projects
   - **Export Global.css** - CSS custom properties for any project
4. Copy the output and use it in your project!

## 📁 Project Structure

```
ftokens/
├── code.ts           # Main plugin logic (runs in Figma sandbox)
├── ui.html           # Plugin UI (runs in iframe)
├── manifest.json     # Figma plugin configuration
├── package.json      # Dependencies and scripts
├── tsconfig.json     # TypeScript configuration
└── AGENTS.md         # Developer guide for plugin development
```

## 🎨 How It Works

### Collections & Modes

The plugin intelligently identifies your variable collections:

- **Primitives Collection** - Single-mode collection containing color palettes (e.g., blue/blue-0 through blue/blue-9)
- **Tokens Collection** - Multi-mode collection with semantic tokens that have Light and Dark modes
- **Numeric Tokens** - FLOAT variables for spacing, radius, padding, etc.

### Variable Naming Conventions

**Color Primitives**: Follow the pattern `colorName/colorName-index`
- Examples: `blue/blue-0`, `gray/gray-5`, `red/red-9`
- Exported as Mantine color tuples (10 shades per color)

**Semantic Tokens**: Any naming structure works
- Examples: `Background/default`, `Text/Primary/default`, `Border/Error/default`
- Exported as CSS custom properties with prefixes: `--background-default`, `--text-primary-default`

**Numeric Tokens**: Any FLOAT variable
- Examples: `Spacing/spacing-sm`, `Radius/radius-lg`, `Padding/padding-md`
- Exported with their category and px units

### Alias Resolution

The plugin automatically resolves variable aliases:
```typescript
// If Text/Primary/default aliases to primary/primary-color-6
// Output: --text-primary-default: #4c6ef5
```

## 📤 Export Formats

### 1. Mantine Theme.ts

Generates a complete Mantine v7 theme file:

```typescript
'use client';

import { createTheme, type MantineColorsTuple, type CSSVariablesResolver } from '@mantine/core';
import { components } from './theme-components';

// Primitive color palettes
const blue: MantineColorsTuple = [ /* 10 shades */ ];
const gray: MantineColorsTuple = [ /* 10 shades */ ];
// ... all color palettes

export const theme = createTheme({
  primaryColor: 'primary',
  colors: { blue, gray, /* ... */ },
  radius: { sm: '4px', md: '8px', /* ... */ },
  spacing: { xs: '4px', sm: '8px', /* ... */ },
  // ... other tokens
});

export const resolver: CSSVariablesResolver = (theme) => ({
  variables: { /* ... */ },
  light: { /* light mode tokens */ },
  dark: { /* dark mode tokens */ },
});
```

**Usage in Next.js/React:**
```tsx
import { MantineProvider } from '@mantine/core';
import { theme, resolver } from './theme';

function App() {
  return (
    <MantineProvider theme={theme} cssVariablesResolver={resolver}>
      {/* Your app */}
    </MantineProvider>
  );
}
```

### 2. Global CSS

Generates CSS custom properties for all tokens:

```css
:root {
  /* Primitive Colors */
  --blue-blue-0: #e7f5ff;
  --blue-blue-1: #d0ebff;
  /* ... */
  
  /* Numeric Tokens */
  --spacing-spacing-sm: 8px;
  --radius-radius-md: 8px;
  /* ... */
  
  /* Semantic Tokens (Light Mode) */
  --background-default: #f6f7f8;
  --text-default: #212529;
  /* ... */
}

[data-theme="dark"] {
  /* Dark mode overrides */
  --background-default: #212b41;
  --text-default: #f3f6f7;
  /* ... */
}
```

**Usage in HTML:**
```html
<body data-theme="light">
  <div style="background: var(--background-default); color: var(--text-default)">
    Hello World
  </div>
</body>
```

### 3. JSON Export

Complete variable data for custom processing:

```json
{
  "collections": [
    {
      "id": "VariableCollectionId:5581:1514",
      "name": "Primitives",
      "modes": [{ "modeId": "5581:0", "name": "Light" }]
    }
  ],
  "variables": [
    {
      "id": "VariableID:5581:1515",
      "name": "blue/blue-0",
      "resolvedType": "COLOR",
      "collectionId": "VariableCollectionId:5581:1514",
      "values": {
        "5581:0": {
          "raw": { "r": 0.906, "g": 0.961, "b": 1, "a": 1 },
          "resolved": "#e7f5ff"
        }
      }
    }
  ]
}
```

## 🛠️ Development

### Commands

- `npm run dev` - Watch mode for development
- `npm run build` - Production build
- `npm run watch` - Alias for dev mode

### Making Changes

1. Edit `code.ts` for plugin logic (Figma API interactions)
2. Edit `ui.html` for the plugin interface
3. Run `npm run build` to compile
4. Reload the plugin in Figma

### Architecture

See [AGENTS.md](./AGENTS.md) for detailed development guide including:
- Figma Plugin API constraints
- Communication between Main and UI threads
- Best practices and performance tips
- Testing strategies

## 🤝 Contributing

Contributions are welcome! Please ensure:
- TypeScript compiles with no errors
- Code follows the patterns in AGENTS.md
- No console.log left in production code
- Bump manifest.json version for releases

## 📝 License

MIT License - feel free to use this in your projects!

## 🐛 Issues & Support

Found a bug or have a feature request? Please open an issue on GitHub.

---

**Made with ❤️ for the Figma design community**
