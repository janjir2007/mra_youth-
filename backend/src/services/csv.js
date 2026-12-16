// Excel кирилл үсгийг зөв уншихын тулд BOM. =,+,-,@ -ээр эхэлсэн утгыг томьёо болгохгүй.
const cell = (value) => {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

exports.toCsv = (rows) => `﻿${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

exports.sendCsv = (res, filename, rows) => {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(exports.toCsv(rows));
};
