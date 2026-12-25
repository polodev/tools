import type { PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { makeCanvas } from '../../photo-editor/src/core/util'
import { UserError } from './kit'
import { BASE } from './router'

/** For looking at pages (pdf.js). */
export async function openPdf(file: Blob): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const at = `${location.origin}${BASE}pdfjs/`
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: `${at}cmaps/`, standardFontDataUrl: `${at}standard_fonts/`, wasmUrl: `${at}wasm/`,
    }).promise
  } catch (e) { throw explain(e) }
}

/** For changing them (pdf-lib). */
export async function editPdf(file: Blob) {
  const { PDFDocument } = await import('pdf-lib')
  try { return await PDFDocument.load(await file.arrayBuffer()) } catch (e) { throw explain(e) }
}

function explain(e: unknown) {
  const text = String(e)
  if (/password|encrypted/i.test(text)) return new UserError('This PDF is locked with a password. Remove the password first, then try again.')
  return new UserError('This file could not be opened as a PDF')
}

export async function renderPage(pdf: PDFDocumentProxy, n: number, size: { scale?: number; width?: number }) {
  const page = await pdf.getPage(n)
  const natural = page.getViewport({ scale: 1 })
  // Browsers fail silently on very large canvases, so stay below 32 megapixels.
  const scale = Math.min(size.scale ?? size.width! / natural.width, Math.sqrt(32e6 / (natural.width * natural.height)))
  const viewport = page.getViewport({ scale })
  const canvas = makeCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  await page.render({ canvas, viewport, background: '#fff' }).promise
  return { canvas, viewport, page }
}

export const pdfBlob = (b: Uint8Array) => new Blob([b as BlobPart], { type: 'application/pdf' })
