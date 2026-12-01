import React, { useMemo, useState } from 'react';
import { MagnifyingGlass, MapPin, X, ArrowUpRight, ArrowDownRight, CaretDown } from '@phosphor-icons/react';
import countyData from './data/counties.json';
import hurricaneModel from './data/hurricane-model.json';
import wildfireModel from './data/wildfire-model.json';

const hazards = [
  { key: 'hurricane', label: 'Hurricane' },
  { key: 'wildfire', label: 'Wildfire' },
];
const byFips = new Map(countyData.map((county) => [county.fips, county]));
const models = { hurricane: hurricaneModel, wildfire: wildfireModel };
const pairedCounties = Object.fromEntries(Object.entries(models).map(([hazard, data]) => [
  hazard, countyData.filter((county) => Number.isFinite(county[hazard]) && Number.isFinite(data[county.fips]?.total)),
]));
const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const nationalFema = Object.fromEntries(hazards.map(({ key }) => [
  key, mean(pairedCounties[key].map((county) => county[key]).filter(Number.isFinite)),
]));
const nationalBreakdowns = Object.fromEntries(Object.entries(models).map(([hazard, data]) => [
  hazard, Object.fromEntries(['total', 'crop', 'property', 'people'].map((key) => [
    key, mean(pairedCounties[hazard].map((county) => data[county.fips][key])),
  ])),
]));
const nationalModel = Object.fromEntries(Object.entries(nationalBreakdowns).map(([hazard, data]) => [hazard, data.total]));
const distributions = Object.fromEntries(hazards.map(({ key }) => [
  key, pairedCounties[key].map((county) => county[key]).filter(Number.isFinite).sort((a, b) => a - b),
]));
const scatterPoints = Object.fromEntries(Object.entries(models).map(([hazard, data]) => [
  hazard, pairedCounties[hazard].map((county) => ({
    fips: county.fips,
    name: `${county.county}, ${county.stateCode}`,
    fema: county[hazard],
    model: data[county.fips].total,
  })),
]));
const currency = (value) => value == null ? 'No data' : new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: value >= 1000000 ? 'compact' : 'standard', maximumFractionDigits: value >= 1000000 ? 2 : 0,
}).format(value);
const countyName = (county) => `${county.county}${county.countyType ? ` ${county.countyType}` : ''}, ${county.stateCode}`;
const percentile = (sorted, value) => {
  if (!Number.isFinite(value) || !sorted.length) return null;
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  const below = low;
  high = sorted.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (sorted[mid] <= value) low = mid + 1;
    else high = mid;
  }
  return Math.floor(((below + low) / 2 / sorted.length) * 100);
};

function ValueComparison({ label, fema, model, sourceLabel, unavailableText }) {
  const hasComparison = Number.isFinite(fema) && Number.isFinite(model);
  const difference = hasComparison ? model - fema : null;
  const percent = hasComparison && fema > 0 ? difference / fema * 100 : null;
  const maximum = Math.max(fema || 0, model || 0, 1);
  const toX = (value) => 42 + Math.max(0, value || 0) / maximum * 716;
  return <section className="focus-comparison" aria-label={`${label} EAL comparison`}>
    <div className="focus-head"><div><span className="section-kicker">ANNUAL LOSS · USD</span><h2>{label}</h2><span className="focus-source">{sourceLabel}</span></div>{hasComparison && <div className={`focus-delta ${difference >= 0 ? 'higher' : 'lower'}`}><small>MODEL − FEMA</small><strong>{difference >= 0 ? <ArrowUpRight size={21} /> : <ArrowDownRight size={21} />}{difference >= 0 ? '+' : '−'}{currency(Math.abs(difference))}</strong><span>{percent == null ? 'Percentage unavailable when FEMA is zero' : `${difference >= 0 ? '+' : '−'}${Math.abs(percent).toFixed(1)}%`}</span></div>}</div>
    <div className="focus-chart-key"><span><i className="fema-swatch" /> FEMA NRI 2025</span><span><i className="model-swatch" /> County model CSV</span></div>
    <svg className="focus-dot-chart" viewBox="0 0 800 130" role="img" aria-label={`${label}: FEMA ${currency(fema)}, model ${currency(model)}`}>
      <line x1="42" x2="758" y1="68" y2="68" className="focus-axis" />
      <line x1="42" x2="42" y1="62" y2="76" className="focus-tick" />
      <line x1="400" x2="400" y1="62" y2="76" className="focus-tick" />
      <line x1="758" x2="758" y1="62" y2="76" className="focus-tick" />
      {hasComparison && <line x1={toX(fema)} x2={toX(model)} y1="68" y2="68" className="focus-connector" />}
      {Number.isFinite(fema) && <circle cx={toX(fema)} cy="61" r="10" className="focus-fema-dot" />}
      {Number.isFinite(model) && <circle cx={toX(model)} cy="75" r="10" className="focus-model-dot" />}
      <text x="42" y="112" textAnchor="start">$0</text>
      <text x="400" y="112" textAnchor="middle">{currency(maximum / 2)}</text>
      <text x="758" y="112" textAnchor="end">{currency(maximum)}</text>
    </svg>
    <div className="focus-values"><div><span>FEMA estimate</span><strong>{currency(fema)}</strong></div><div><span>County model</span><strong>{currency(model)}</strong></div></div>
    {!hasComparison && <p className="focus-unavailable">{!Number.isFinite(fema) ? 'FEMA EAL is unavailable for this county.' : unavailableText}</p>}
  </section>;
}

