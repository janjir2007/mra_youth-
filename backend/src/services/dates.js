const { timeZone } = require('../config/env');

// Одоогийн цаг. Тест л солино (clock.now = () => new Date(...)); бусад бүх код эндээс уншина.
const clock = { now: () => new Date() };

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// Улаанбаатарын цагаар одоо: { date: 'YYYY-MM-DD', time: 'HH:MM' }. Серверийн цагийн бүсээс хамаарахгүй.
function ubNow(now = clock.now()) {
  const p = Object.fromEntries(parts.formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

// Улаанбаатарын цагаар өнөөдрийн огноо YYYY-MM-DD
const today = (now = clock.now()) => ubNow(now).date;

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

// Эхэлсэн эсэх (УБ цагаар): цагтай бол тэр өдрийн тэр цагт, цаггүй бол тэр өдөр дуусахад
function hasStarted({ date, time }, now = clock.now()) {
  const n = ubNow(now);
  if (date !== n.date) return date < n.date;
  return Boolean(time) && time <= n.time;
}

module.exports = { clock, ubNow, today, isDate, addDays, hasStarted };
