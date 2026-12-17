import { expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { parseSpreadsheet } from '@/server/import/parse';

it('round trips bilingual item names, leading-zero identifiers and decimal prices through the patched XLSX libraries', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('القائمة');
  sheet.addRow(['item_id', 'name_ar', 'name_en', 'price']);
  sheet.addRow(['0007', 'دجاج بخاري', 'Bukhari chicken', 37.5]);
  const data = await workbook.xlsx.writeBuffer();
  const parsed = await parseSpreadsheet(new Uint8Array(data), 'menu.xlsx');
  expect(parsed.headers).toEqual(['item_id', 'name_ar', 'name_en', 'price']);
  expect(parsed.rows).toEqual([['0007', 'دجاج بخاري', 'Bukhari chicken', '37.5']]);
});
