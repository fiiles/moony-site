// public/js/projection.js: the projection model on the landing page. The pure part runs in node:vm without a document;
// the page part runs against a fake of the model's markup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/js/projection.js', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../src/data/projection-model.json', import.meta.url), 'utf8'));
const load = (context = {}) => { vm.runInNewContext(source, context); return context.MoonyProjection; };
const P = load();
// A fixed reference: the sample profile of 6 December 2026. The data file may move on (Task 9); these tests do not.
const model = { start: 319909, target: 975336, years: 20, band: 0.02 };
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('deposits compound monthly as in the app (contribution_future_value)', () => {
  near(P.fvDeposits(1000, 0.07, 12), 12392.59);
  near(P.fvDeposits(1000, 0.07, 120), 173084.81);
  assert.equal(P.fvDeposits(1000, 0, 120), 120000);
  assert.equal(P.fvDeposits(1000, 0.07, 0), 0);
});

test("with no deposit the model lands on the app's own 20-year figure", () => {
  near(P.impliedRate(319909, 975336, 20), 0.05731986, 1e-8);
  near(P.summary(model, 0).end, 975336);
});

test("a deposit adds exactly its own future value", () => {
  const r = P.impliedRate(model.start, model.target, model.years);
  near(P.summary(model, 300).end, 975336 + P.fvDeposits(300, r, 240));
  near(P.summary(model, 300).end, 1109630.28);
});

test('deposits and growth add up to the gain', () => {
  const s = P.summary(model, 300);
  assert.equal(s.contributions, 72000);
  near(s.gain, s.end - model.start);
  near(s.contributions + s.growth, s.gain);
});

test('the band is ± 2 percentage points: equal today, low below and high above later', () => {
  const points = P.series(model, 300);
  assert.equal(points.length, 21);
  for (const k of ['low', 'mid', 'high']) near(points[0][k], model.start);
  for (const p of points.slice(1)) assert.ok(p.low < p.mid && p.mid < p.high, `year ${p.year}`);
  assert.equal(points[20].base, model.start + 300 * 240);
});

test('grid steps are 1, 2, 2.5 or 5 times a power of ten', () => {
  assert.equal(P.niceStep(1000000, 4), 250000);
  assert.equal(P.niceStep(2100000, 4), 1000000);
  assert.equal(P.niceStep(1800000, 4), 500000);
});

test('geometry spans the plot, closes the band and keeps the ticks inside', () => {
  const g = P.geometry(P.series(model, 300), 600, 210, 54);
  assert.ok(g.mid.startsWith('M0.0 '));
  assert.ok(g.band.endsWith('Z'));
  assert.deepEqual([g.end.x, g.labelX, g.gridEnd], [546, 556, 552]);
  assert.ok(g.ticks.length >= 3 && g.ticks.every((t) => t.y >= 0 && t.y <= 210));
});

test('the embedded model is complete and starts at 300 € a month', () => {
  for (const k of ['asOf', 'currency', 'netWorth', 'netWorth20', 'years', 'band', 'deposit', 'depositMax', 'depositStep']) assert.ok(k in data, k);
  assert.deepEqual([data.deposit, data.years, data.band, data.currency], [300, 20, 0.02, 'EUR']);
  assert.ok(data.netWorth20 > data.netWorth && data.deposit <= data.depositMax && data.deposit % data.depositStep === 0);
});

function fakePage() {
  const el = (extra = {}) => ({ attrs: {}, textContent: '', hidden: false, setAttribute(n, v) { this.attrs[n] = v; }, ...extra });
  const roles = {};
  for (const r of ['value', 'delta', 'out', 'contrib', 'contribNote', 'growth', 'svg', 'band', 'mid', 'base', 'end', 'grid']) roles[r] = el();
  const listeners = {};
  roles.deposit = el({ value: '300', addEventListener(type, fn) { listeners[type] = fn; } });
  roles.box = el({ clientWidth: 600 });
  const ticks = [0, 1, 2, 3, 4].map(() => el());
  const fallback = el();
  const root = el({
    hidden: true,
    dataset: { start: '319909', target: '975336', years: '20', band: '0.02', currency: 'EUR', locale: 'cs-CZ', delta: '{gain} oproti dnešku · scénáře {low} až {high}', perMonth: '{amount} měsíčně' },
    querySelector: (selector) => roles[/data-role="(\w+)"/.exec(selector)[1]],
    querySelectorAll: (selector) => (selector === '[data-role="tick"]' ? ticks : []),
    parentNode: { querySelector: (selector) => (selector === '[data-projection-fallback]' ? fallback : null) },
  });
  const document = { querySelectorAll: (selector) => (selector === '[data-projection]' ? [root] : []) };
  return { document, root, roles, fallback, listeners };
}

test('on a page the model replaces the screenshot, starts at 300 € and follows the slider', () => {
  const page = fakePage();
  load({ document: page.document });
  assert.equal(page.root.hidden, false);
  assert.equal(page.fallback.hidden, true);
  const money = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  assert.equal(page.roles.value.textContent, money.format(P.summary(model, 300).end));
  assert.equal(page.roles.out.textContent, money.format(300));
  assert.match(page.roles.delta.textContent, /^\+.+ oproti dnešku · scénáře .+ až .+$/);
  assert.ok(page.roles.mid.attrs.d.startsWith('M0.0 '));
  page.roles.deposit.value = '0';
  page.listeners.input();
  assert.equal(page.roles.value.textContent, money.format(975336));
});
