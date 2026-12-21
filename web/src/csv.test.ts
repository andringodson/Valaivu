import { expect, test } from 'vitest'
import { toCsv } from './csv'

const line = (...cells: Parameters<typeof toCsv>[0][number]) => toCsv([cells]).slice(1)

test('quotes commas, quotes and line breaks', () => {
  expect(line('a,b', 'say "hi"', 'x\ny', 'plain')).toBe('"a,b","say ""hi""","x\ny",plain')
})

test('disarms spreadsheet formulas in text but leaves numbers alone', () => {
  expect(line('=1+1', '+91', '-2', '@SUM(A1)', '\t=1', ' =1', -5)).toBe("'=1+1,'+91,'-2,'@SUM(A1),'\t=1,' =1,-5")
  expect(line('=HYPERLINK("http://x","y")')).toBe('"\'=HYPERLINK(""http://x"",""y"")"')
})

test('writes blanks for missing values and starts with a byte order mark', () => {
  expect(line(null, 0, false)).toBe(',0,false')
  expect(toCsv([['வளைவு']])).toBe('﻿வளைவு')
})
