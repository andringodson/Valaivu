type Cell = string | number | boolean | null

/** A leading = + - @ or control character makes a spreadsheet run text as a formula, so such text gets a ' prefix. */
const cell = (v: Cell) => {
  if (typeof v !== 'string') return v == null ? '' : String(v)
  const safe = /^\s*[=+\-@\t\r＝＋－＠]/.test(v) ? `'${v}` : v
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** The byte order mark makes Excel read Tamil names as UTF-8. */
export const toCsv = (rows: Cell[][]) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
