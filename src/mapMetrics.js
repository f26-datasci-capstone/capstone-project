export const lossColors = ['#e5ede9', '#c3d8cb', '#89b9a6', '#488e75', '#16694e'];
export const differenceColors = ['#21618a', '#6299ba', '#b7d3e4', '#f5f4ef', '#f3d1aa', '#d98e49', '#a94f12'];

export function countyValues(county, hazard, model) {
  const fema = county?.[hazard];
  const predicted = model?.[county?.fips]?.total;
  const paired = Number.isFinite(fema) && Number.isFinite(predicted);
  return {
    fema: Number.isFinite(fema) ? fema : null,
    model: Number.isFinite(predicted) ? predicted : null,
    difference: paired ? predicted - fema : null,
    percent: paired && fema > 0 ? (predicted - fema) / fema * 100 : null,
  };
}

export function mapValue(values, mode, metric) {
  return mode === 'comparison' ? values[metric] : values[mode];
}

const quantile = (values, q) => values[Math.floor(q * (values.length - 1))] ?? 0;

export function mapScale(counties, hazard, model, metric = 'difference') {
  const values = counties.map((county) => countyValues(county, hazard, model));
  const losses = values.flatMap(({ fema, model }) => [fema, model])
    .filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  const differences = values.map((value) => value[metric]).filter(Number.isFinite)
    .map(Math.abs).filter((value) => value > 0).sort((a, b) => a - b);
  return {
    losses: [.2, .4, .6, .8].map((q) => quantile(losses, q)),
    differences: [.5, .85].map((q) => quantile(differences, q)),
  };
}

export function mapColor(value, mode, scale) {
  if (!Number.isFinite(value)) return 'url(#missing-data)';
  if (mode !== 'comparison') {
    if (value === 0) return '#f0f0eb';
    const index = scale.losses.findIndex((limit) => value <= limit);
    return lossColors[index < 0 ? 4 : index];
  }
  if (value === 0) return differenceColors[3];
  const magnitude = Math.abs(value);
  const band = magnitude <= scale.differences[0] ? 1 : magnitude <= scale.differences[1] ? 2 : 3;
  return differenceColors[3 + Math.sign(value) * band];
}

export function largestDifferences(counties, hazard, model, metric, state) {
  return counties.filter((county) => state === 'All states' || county.state === state)
    .map((county) => ({ county, value: countyValues(county, hazard, model)[metric] }))
    .filter(({ value }) => Number.isFinite(value))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.county.fips.localeCompare(b.county.fips))
    .slice(0, 5);
}
