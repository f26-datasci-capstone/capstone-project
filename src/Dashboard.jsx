import React, { useMemo, useState } from 'react';
import { MagnifyingGlass, MapPin, X, ArrowUpRight, ArrowDownRight } from '@phosphor-icons/react';
import countyData from './data/counties.json';
import illustrativeModel from './data/illustrative-model.json';

const hazards = [
  { key: 'composite', label: 'All hazards' },
  { key: 'hurricane', label: 'Hurricane' },
  { key: 'wildfire', label: 'Wildfire' },
];
const nationalFema = Object.fromEntries(hazards.map(({ key }) => {
  const values = countyData.map((county) => county[key]).filter(Number.isFinite);
  return [key, values.reduce((sum, value) => sum + value, 0) / values.length];
}));
const currency = (value) => value == null ? 'No data' : new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: value >= 1000000 ? 'compact' : 'standard', maximumFractionDigits: value >= 1000000 ? 2 : 0,
}).format(value);
const countyName = (county) => `${county.county}${county.countyType ? ` ${county.countyType}` : ''}, ${county.stateCode}`;

function ComparisonRow({ label, fema, model }) {
  const hasComparison = Number.isFinite(fema) && Number.isFinite(model);
  const maximum = Math.max(fema || 0, model || 0, 1);
  const difference = hasComparison ? model - fema : null;
  const percent = hasComparison && fema > 0 ? difference / fema * 100 : null;
  return <section className="comparison-row" aria-label={`${label} comparison`}>
    <div className="comparison-row-head"><h3>{label}</h3>{hasComparison && <span className={`comparison-delta ${difference >= 0 ? 'higher' : 'lower'}`}>
      {difference >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
      {difference >= 0 ? '+' : '−'}{currency(Math.abs(difference))}{percent == null ? '' : ` · ${difference >= 0 ? '+' : '−'}${Math.abs(percent).toFixed(1)}%`}
    </span>}</div>
    <div className="comparison-bars">
      <div className="comparison-bar-line"><span>FEMA</span><div className="comparison-track"><i className="fema-fill" style={{ transform: `scaleX(${Math.max(0, (fema || 0) / maximum)})` }} /></div><strong>{currency(fema)}</strong></div>
      <div className="comparison-bar-line"><span>Model</span><div className="comparison-track"><i className="model-fill" style={{ transform: `scaleX(${Math.max(0, (model || 0) / maximum)})` }} /></div><strong>{currency(model)}</strong></div>
    </div>
    {!hasComparison && <p className="comparison-unavailable">Illustrative model data is unavailable for this county.</p>}
  </section>;
}

export default function Dashboard({ onOpenMap }) {
  const [query, setQuery] = useState('');
  const [selectedFips, setSelectedFips] = useState(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const selected = selectedFips ? countyData.find((county) => county.fips === selectedFips) : null;
  const model = selected ? illustrativeModel.counties[selected.fips] : illustrativeModel.national;
  const fema = selected || nationalFema;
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
      </div></div><div className="dashboard-scope"><span className="dashboard-scope-label">CURRENT VIEW</span><strong>{selected ? countyName(selected) : 'National county average'}</strong><small>{selected ? `FIPS ${selected.fips}` : `${countyData.length.toLocaleString()} FEMA county records`}</small></div></div>
      <div className="dashboard-comparison"><div className="dashboard-comparison-head"><div><span className="section-kicker">ANNUAL LOSS · USD</span><h2>{selected ? 'County comparison' : 'National average comparison'}</h2></div><div className="comparison-key"><span><i className="fema-swatch" /> FEMA NRI 2025</span><span><i className="model-swatch" /> Illustrative model</span></div></div>
        {hazards.map(({ key, label }) => <ComparisonRow key={key} label={label} fema={fema[key]} model={model?.[key]} />)}
      </div>
    </div>
  </main>;
}
