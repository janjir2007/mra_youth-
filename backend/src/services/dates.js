const { timeZone } = require('../config/env');

const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });

// Улаанбаатарын цагаар өнөөдрийн огноо YYYY-MM-DD. Серверийн цагийн бүсээс хамаарахгүй.
function today(now = new Date()) {
  const p = Object.fromEntries(parts.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

// YYYY-MM-DD, бодит өдөр эсэх
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Огноо өнгөрөөгүй: тэр өдөр өөрөө тооцогдоно
const notPassed = (ymd, now) => ymd >= today(now);

module.exports = { today, isDate, addDays, notPassed };
