# Figma Plugin Development Guide

This repository contains a **Figma Plugin**. All changes and development workflows must adhere to the constraints and best practices of the Figma Plugin API.

## 1. Environment & Tech Stack
- **Runtime**: The plugin runs in two separate environments:
  - **Main Thread (`code.ts`)**: Runs in a JavaScript sandbox (QuickJS). It has access to the `figma` global object (Scene Graph) but **no DOM access** and **no network access** (unless routed through UI).
  - **UI Thread (`ui.html`)**: Runs in an `<iframe>`. It has full DOM and browser API access but **no access to the Figma Scene Graph**.
- **Language**: TypeScript is strictly required. Use strict mode.
- **Bundler**: Vite or Webpack (Vite is preferred for speed).
- **Framework**: React is preferred for the UI logic.
- **Styling**: Use CSS Variables or a library like `figma-plugin-ds` to match Figma's native UI aesthetic (Inter font, specific grays/blues).

## 2. Communication Architecture
Communication between the Main Thread and UI Thread is essentially `Client <-> Server`.
- **Async by default**: All communication is asynchronous using `postMessage`.
- **Typed Messages**: Always define a strict schema for messages.
  ```typescript
  // approaches/types.ts
  export type PluginAction = 
    | { type: 'CREATE_RECTANGLES'; count: number }
    | { type: 'NOTIFY_USER'; message: string };
  ```
- **Error Handling**: The Main Thread should catch errors and send specific error messages back to the UI to notify the user.

## 3. Best Practices & Constraints

### Performance
- **Minimize Scene Traversal**: traversing the document (`figma.root.findAll`) is expensive. Use `findOne` or limit scope to `figma.currentPage.selection` whenever possible.
- **Batch Operations**: If creating many nodes, batch the operations to avoid repetitive re-renders.
- **Async Logic**: The main thread allows `async/await`. Use it for non-blocking operations, but remember the plugin shuts down if the code finishes execution synchronously without a `figma.ui.show()` or keeping the event loop alive.

### Security
- **No External Scripts**: You cannot load external scripts (CDN) in the UI html immediately due to CSP in some contexts, though Figma relaxed this. Ideally, bundle everything.
- **SVG Handling**: Sanitize any SVGs or HTML content injected into the UI.

### UI/UX
- **Native Look & Feel**: The plugin should feel like a part of Figma.
  - Font: Inter (Google Fonts).
  - Colors: Use Figma's system colors (e.g., `#18A0FB` for primary actions).
- ** responsive**: The UI usually has a fixed or resizable width. Handle resizing gracefully.

## 4. Development Workflow

### Commands
- `npm run dev`: Starts the compiler in watch mode.
- `npm run build`: Creates the production `dist/` bundle (usually inlining assets).

### Testing
- **Mocking Figma**: The `figma` global is not available in standard test runners (Vitest/Jest). You MUST mock it.
  - Use `figma-plugin-typings` for TypeScript support.
  - Create a setup file that mocks `figma.viewport`, `figma.createRectangle`, etc.
- **Unit Tests**: Focus on business logic (e.g., color conversion, node positioning algorithms) separated from the `figma` API calls.
- **E2E**: Manual testing in Figma Desktop App is usually required.

## 5. Directory Structure Convention
```
/src
  /main       # Logic interacting with Figma API (code.ts)
  /ui         # React/HTML code for the iframe (ui.tsx)
  /shared     # Shared Types and Utilities
  /assets     # Icons, images
manifest.json # Critical plugin configuration
```

## 6. Checklist for PRs
- [ ] `manifest.json` version bumped if releasing.
- [ ] No `console.log` left in `code.ts` (can spam Figma console).
- [ ] TypeScript compiles with no errors.
- [ ] UI is responsive and matches Figma's dark/light mode preference (if supported).