function CountyContext({ label, fema, model, values, isNational }) {
  const femaRank = percentile(values, fema);
  const modelRank = percentile(values, model);
  return <section className="context-panel" aria-label={`${label} national context`}>
    <div className="panel-kicker">NATIONAL CONTEXT</div>
    <h2>Where these values rank</h2>
    <p>Percentile among {values.length.toLocaleString()} counties with FEMA {label.toLowerCase()} EAL. {isNational ? 'Markers show the national averages.' : 'Markers show the selected county.'}</p>
    <div className="percentile-ruler" aria-label={`FEMA ${femaRank ?? 'unavailable'}th percentile; model ${modelRank ?? 'unavailable'}th percentile`}>
      {[25, 50, 75].map((rank) => <span key={rank} className="ruler-tick" style={{ left: `${rank}%` }} />)}
      {femaRank != null && <span className="ruler-marker fema-marker" style={{ left: `${femaRank}%` }} />}
      {modelRank != null && <span className="ruler-marker model-marker" style={{ left: `${modelRank}%` }} />}
    </div>
    <div className="ruler-labels"><span>0th</span><span>25th</span><span>50th</span><span>75th</span><span>100th</span></div>
    <div className="context-ranks"><span><i className="fema-swatch" /> FEMA <strong>{femaRank == null ? 'No data' : `${femaRank}th`}</strong></span><span><i className="model-swatch" /> Model <strong>{modelRank == null ? 'No data' : `${modelRank}th`}</strong></span></div>
    <small>Model rank uses the FEMA county distribution as its reference.</small>
  </section>;
}

function ModelBreakdown({ label, data, isNational }) {
  if (!data) return <section className="breakdown-panel"><div className="panel-kicker">MODEL COMPOSITION</div><h2>{label} loss breakdown</h2><p>No {label.toLowerCase()} model breakdown is available for this county.</p></section>;
  const parts = [
    { key: 'property', label: 'Property', color: 'property' },
    { key: 'people', label: 'People loss', color: 'people' },
    { key: 'crop', label: 'Crops', color: 'crop' },
  ];
  return <section className="breakdown-panel" aria-label={`${label} model loss breakdown`}>
    <div className="panel-kicker">MODEL COMPOSITION</div><h2>{label} loss breakdown</h2>
    <p>{isNational ? 'Average model EAL across paired counties.' : 'Model EAL for the selected county.'} All components are in USD.</p>
    <div className="breakdown-stack" role="img" aria-label={parts.map(({ key, label }) => `${label}: ${currency(data[key])}`).join(', ')}>{parts.map(({ key, color }) => <span key={key} className={`breakdown-segment ${color}`} style={{ width: `${data.total ? data[key] / data.total * 100 : 0}%` }} />)}</div>
    <div className="breakdown-list">{parts.map(({ key, label, color }) => <div key={key}><span><i className={color} />{label}</span><strong>{currency(data[key])}</strong><small>{data.total ? `${(data[key] / data.total * 100).toFixed(1)}%` : '0%'}</small></div>)}</div>
  </section>;
}

function CountyScatter({ hazard, label, selectedFips, onSelect }) {
  const pairedScatter = scatterPoints[hazard];
  const scatterMaximum = Math.max(1, ...pairedScatter.flatMap((point) => [point.fema, point.model]));
  const left = 72, right = 738, top = 24, bottom = 340;
  const ratio = (value) => Math.log1p(value) / Math.log1p(scatterMaximum);
  const x = (value) => left + ratio(value) * (right - left);
  const y = (value) => bottom - ratio(value) * (bottom - top);
  const ticks = [0, 1000, 1000000, 1000000000].filter((value) => value <= scatterMaximum);
  const selected = pairedScatter.find((point) => point.fips === selectedFips);
  return <div className="scatter-wrap"><p>Each dot is a county with both {label.toLowerCase()} estimates. Dots above the diagonal have higher model EAL; select a dot to inspect its county.</p><svg viewBox="0 0 800 410" role="img" aria-label={`Scatterplot of FEMA and model ${label.toLowerCase()} EAL for ${pairedScatter.length.toLocaleString()} counties`}>
    {ticks.map((tick) => <g key={tick}><line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} className="scatter-grid" /><line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="scatter-grid" /><text x={x(tick)} y="362" textAnchor="middle">{currency(tick)}</text><text x="62" y={y(tick) + 4} textAnchor="end">{currency(tick)}</text></g>)}
    <line x1={left} y1={bottom} x2={right} y2={top} className="scatter-equality" />
    {pairedScatter.map((point) => <circle key={point.fips} cx={x(point.fema)} cy={y(point.model)} r="2.3" className="scatter-point" onClick={() => onSelect(byFips.get(point.fips))}><title>{`${point.name}: FEMA ${currency(point.fema)}, model ${currency(point.model)}`}</title></circle>)}
    {selected && <circle cx={x(selected.fema)} cy={y(selected.model)} r="7" className="scatter-selected"><title>{selected.name}</title></circle>}
    <text x="405" y="399" textAnchor="middle" className="scatter-axis-label">FEMA {label.toLowerCase()} EAL</text>
    <text x="18" y="182" textAnchor="middle" transform="rotate(-90 18 182)" className="scatter-axis-label">Model {label.toLowerCase()} EAL</text>
  </svg><small>Both axes use a log(1 + EAL) scale so low and high values remain visible. Zero values appear at the origin.</small></div>;
}

