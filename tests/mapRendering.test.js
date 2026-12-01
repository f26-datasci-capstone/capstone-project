import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

test('map views render data, unavailable states, county details, and dashboard handoff', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    plugins: [{
      name: 'map-render-states',
      enforce: 'pre',
      transform(code, id) {
        if (!id.includes('/src/main.jsx?verify=')) return;
        const [mode, hazard, selected, metric] = id.split('verify=')[1].split(',');
        return code
          .replace("const [mapMode, setMapMode] = useState('fema')", `const [mapMode, setMapMode] = useState('${mode}')`)
          .replace("const [layer, setLayer] = useState('hurricane')", `const [layer, setLayer] = useState('${hazard}')`)
          .replace('const [selected, setSelected] = useState(null)', `const [selected, setSelected] = useState(${selected === 'none' ? 'null' : JSON.stringify(selected)})`)
          .replace("const [differenceMetric, setDifferenceMetric] = useState('difference')", `const [differenceMetric, setDifferenceMetric] = useState('${metric}')`)
          .replace("createRoot(document.getElementById('root')).render(<App />);", 'export default App;');
      },
    }],
  });
  try {
    for (const mode of ['fema', 'model', 'comparison']) {
      for (const hazard of ['hurricane', 'wildfire']) {
        const { default: App } = await server.ssrLoadModule(`/src/main.jsx?verify=${mode},${hazard},01001,difference`);
        const html = renderToStaticMarkup(React.createElement(App));
        assert(!html.includes('NaN'));
        assert(html.includes('Selected county estimates'));
        assert(html.includes('Autauga County'));
        assert(html.includes('FEMA BASELINE'));
        assert(html.includes('OUR MODEL'));
        assert(html.includes('View breakdown'));
        assert(html.includes('id="missing-data"'));
        const expectedMode = mode === 'fema' ? 'FEMA BASELINE' : mode === 'model' ? 'OUR MODEL' : 'MODEL − FEMA';
        assert(html.includes(expectedMode));
        if (hazard === 'wildfire') assert(html.includes('$27'));
        if (hazard === 'hurricane') assert(html.includes('$566,370'));
        if (mode === 'comparison') {
          assert(html.includes('Largest differences'));
          assert(html.includes('$ difference'));
          assert(html.includes('% difference'));
        }
      }
    }
    const { default: PercentMap } = await server.ssrLoadModule('/src/main.jsx?verify=comparison,wildfire,none,percent');
    const percentHtml = renderToStaticMarkup(React.createElement(PercentMap));
    assert(percentHtml.includes('zero FEMA EAL are unavailable'));
    assert(percentHtml.includes('percent difference'));
    const { default: AllHazards } = await server.ssrLoadModule('/src/main.jsx?verify=comparison,composite,none,difference');
    const unavailable = renderToStaticMarkup(React.createElement(AllHazards));
    assert(unavailable.includes('All-hazards model output is not yet available.'));
    assert(!unavailable.includes('Largest differences'));
    assert.equal((unavailable.match(/disabled=""/g) || []).length, 2);
    const { default: MissingCounty } = await server.ssrLoadModule('/src/main.jsx?verify=comparison,wildfire,72001,difference');
    assert(renderToStaticMarkup(React.createElement(MissingCounty)).includes('Both estimates are required for comparison.'));
    const { default: Dashboard } = await server.ssrLoadModule('/src/Dashboard.jsx');
    const dashboard = renderToStaticMarkup(React.createElement(Dashboard, {
      initialFips: '01001', initialHazard: 'wildfire', onOpenMap() {},
    }));
    assert(dashboard.includes('Autauga County, AL'));
    assert(dashboard.includes('Wildfire loss breakdown'));
    assert(dashboard.includes('model $27'));
  } finally {
    await server.close();
  }
});
