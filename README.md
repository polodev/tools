# Photo

A quick photo and screenshot editor that runs in the browser: https://polodev.github.io/photo/

Paste, drop or open an image, edit it, then copy it back to the clipboard or download it as PNG, JPG, WebP or PDF. Images are never uploaded.

- **Photo:** crop, rotate, mirror, straighten, resize, light and color, filters
- **Annotate:** arrow, line, box, circle, pen, highlighter, text (English and Bangla), numbered steps, blur / pixelate / solid cover, images on top
- **Everywhere:** undo and redo, zoom, touch, keyboard shortcuts (hover a tool to see its key)

## Develop

```sh
npm install
npm run dev
npm run build
```

Every push to `main` is deployed to GitHub Pages.

## How it is put together

React, TypeScript, Vite, [Fabric.js](https://fabricjs.com) for objects on the canvas, and a WebGL2 shader for color.

| Folder | What is in it |
| --- | --- |
| `src/core` | The editor itself: document, history, export, color pipeline. No React. |
| `src/objects` | Things you can put on a photo (arrow, ink, redaction...). |
| `src/tools` | One file per tool. `index.ts` is the list shown in the rail. |
| `src/ui` | Layout, panels, keyboard, clipboard and drag-and-drop. |

**Add a tool:** create a file in `src/tools` that exports a `Tool` (see `src/core/types.ts`) and add it to the list in `src/tools/index.ts`. The button, shortcut, side panel, undo and export follow from that. `shapes.ts` is a good one to copy.

**Add a filter:** add one line to `src/core/filters.ts`.

**Add an adjustment:** add the field to `Adjust` in `types.ts`, use it in the shader in `pipeline.ts`, and list the slider in `AdjustPanel`.
