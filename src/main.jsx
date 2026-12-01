import React, { useMemo, useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import topology from 'us-atlas/counties-10m.json';
import { MagnifyingGlass, MapPin, Crosshair, Plus, Minus, List, X, Info, CaretDown, ArrowSquareOut } from '@phosphor-icons/react';
import countyData from './data/counties.json';
import Dashboard from './Dashboard.jsx';
import hurricaneModel from './data/hurricane-model.json';
import wildfireModel from './data/wildfire-model.json';
import { countyValues, mapValue, mapScale, mapColor, largestDifferences, lossColors, differenceColors } from './mapMetrics.js';
import './style.css';

const WIDTH = 960;
const HEIGHT = 610;
const BASE_VIEW = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
const countyFeatures = feature(topology, topology.objects.counties).features;
const stateFeature = feature(topology, topology.objects.states);
const projection = geoAlbersUsa().fitExtent([[20, 18], [940, 585]], stateFeature);
const path = geoPath(projection);
const stateBorders = path(mesh(topology, topology.objects.states, (a, b) => a !== b));
const dataByFips = new Map(countyData.map((county) => [county.fips, county]));
const shapes = countyFeatures.map((shape) => ({
  id: String(shape.id).padStart(5, '0'),
  path: path(shape),
  bounds: path.bounds(shape),
})).filter((shape) => shape.path);
const states = [...new Set(countyData.map((d) => d.state))].sort();

const layers = [
  { key: 'composite', label: 'All hazards', eyebrow: 'FEMA BASELINE' },
  { key: 'hurricane', label: 'Hurricane', eyebrow: 'HAZARD LAYER' },
  { key: 'wildfire', label: 'Wildfire', eyebrow: 'HAZARD LAYER' },
];
const models = { hurricane: hurricaneModel, wildfire: wildfireModel };
const signedMoney = (value) => value == null ? 'No data' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${money(Math.abs(value))}`;
const signedPercent = (value) => value == null ? 'Unavailable' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`;
const money = (n) => n == null ? 'No data' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
const compact = (n) => n == null ? 'No data' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const legendMoney = (value) => `${value < 0 ? '−' : ''}$${compact(Math.abs(value))}`;
const number = (n) => n == null ? 'No data' : new Intl.NumberFormat('en-US').format(Math.round(n));
const placeName = (d) => `${d.county}${d.countyType ? ` ${d.countyType}` : ''}`;

function App() {
  const [activeView, setActiveView] = useState('map');
  const [mapMode, setMapMode] = useState('fema');
  const [differenceMetric, setDifferenceMetric] = useState('difference');
  const [layer, setLayer] = useState('hurricane');
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [state, setState] = useState('All states');
  const [view, setView] = useState(BASE_VIEW);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [hovered, setHovered] = useState(null);
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  const didDragRef = useRef(false);

  const layerName = layers.find((item) => item.key === layer)?.label;
  const modelData = models[layer];
  const mode = modelData ? mapMode : 'fema';
  const scale = useMemo(() => mapScale(countyData, layer, modelData, differenceMetric), [layer, modelData, differenceMetric]);
  const colorFor = (county) => mapColor(mapValue(countyValues(county, layer, modelData), mode, differenceMetric), mode, scale);
  const hotspots = useMemo(() => largestDifferences(countyData, layer, modelData, differenceMetric, state), [layer, modelData, differenceMetric, state]);
  const modeName = mode === 'fema' ? 'FEMA baseline' : mode === 'model' ? 'Our model' : 'Model − FEMA';
  const formatDifference = differenceMetric === 'percent' ? signedPercent : signedMoney;
  const selectedValues = countyValues(dataByFips.get(selected), layer, modelData);
  const hoveredCounty = dataByFips.get(hovered);
  const hoveredValues = countyValues(hoveredCounty, layer, modelData);
  const availableCount = countyData.filter((county) => (state === 'All states' || county.state === state) && Number.isFinite(mapValue(countyValues(county, layer, modelData), mode, differenceMetric))).length;
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return countyData.filter((d) => (state === 'All states' || d.state === state) && `${d.county} ${d.state} ${d.fips}`.toLowerCase().includes(term)).slice(0, 8);
  }, [query, state]);
  const selectedData = selected ? dataByFips.get(selected) : null;

  const focusCounty = (fips) => {
    const shape = shapes.find((item) => item.id === fips);
    const d = dataByFips.get(fips);
    if (!d) return;
    if (!shape) {
      setSelected(fips);
      setQuery(`${placeName(d)}, ${d.stateCode}`);
      setShowSuggestions(false);
      setSidebarOpen(false);
      return;
    }
    const [[x0, y0], [x1, y1]] = shape.bounds;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const w = Math.max(115, (x1 - x0) * 3.8);
    const h = w * HEIGHT / WIDTH;
    setView({ x: cx - w / 2, y: cy - h / 2, w, h });
    setSelected(fips);
    setQuery(`${placeName(d)}, ${d.stateCode}`);
    setShowSuggestions(false);
    setSidebarOpen(false);
  };
  const focusState = (name) => {
    setState(name);
    setSelected(null);
    setQuery('');
    if (name === 'All states') { setView(BASE_VIEW); return; }
    const firstCounty = countyData.find((d) => d.state === name);
    const stateShape = stateFeature.features.find((item) => String(item.id).padStart(2, '0') === firstCounty?.fips.slice(0, 2));
    if (!stateShape) { setView(BASE_VIEW); return; }
    const [[x0, y0], [x1, y1]] = path.bounds(stateShape);
    if (![x0, y0, x1, y1].every(Number.isFinite)) { setView(BASE_VIEW); return; }
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const w = Math.min(WIDTH, Math.max(95, (x1 - x0) * 1.45, (y1 - y0) * 1.45 * WIDTH / HEIGHT));
    setView({ x: cx - w / 2, y: cy - w * HEIGHT / WIDTH / 2, w, h: w * HEIGHT / WIDTH });
  };
  const zoom = (factor, px = WIDTH / 2, py = HEIGHT / 2) => {
    setView((old) => {
      const w = Math.min(WIDTH * 1.5, Math.max(35, old.w * factor));
      const h = w * HEIGHT / WIDTH;
      return { x: old.x + (old.w - w) * (px / WIDTH), y: old.y + (old.h - h) * (py / HEIGHT), w, h };
    });
  };
  const onWheel = (event) => {
    event.preventDefault();
    const rect = svgRef.current.getBoundingClientRect();
    zoom(event.deltaY < 0 ? 0.82 : 1.22, ((event.clientX - rect.left) / rect.width) * WIDTH, ((event.clientY - rect.top) / rect.height) * HEIGHT);
  };
  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    didDragRef.current = false;
    dragRef.current = { x: event.clientX, y: event.clientY, view };
  };
  const onPointerMove = (event) => {
    if (!dragRef.current) return;
    if (Math.abs(event.clientX - dragRef.current.x) + Math.abs(event.clientY - dragRef.current.y) <= 5 && !didDragRef.current) return;
    if (!didDragRef.current) {
      didDragRef.current = true;
      svgRef.current.setPointerCapture(event.pointerId);
    }
    const rect = svgRef.current.getBoundingClientRect();
    const dx = (event.clientX - dragRef.current.x) * dragRef.current.view.w / rect.width;
    const dy = (event.clientY - dragRef.current.y) * dragRef.current.view.h / rect.height;
    setView({ ...dragRef.current.view, x: dragRef.current.view.x - dx, y: dragRef.current.view.y - dy });
  };
  const onPointerUp = (event) => {
    dragRef.current = null;
    if (svgRef.current.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  });

  return <div className={`app-shell ${activeView === 'map' ? 'map-shell' : ''}`}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><span /></div><div><strong>County Risk Explorer</strong><small>Resilience planning workspace</small></div></div>
      <div className="topbar-right"><nav className="view-nav" aria-label="Main views"><button className={activeView === 'map' ? 'active' : ''} aria-current={activeView === 'map' ? 'page' : undefined} onClick={() => setActiveView('map')}>Map explorer</button><button className={activeView === 'dashboard' ? 'active' : ''} aria-current={activeView === 'dashboard' ? 'page' : undefined} onClick={() => setActiveView('dashboard')}>Dashboard</button></nav><span className="data-pill"><span className="live-dot" /> FEMA NRI 2025</span><a href="https://www.fema.gov/emergency-managers/practitioners/resilience-analysis-and-planning-tool" target="_blank" rel="noreferrer">About RAPT <ArrowSquareOut size={14} /></a></div>
      <nav className="mobile-view-nav" aria-label="Main views"><button className={activeView === 'map' ? 'active' : ''} onClick={() => setActiveView('map')}>Map</button><button className={activeView === 'dashboard' ? 'active' : ''} onClick={() => { setActiveView('dashboard'); setSidebarOpen(false); }}>Dashboard</button></nav>
      {activeView === 'map' && <button className="mobile-menu icon-button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle map controls">{sidebarOpen ? <X size={21} /> : <List size={21} />}</button>}
    </header>
    {activeView === 'dashboard' ? <Dashboard initialHazard={layer} initialFips={selected} onOpenMap={() => setActiveView('map')} /> : <div className="workspace">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-scroll">
          <div className="section-kicker">MAP EXPLORER / 01</div>
          <h1>Explore county risk</h1>
          <p className="intro">Explore FEMA and model annual loss estimates. Compare counties to find where estimates differ.</p>
          <div className="section-rule" />
          <section className="control-section">
            <div className="section-heading"><span>01</span><h2>Find a place</h2></div>
            <label htmlFor="county-search">County or FIPS code</label>
            <div className="search-wrap"><MagnifyingGlass size={18} /><input id="county-search" value={query} onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }} onFocus={() => setShowSuggestions(true)} placeholder="Search counties..." autoComplete="off" />{query && <button aria-label="Clear search" onClick={() => { setQuery(''); setSelected(null); }}><X size={15} /></button>}
              {showSuggestions && query.trim() && <div className="suggestions">{matches.length ? matches.map((d) => <button key={d.fips} onClick={() => focusCounty(d.fips)}><MapPin size={16} /><span>{placeName(d)}<small>{d.state} · {d.fips}</small></span></button>) : <div className="no-results">No matching counties</div>}</div>}
            </div>
            <label htmlFor="state-filter">State</label>
            <div className="select-wrap"><select id="state-filter" value={state} onChange={(e) => focusState(e.target.value)}><option>All states</option>{states.map((s) => <option key={s}>{s}</option>)}</select><CaretDown size={15} /></div>
          </section>
          <div className="section-rule" />
          <section className="control-section">
            <div className="section-heading"><span>02</span><h2>Choose a layer</h2></div>
            <p className="section-help">Expected annual loss</p>
            <div className="layer-list">{layers.map((item) => <button key={item.key} className={`layer-option ${layer === item.key ? 'active' : ''}`} onClick={() => setLayer(item.key)}><span className="radio"><span /></span><span><small>{item.eyebrow}</small><strong>{item.label}</strong></span><span className="layer-arrow">↗</span></button>)}</div>
          </section>
          <div className="section-rule" />
          <section className="control-section legend-section">
            <div className="section-heading"><span>03</span><h2>Map legend</h2></div>
            <p className="section-help">{mode === 'comparison' ? `${layerName}: model − FEMA ${differenceMetric === 'percent' ? '(%)' : '(USD/year)'}` : `${modeName} · USD/year`}</p>
            <div className="gradient-key">{(mode === 'comparison' ? differenceColors : lossColors).map((color) => <span key={color} style={{ background: color }} />)}</div>
            <div className="legend-labels">{mode === 'comparison' ? <><span>Model lower</span><span>0</span><span>Model higher</span></> : <><span>Lower loss</span><span>Higher loss</span></>}</div>
            <div className="legend-breaks">{mode === 'comparison' ? <><span>{(differenceMetric === 'percent' ? signedPercent(-scale.differences[1]) : legendMoney(-scale.differences[1]))}</span><span>±{differenceMetric === 'percent' ? `${scale.differences[0].toFixed(1)}%` : legendMoney(scale.differences[0])}</span><span>{(differenceMetric === 'percent' ? signedPercent(scale.differences[1]) : legendMoney(scale.differences[1]))}</span></> : scale.losses.map((value, index) => <span key={index}>{legendMoney(value)}</span>)}</div>
            <div className="no-data-key"><i className="missing-swatch" />{mode === 'comparison' ? 'Comparison unavailable' : 'No data'}</div>
            <p className="legend-note">{mode === 'comparison' ? 'Blue: model below FEMA. Orange: model above FEMA. White: equal estimates. Color bands split nonzero absolute differences at the national 50th and 85th percentiles.' : 'Shared national quintiles of positive FEMA and model estimates. The same color means the same dollar range in both views. Zero loss is off-white.'} Scales stay fixed when filtering states.</p>
            {mode === 'comparison' && differenceMetric === 'percent' && <p className="legend-note">Percent difference uses FEMA as the denominator. Counties with zero FEMA EAL are unavailable in this view.</p>}
          </section>
          {mode === 'comparison' && <section className="hotspots-section">
            <div className="section-heading"><h2>Largest differences</h2></div>
            <p className="section-help">{state === 'All states' ? 'Nationwide' : state} · ranked by absolute {differenceMetric === 'percent' ? 'percent' : 'dollar'} difference</p>
            <ol className="hotspot-list">{hotspots.map(({ county, value }) => <li key={county.fips}><button onClick={() => focusCounty(county.fips)} aria-pressed={selected === county.fips}><span>{placeName(county)}, {county.stateCode}</span><strong>{formatDifference(value)}</strong></button></li>)}</ol>
            {!hotspots.length && <p className="legend-note">No paired estimates available for this selection.</p>}
          </section>}
        </div>
        <div className="sidebar-foot"><Info size={16} /><span>Source: FEMA National Risk Index, December 2025. Values are estimates, not observed losses.</span></div>
      </aside>
      <main className="map-area">
        <div className="map-header"><div><div className="map-kicker">{state === 'All states' ? 'UNITED STATES' : state.toUpperCase()} <span>/</span> {modeName.toUpperCase()}</div><h2>{layerName} {mode === 'comparison' ? 'estimate difference' : 'expected annual loss'}</h2></div><div className="map-count">{number(availableCount)} <span>counties with {mode === 'comparison' ? 'comparison data' : 'estimates'}</span></div></div>
        <div className="map-view-bar">
          <div className="map-mode-switch" role="group" aria-label="Map estimate source">{[['fema', 'FEMA'], ['model', 'Our model'], ['comparison', 'Comparison']].map(([key, label]) => <button key={key} aria-pressed={mode === key} disabled={key !== 'fema' && !modelData} onClick={() => setMapMode(key)}>{label}</button>)}</div>
          {mode === 'comparison' && <div className="difference-switch" role="group" aria-label="Difference measure"><button aria-pressed={differenceMetric === 'difference'} onClick={() => setDifferenceMetric('difference')}>$ difference</button><button aria-pressed={differenceMetric === 'percent'} onClick={() => setDifferenceMetric('percent')}>% difference</button></div>}
          {!modelData && <span className="map-availability">All-hazards model output is not yet available.</span>}
        </div>
        <div className="map-stage">
          <svg ref={svgRef} className="map-svg" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${layerName} county map: ${modeName}${mode === 'comparison' ? `, ${differenceMetric === 'percent' ? 'percent' : 'dollar'} difference` : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            <defs><pattern id="missing-data" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e1e3de" /><path d="M0 6L6 0" stroke="#a4ada5" strokeWidth="1" /></pattern></defs>
            <rect x="-500" y="-500" width="2000" height="1600" fill="#eaf0ee" />
            {shapes.map((shape) => { const d = dataByFips.get(shape.id); const dim = state !== 'All states' && d?.state !== state; return <path key={shape.id} d={shape.path} fill={colorFor(d)} opacity={dim ? 0.19 : 1} stroke={selected === shape.id ? '#153d30' : '#fff'} strokeWidth={selected === shape.id ? Math.max(1, view.w / 200) : Math.max(0.25, view.w / 1700)} className="county-shape" onMouseEnter={() => setHovered(shape.id)} onMouseLeave={() => setHovered(null)} onClick={() => { if (!didDragRef.current && d) { setSelected(shape.id); setQuery(`${placeName(d)}, ${d.stateCode}`); } }} />; })}
            <path d={stateBorders} fill="none" stroke="#6e867d" strokeWidth={Math.max(0.55, view.w / 1100)} pointerEvents="none" />
          </svg>
          {hoveredCounty && <div className="map-hover"><strong>{placeName(hoveredCounty)}, {hoveredCounty.stateCode} · {layerName}</strong><span>FEMA: {money(hoveredValues.fema)}{hoveredValues.fema != null ? '/year' : ''}</span><span>Our model: {money(hoveredValues.model)}{hoveredValues.model != null ? '/year' : ''}</span><span>Model − FEMA: {signedMoney(hoveredValues.difference)} · {signedPercent(hoveredValues.percent)}</span></div>}
          <div className="map-tools"><button aria-label="Zoom in" onClick={() => zoom(0.75)}><Plus size={18} /></button><button aria-label="Zoom out" onClick={() => zoom(1.33)}><Minus size={18} /></button><button aria-label="Reset map view" onClick={() => focusState('All states')}><Crosshair size={18} /></button></div>
          <div className="map-scale">Drag to pan <span>·</span> Scroll to zoom <span>·</span> Click a county</div>
        </div>
        {selectedData ? <footer className="detail-panel comparison-detail" aria-label="Selected county estimates"><button className="detail-close" onClick={() => { setSelected(null); setQuery(''); }} aria-label="Close county details"><X size={18} /></button><div className="detail-title"><div className="section-kicker">{layerName.toUpperCase()} <span>·</span> FIPS {selectedData.fips}</div><h3>{placeName(selectedData)}, {selectedData.stateCode}</h3><p>{selectedData.state} <span>·</span> Population {number(selectedData.population)}</p><button className="breakdown-link" onClick={() => setActiveView('dashboard')}>View breakdown <ArrowSquareOut size={13} /></button></div><div className="detail-metrics"><div><small>FEMA BASELINE</small><strong>{money(selectedValues.fema)}</strong><span>per year</span></div><div><small>OUR MODEL</small><strong>{money(selectedValues.model)}</strong><span>{modelData ? 'per year' : 'Model output unavailable'}</span></div><div><small>MODEL − FEMA</small><strong>{signedMoney(selectedValues.difference)}</strong><span>{selectedValues.percent != null ? signedPercent(selectedValues.percent) : selectedValues.fema === 0 && selectedValues.model != null ? 'Percentage unavailable: FEMA is zero' : 'Comparison unavailable'}</span></div></div><p className="comparison-explanation">{selectedValues.difference == null ? 'Both estimates are required for comparison.' : selectedValues.difference === 0 ? 'Model and FEMA estimate the same annual loss.' : `Model estimates ${selectedValues.difference > 0 ? 'higher' : 'lower'} annual loss than FEMA.`}</p></footer> : <div className="empty-detail"><MapPin size={18} /><span>Select a county to compare FEMA and model annual loss estimates.</span></div>}
      </main>
    </div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