export default function Dashboard({ onOpenMap, initialHazard = 'hurricane', initialFips = null }) {
  const [hazard, setHazard] = useState(() => hazards.some(({ key }) => key === initialHazard) ? initialHazard : 'hurricane');
  const [query, setQuery] = useState(() => initialFips && byFips.has(initialFips) ? `${countyName(byFips.get(initialFips))} · ${initialFips}` : '');
  const [selectedFips, setSelectedFips] = useState(initialFips);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [scatterOpen, setScatterOpen] = useState(false);
  const selected = selectedFips ? byFips.get(selectedFips) : null;
  const model = selected ? Object.fromEntries(Object.entries(models).map(([key, data]) => [key, data[selected.fips]?.total])) : nationalModel;
  const fema = selected || nationalFema;
  const hazardLabel = hazards.find((item) => item.key === hazard).label;
  const sourceLabel = selected ? 'County CSV' : `${pairedCounties[hazard].length.toLocaleString()} paired counties · CSV`;
  const breakdown = selected ? models[hazard][selected.fips] : nationalBreakdowns[hazard];
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return countyData.filter((county) => `${county.county} ${county.countyType} ${county.state} ${county.stateCode} ${county.fips}`.toLowerCase().includes(term)).slice(0, 8);
  }, [query]);
  const selectCounty = (county) => {
    setSelectedFips(county.fips);
    setQuery(`${countyName(county)} · ${county.fips}`);
    setSuggestionsOpen(false);
  };
  const reset = () => { setSelectedFips(null); setQuery(''); setSuggestionsOpen(false); };

  return <main className="dashboard">
    <div className="dashboard-inner">
      <div className="dashboard-heading"><h1>Annual Loss Dashboard</h1><button className="dashboard-map-link" onClick={onOpenMap}>Explore the map <ArrowUpRight size={17} /></button></div>
      <div className="dashboard-controls"><div className="dashboard-search-field"><label htmlFor="dashboard-county-search">County name or FIPS code</label><div className="dashboard-search"><MagnifyingGlass size={18} /><input id="dashboard-county-search" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedFips(null); setSuggestionsOpen(true); }} onFocus={() => setSuggestionsOpen(true)} placeholder="Search any county or five-digit FIPS" autoComplete="off" />{query && <button onClick={reset} aria-label="Show national average"><X size={17} /></button>}
        {suggestionsOpen && query.trim() && <div className="dashboard-suggestions">{matches.length ? matches.map((county) => <button key={county.fips} onClick={() => selectCounty(county)}><MapPin size={16} /><span>{countyName(county)}<small>FIPS {county.fips}</small></span></button>) : <div className="dashboard-no-results">No matching counties</div>}</div>}
      </div></div><div className="dashboard-scope"><span className="dashboard-scope-label">CURRENT VIEW</span><strong>{selected ? countyName(selected) : 'National county average'}</strong><small>{selected ? `FIPS ${selected.fips}` : `${pairedCounties[hazard].length.toLocaleString()} paired ${hazard} counties`}</small></div></div>
      <div className="hazard-switch" role="group" aria-label="Hazard to compare">{hazards.map((item) => <button key={item.key} className={hazard === item.key ? 'active' : ''} aria-pressed={hazard === item.key} onClick={() => setHazard(item.key)}>{item.label}</button>)}</div>
      <ValueComparison label={hazardLabel} fema={fema[hazard]} model={model[hazard]} sourceLabel={sourceLabel} unavailableText={`${hazardLabel} CSV has no value for this county.`} />
      <div className="dashboard-insights with-breakdown"><CountyContext label={hazardLabel} fema={fema[hazard]} model={model[hazard]} values={distributions[hazard]} isNational={!selected} /><ModelBreakdown label={hazardLabel} data={breakdown} isNational={!selected} /></div>
      <details className="scatter-details" onToggle={(event) => setScatterOpen(event.currentTarget.open)}><summary>Explore county {hazardLabel.toLowerCase()} comparisons <CaretDown size={17} /></summary>{scatterOpen && <CountyScatter hazard={hazard} label={hazardLabel} selectedFips={selectedFips} onSelect={selectCounty} />}</details>
    </div>
  </main>;
}
