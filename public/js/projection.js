// The projection picture on the landing page: one slider for the monthly deposit moves the number and the line.
// A model of the sample profile, not the app's calculation: net worth grows at the one yearly rate that turns today's
// figure into the app's own 20-year figure without deposits, and deposits compound monthly as in the app.
// No request, no storage. The screenshot next to it stays for visitors without script.
var MoonyProjection = (function () {
  'use strict';

  /** Future value of equal monthly deposits paid at the end of each month; `rate` is yearly (0.07 for 7 %). */
  function fvDeposits(deposit, rate, months) {
    if (months <= 0) return 0;
    if (rate === 0) return deposit * months;
    var monthly = rate / 12;
    return (deposit * (Math.pow(1 + monthly, months) - 1)) / monthly;
  }

  /** The yearly rate that grows `start` into `target` in `years`. */
  function impliedRate(start, target, years) {
    return Math.pow(target / start, 1 / years) - 1;
  }

  function value(model, deposit, rate, year) {
    return model.start * Math.pow(1 + rate, year) + fvDeposits(deposit, rate, year * 12);
  }

  /** One point a year from today (year 0) to the horizon: expected, worse, better, and today's net worth plus deposits. */
  function series(model, deposit) {
    var rate = impliedRate(model.start, model.target, model.years);
    var points = [];
    for (var year = 0; year <= model.years; year++) {
      points.push({
        year: year,
        mid: value(model, deposit, rate, year),
        low: value(model, deposit, rate - model.band, year),
        high: value(model, deposit, rate + model.band, year),
        base: model.start + deposit * year * 12,
      });
    }
    return points;
  }

  /** The figures around the chart: the horizon's value and scenarios, the gain, the deposits and the growth. */
  function summary(model, deposit) {
    var points = series(model, deposit);
    var end = points[points.length - 1];
    var contributions = deposit * model.years * 12;
    return { end: end.mid, low: end.low, high: end.high, gain: end.mid - model.start, contributions: contributions, growth: end.mid - model.start - contributions };
  }

  /** A grid step of 1, 2, 2.5 or 5 times a power of ten that cuts `span` into about `parts`. */
  function niceStep(span, parts) {
    var raw = span / parts;
    var magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
    var steps = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * magnitude >= raw) return steps[i] * magnitude;
    return 10 * magnitude;
  }

  /** SVG geometry of the chart in a `width` × `height` box, with `padRight` px kept for the tick labels. */
  function geometry(points, width, height, padRight) {
    var padTop = 12;
    var padBottom = 5;
    var n = points.length;
    var top = 0;
    for (var i = 0; i < n; i++) top = Math.max(top, points[i].high);
    top *= 1.06;
    var x = function (k) { return ((k / (n - 1)) * (width - padRight)).toFixed(1); };
    var y = function (v) { return (padTop + (1 - v / top) * (height - padTop - padBottom)).toFixed(1); };
    var line = function (key) {
      var d = '';
      for (var k = 0; k < n; k++) d += (k ? 'L' : 'M') + x(k) + ' ' + y(points[k][key]);
      return d;
    };
    var back = '';
    for (var k = n - 1; k >= 0; k--) back += 'L' + x(k) + ' ' + y(points[k].low);
    var step = niceStep(top, 4);
    var ticks = [];
    for (var v = step; v <= top; v += step) ticks.push({ value: v, y: Number(y(v)) });
    return {
      band: line('high') + back + 'Z',
      mid: line('mid'),
      base: line('base'),
      end: { x: Number(x(n - 1)), y: Number(y(points[n - 1].mid)) },
      ticks: ticks,
      gridEnd: width - padRight + 6,
      labelX: width - padRight + 10,
    };
  }

  return { fvDeposits: fvDeposits, impliedRate: impliedRate, series: series, summary: summary, niceStep: niceStep, geometry: geometry };
})();

(function () {
  if (typeof document === 'undefined') return;
  var roots = document.querySelectorAll('[data-projection]');
  for (var i = 0; i < roots.length; i++) start(roots[i]);

  function start(root) {
    var data = root.dataset;
    var model = { start: Number(data.start), target: Number(data.target), years: Number(data.years), band: Number(data.band) };
    var money = new Intl.NumberFormat(data.locale, { style: 'currency', currency: data.currency, maximumFractionDigits: 0 });
    var signed = new Intl.NumberFormat(data.locale, { style: 'currency', currency: data.currency, maximumFractionDigits: 0, signDisplay: 'always' });
    var compact = new Intl.NumberFormat(data.locale, { style: 'currency', currency: data.currency, notation: 'compact', maximumFractionDigits: 1 });
    var role = function (name) { return root.querySelector('[data-role="' + name + '"]'); };
    var input = role('deposit');
    var box = role('box');
    var svg = role('svg');
    var ticks = root.querySelectorAll('[data-role="tick"]');
    var fallback = root.parentNode && root.parentNode.querySelector('[data-projection-fallback]');

    function render() {
      var deposit = Number(input.value);
      var s = MoonyProjection.summary(model, deposit);
      role('value').textContent = money.format(s.end);
      role('delta').textContent = data.delta.replace('{gain}', signed.format(s.gain)).replace('{low}', compact.format(s.low)).replace('{high}', compact.format(s.high));
      role('out').textContent = money.format(deposit);
      role('contrib').textContent = money.format(s.contributions);
      role('contribNote').textContent = data.perMonth.replace('{amount}', money.format(deposit));
      role('growth').textContent = signed.format(s.growth);
      var width = Math.max(240, Math.floor(box.clientWidth));
      var height = width < 420 ? 170 : 210;
      var g = MoonyProjection.geometry(MoonyProjection.series(model, deposit), width, height, 54);
      svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));
      role('band').setAttribute('d', g.band);
      role('mid').setAttribute('d', g.mid);
      role('base').setAttribute('d', g.base);
      role('end').setAttribute('cx', String(g.end.x));
      role('end').setAttribute('cy', String(g.end.y));
      role('grid').setAttribute('d', g.ticks.map(function (t) { return 'M0 ' + t.y + 'H' + g.gridEnd; }).join(''));
      for (var k = 0; k < ticks.length; k++) {
        var tick = g.ticks[k];
        ticks[k].textContent = tick ? compact.format(tick.value) : '';
        ticks[k].setAttribute('x', String(g.labelX));
        ticks[k].setAttribute('y', tick ? String(tick.y + 3) : '0');
      }
    }

    root.hidden = false;
    if (fallback) fallback.hidden = true;
    input.addEventListener('input', render);
    if (typeof ResizeObserver === 'function') new ResizeObserver(render).observe(box);
    render();
  }
})();
