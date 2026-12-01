import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countyValues, mapValue, mapScale, mapColor, largestDifferences, differenceColors } from '../src/mapMetrics.js';

const counties = JSON.parse(readFileSync(new URL('../src/data/counties.json', import.meta.url)));
const hurricane = JSON.parse(readFileSync(new URL('../src/data/hurricane-model.json', import.meta.url)));
const wildfire = JSON.parse(readFileSync(new URL('../src/data/wildfire-model.json', import.meta.url)));

test('CSV model values join by FIPS and produce signed differences', () => {
  const county = counties.find((county) => county.fips === '01001');
  const values = countyValues(county, 'wildfire', wildfire);
  assert.equal(values.model, 26.974186177538165);
  assert.equal(values.difference, values.model - county.wildfire);
  assert.equal(values.percent, (values.model - county.wildfire) / county.wildfire * 100);
  assert.equal(mapValue(values, 'model'), wildfire['01001'].total);
  assert.equal(mapValue(values, 'comparison', 'difference'), values.difference);
});

test('zero is a valid estimate; missing and zero denominators stay distinct', () => {
  const county = { fips: '00001', hurricane: 0 };
  assert.deepEqual(countyValues(county, 'hurricane', { '00001': { total: 10 } }), {
    fema: 0, model: 10, difference: 10, percent: null,
  });
  assert.equal(countyValues(county, 'hurricane', {}).difference, null);
  assert.equal(countyValues(null, 'hurricane', hurricane).model, null);
  const scale = mapScale([county], 'hurricane', {});
  assert.equal(mapColor(null, 'comparison', scale), 'url(#missing-data)');
  assert.equal(mapColor(0, 'comparison', scale), differenceColors[3]);
  assert.notEqual(mapColor(0, 'fema', scale), mapColor(null, 'fema', scale));
});

test('FEMA and model use identical national loss thresholds', () => {
  const scale = mapScale(counties, 'hurricane', hurricane);
  for (const value of [0, 1000, 1000000, 1000000000]) {
    assert.equal(mapColor(value, 'fema', scale), mapColor(value, 'model', scale));
  }
  assert.equal(scale.losses.length, 4);
  assert(scale.losses.every((value, i) => !i || value >= scale.losses[i - 1]));
});

test('comparison colors distinguish direction with symmetric magnitudes', () => {
  const scale = { differences: [10, 100] };
  assert.equal(mapColor(-1000, 'comparison', scale), differenceColors[0]);
  assert.equal(mapColor(1000, 'comparison', scale), differenceColors[6]);
  assert.equal(mapColor(-1, 'comparison', scale), differenceColors[2]);
  assert.equal(mapColor(1, 'comparison', scale), differenceColors[4]);
});

test('hotspots use absolute discrepancy, respect state, and exclude missing percentages', () => {
  const records = [
    { fips: '00001', state: 'A', hurricane: 100 },
    { fips: '00002', state: 'A', hurricane: 10 },
    { fips: '00003', state: 'B', hurricane: 0 },
    { fips: '00004', state: 'A', hurricane: null },
  ];
  const model = { '00001': { total: 0 }, '00002': { total: 30 }, '00003': { total: 1000 }, '00004': { total: 2000 } };
  assert.deepEqual(largestDifferences(records, 'hurricane', model, 'difference', 'A').map(({ value }) => value), [-100, 20]);
  assert.deepEqual(largestDifferences(records, 'hurricane', model, 'percent', 'All states').map(({ value }) => value), [200, -100]);
});

test('real-data hotspots match independent CSV model/FEMA calculations', () => {
  for (const [hazard, model] of [['hurricane', hurricane], ['wildfire', wildfire]]) {
    const expected = counties.filter((county) => Number.isFinite(county[hazard]) && model[county.fips])
      .sort((a, b) => Math.abs(model[b.fips].total - b[hazard]) - Math.abs(model[a.fips].total - a[hazard]))
      .slice(0, 5).map((county) => county.fips);
    assert.deepEqual(largestDifferences(counties, hazard, model, 'difference', 'All states').map(({ county }) => county.fips), expected);
  }
});
