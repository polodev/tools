import { Barcode, Braces, Cake, Calculator, Clock, Combine, FileDiff, FileDown, FileImage, IdCard, Images, KeyRound, Languages, Minimize2, QrCode, Ruler, ScanLine, ScanText, Sigma, Signature, SlidersHorizontal, SquareCode, Timer, WholeWord, type LucideIcon } from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  'photo-editor': SlidersHorizontal, 'image-compressor': Minimize2, 'passport-photo': IdCard, 'image-to-text': ScanText,
  'pdf-organizer': Combine, 'pdf-compress': FileDown, 'pdf-sign': Signature, 'image-to-pdf': Images, 'pdf-to-image': FileImage,
  'qr-code': QrCode, barcode: Barcode, 'code-scanner': ScanLine,
  'bijoy-unicode': Languages, 'word-counter': WholeWord,
  pomodoro: Timer, 'mental-math': Calculator, 'running-total': Sigma,
  'password-generator': KeyRound, 'unit-converter': Ruler, 'age-calculator': Cake,
  'json-formatter': Braces, 'text-compare': FileDiff, encoder: SquareCode, timestamp: Clock,
}
