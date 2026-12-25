/**
 * The one list of tools. The home page, tabs, search, breadcrumbs, page titles,
 * favicons and URLs are all made from it.
 *
 * To add a tool: add an entry here, an icon in icons.ts, and src/tools/<id>.tsx.
 */
export interface Category { id: string; name: string; color: string }
export interface ToolInfo { id: string; name: string; about: string; category: string; words?: string; ownPage?: boolean }

export const CATEGORIES: Category[] = [
  { id: 'photo', name: 'Photo', color: '#cf3a20' },
  { id: 'pdf', name: 'PDF', color: '#1f5fbf' },
  { id: 'scan', name: 'QR & barcode', color: '#6d3fb0' },
  { id: 'text', name: 'Text', color: '#1a7a4c' },
  { id: 'focus', name: 'Focus', color: '#0b6e75' },
  { id: 'everyday', name: 'Everyday', color: '#9a5b00' },
  { id: 'developer', name: 'Developer', color: '#42505c' },
]

export const TOOLS: ToolInfo[] = [
  { id: 'photo-editor', category: 'photo', name: 'Photo editor', about: 'Crop, rotate, annotate or blur a photo, then copy or download it.', words: 'screenshot arrow resize filter paste image draw', ownPage: true },
  { id: 'image-compressor', category: 'photo', name: 'Compress & convert', about: 'Make images smaller, or under a set KB. JPG, PNG, WebP and iPhone HEIC.', words: 'image reduce size kb heic jpg png webp converter resize optimize' },
  { id: 'passport-photo', category: 'photo', name: 'Passport photo', about: 'Crop to passport, visa or job form size and print many on one sheet.', words: 'visa stamp size job application teletalk signature print' },
  { id: 'image-to-text', category: 'photo', name: 'Image to text', about: 'Pull English text out of a photo or screenshot.', words: 'ocr english scan extract copy' },

  { id: 'pdf-organizer', category: 'pdf', name: 'Merge & split', about: 'Join PDFs, pull pages out, reorder, rotate or delete them.', words: 'pdf merge split combine extract delete rotate pages reorder join' },
  { id: 'pdf-compress', category: 'pdf', name: 'Compress PDF', about: 'Shrink a PDF so it fits an email or an upload limit.', words: 'pdf reduce size smaller kb mb' },
  { id: 'pdf-sign', category: 'pdf', name: 'Sign PDF', about: 'Draw or upload your signature and place it on any page.', words: 'pdf signature esign' },
  { id: 'image-to-pdf', category: 'pdf', name: 'Images to PDF', about: 'Turn photos or scans into one PDF.', words: 'jpg to pdf png convert scan' },
  { id: 'pdf-to-image', category: 'pdf', name: 'PDF to images', about: 'Save every page as a JPG or PNG.', words: 'pdf to jpg png convert' },

  { id: 'qr-code', category: 'scan', name: 'QR code', about: 'Make a QR code for a link, Wi-Fi or contact.', words: 'qr wifi generator maker vcard whatsapp' },
  { id: 'barcode', category: 'scan', name: 'Barcode', about: 'Make product and label barcodes, one or a whole list.', words: 'ean upc code128 code39 label generator' },
  { id: 'code-scanner', category: 'scan', name: 'Scan a code', about: 'Read a QR code or barcode with the camera or from an image.', words: 'qr barcode reader scanner camera decode' },

  { id: 'bijoy-unicode', category: 'text', name: 'Bijoy ↔ Unicode', about: 'Convert old Bijoy (SutonnyMJ) Bangla to Unicode and back.', words: 'bangla bengali sutonnymj avro converter ansi' },
  { id: 'word-counter', category: 'text', name: 'Word counter', about: 'Count words and characters, change case, tidy up spaces.', words: 'letter character case uppercase lowercase title count' },

  { id: 'pomodoro', category: 'focus', name: 'Pomodoro', about: 'Work in focused 25 minute rounds with short breaks.', words: 'timer focus study break clock concentration' },
  { id: 'mental-math', category: 'focus', name: 'Mental math', about: 'Quick sums in your head, one after another.', words: 'calculation arithmetic practice add subtract multiply divide brain focus' },
  { id: 'running-total', category: 'focus', name: 'Running total', about: 'Numbers appear one by one. Keep adding them in your head.', words: 'cumulative sum memory concentration math brain focus' },

  { id: 'password-generator', category: 'everyday', name: 'Password generator', about: 'Strong random passwords, made on your device.', words: 'secure random pin' },
  { id: 'unit-converter', category: 'everyday', name: 'Unit converter', about: 'Length, weight, area and more, with katha, bigha and bhori.', words: 'land shotok decimal katha bigha acre bhori tola kg feet meter temperature' },
  { id: 'age-calculator', category: 'everyday', name: 'Age calculator', about: 'Exact age on any date, for forms and applications.', words: 'birthday date difference days years old' },

  { id: 'json-formatter', category: 'developer', name: 'JSON formatter', about: 'Format, check and minify JSON, with the error pointed out.', words: 'json beautify validate minify pretty' },
  { id: 'text-compare', category: 'developer', name: 'Compare text', about: 'See exactly what changed between two texts or files.', words: 'diff checker difference code' },
  { id: 'encoder', category: 'developer', name: 'Encode & decode', about: 'Base64, URL, HTML, JWT and SHA hashes.', words: 'base64 url encode decode jwt html entities sha256 hash token' },
  { id: 'timestamp', category: 'developer', name: 'Timestamp', about: 'Unix time to a readable date, and back.', words: 'unix epoch date time converter utc' },
]

export const toolInfo = (id: string) => TOOLS.find(t => t.id === id)
export const category = (id: string) => CATEGORIES.find(c => c.id === id)!
