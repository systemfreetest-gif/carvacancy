#!/usr/bin/env node
/**
 * Convert car park vacancy CSV to vacancy_all.json for fast loading.
 * Usage: node csv-to-json.js [input.csv] [output.json]
 * Default: reads vacancy_all.csv, writes vacancy_all.json
 */

const fs = require('fs');
const path = require('path');

const inputPath = process.argv[2] || path.join(__dirname, 'vacancy_all.csv');
const outputPath = process.argv[3] || path.join(__dirname, 'vacancy_all.json');

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row = {};
    header.forEach((h, j) => (row[h] = values[j] ?? ''));
    rows.push(row);
  }
  return rows;
}

function csvToVacancyJson(rows) {
  const byPark = {};
  const keys = rows[0] ? Object.keys(rows[0]) : [];
  const parkIdKey = keys.find((k) => /park_id|parkid|id/i.test(k)) || keys[0];
  const typeKey = keys.find((k) => /type|vehicle/i.test(k)) || 'type';
  const categoryKey = keys.find((k) => /category/i.test(k)) || 'category';
  const vacancyTypeKey = keys.find((k) => /vacancy_type|vacancytype/i.test(k)) || 'vacancy_type';
  const vacancyKey = keys.find((k) => /vacancy/i.test(k) && !/type/i.test(k)) || 'vacancy';
  const lastupdateKey = keys.find((k) => /lastupdate|last_update|date|time/i.test(k)) || 'lastupdate';

  rows.forEach((row) => {
    const parkId = String(row[parkIdKey] ?? '').trim() || 'unknown';
    if (!byPark[parkId]) {
      byPark[parkId] = { park_id: parkId, vehicle_type: [] };
    }
    const type = String(row[typeKey] ?? 'P').trim();
    let vt = byPark[parkId].vehicle_type.find((v) => v.type === type);
    if (!vt) {
      vt = { type, service_category: [] };
      byPark[parkId].vehicle_type.push(vt);
    }
    const category = String(row[categoryKey] ?? 'HOURLY').trim();
    const vacancyType = String(row[vacancyTypeKey] ?? 'A').trim();
    const vacancyRaw = row[vacancyKey];
    const vacancy = vacancyRaw === '' || vacancyRaw === undefined ? -1 : parseInt(vacancyRaw, 10);
    const lastupdate = String(row[lastupdateKey] ?? '').trim();
    vt.service_category.push({
      category,
      vacancy_type: vacancyType,
      vacancy: Number.isNaN(vacancy) ? -1 : vacancy,
      lastupdate: lastupdate || new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
  });

  return { car_park: Object.values(byPark) };
}

if (!fs.existsSync(inputPath)) {
  console.error('Input file not found:', inputPath);
  console.error('Usage: node csv-to-json.js [input.csv] [output.json]');
  process.exit(1);
}

const csv = fs.readFileSync(inputPath, 'utf8');
const rows = parseCSV(csv);
const json = csvToVacancyJson(rows);
fs.writeFileSync(outputPath, JSON.stringify(json), 'utf8');
console.log('Wrote', json.car_park.length, 'car parks to', outputPath);
