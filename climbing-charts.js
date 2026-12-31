// Draws the climbing stats and charts from climbing-stats.js.
(() => {
  if (typeof CLIMBING_STATS === 'undefined') return; // keep the "no data yet" message

  const root = document.querySelector('#climbing-stats');
  const kinds = ['Boulder', 'Sport'].filter(k => CLIMBING_STATS[k]);
  let kind = kinds[0];
  let placeTip = null; // repositions the open tooltip, if any

  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }

  const localDate = text => { const [y, m, d = 1] = text.split('-').map(Number); return new Date(y, m - 1, d); };
  const format = (text, options) => localDate(text).toLocaleDateString('en-US', options);
  const sum = counts => Object.values(counts).reduce((a, b) => a + b, 0);
  const sends = n => `${n} ${n === 1 ? 'send' : 'sends'}`;

  // Violet, pink, orange, yellow: the harder the grade, the brighter the color.
  function gradeColor(i, n) {
    const t = n > 1 ? i / (n - 1) : 1;
    return `oklch(${0.56 + 0.32 * t} ${0.23 - 0.05 * t} ${(290 + 165 * t) % 360})`;
  }
  const swatch = color => { const s = el('i', 'swatch'); s.style.background = color; return s; };

  function table(headings, rows) {
    const row = (tag, cells) => el('tr', '', ...cells.map(c => el(tag, '', String(c))));
    return el('details', 'chart-table', el('summary', '', 'View as table'),
      el('div', 'scroll', el('table', '', el('thead', '', row('th', headings)), el('tbody', '', ...rows.map(r => row('td', r))))));
  }

  function column(value, max, label, bar) {
    bar.style.height = `${value / max * 100}%`;
    return el('div', 'col', el('div', 'track', el('span', 'value', value ? String(value) : ''), bar), el('span', 'label', label));
  }

  function chart(title, columns, ...rest) {
    return el('article', 'graph', el('h3', '', title), el('div', 'graph-area', el('div', 'scroll', el('div', 'columns', ...columns)), ...rest));
  }

  function gradeChart({ grades }) {
    const max = Math.max(...grades.map(([, n]) => n));
    return chart('Grade distribution', grades.map(([grade, n], i) => {
      const bar = el('div', 'bar');
      bar.style.background = gradeColor(i, grades.length);
      return column(n, max, grade, bar);
    }),
      table(['Grade', 'Sends'], grades));
  }

  function monthChart({ months, grades }) {
    const gradeNames = grades.map(([grade]) => grade);
    const color = grade => gradeColor(gradeNames.indexOf(grade), gradeNames.length);
    const max = Math.max(1, ...months.map(m => sum(m.counts)));
    const tip = el('div', 'tip');
    tip.hidden = true;

    const columns = months.map(({ month, counts }, i) => {
      const total = sum(counts), used = gradeNames.filter(b => counts[b]);
      const bar = el('div', 'bar stacked', ...used.map(b => {
        const segment = el('span');
        segment.style.flexGrow = counts[b];
        segment.style.background = color(b);
        return segment;
      }));
      const short = format(month, { month: 'short' });
      const col = column(total, max, i === 0 || month.endsWith('-01') ? `${short} ’${month.slice(2, 4)}` : short, bar);
      const name = format(month, { month: 'long', year: 'numeric' });
      col.tabIndex = 0;
      col.setAttribute('role', 'img');
      col.setAttribute('aria-label', `${name}: ${sends(total)}${used.map(b => `, ${b}: ${counts[b]}`).join('')}`);

      const show = () => {
        tip.replaceChildren(el('strong', '', `${name}: ${sends(total)}`),
          ...[...used].reverse().map(b => el('span', '', swatch(color(b)), `${b}: ${counts[b]}`)));
        tip.hidden = false;
        placeTip = place;
        place();
      };
      const place = () => {
        const box = col.getBoundingClientRect();
        const left = box.left + box.width / 2 - tip.offsetWidth / 2;
        tip.style.left = `${Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8))}px`;
        tip.style.top = `${Math.max(8, box.top - tip.offsetHeight - 6)}px`;
      };
      const hide = () => { tip.hidden = true; placeTip = null; };
      col.addEventListener('pointerenter', show);
      col.addEventListener('focus', show);
      col.addEventListener('pointerleave', hide);
      col.addEventListener('blur', hide);
      return col;
    });

    const legend = el('div', 'legend', ...gradeNames.map(b => el('span', '', swatch(color(b)), b)));
    return chart('Sends by month', columns, legend, tip,
      table(['Month', ...gradeNames, 'Total'], months.map(m =>
        [format(m.month, { month: 'short', year: 'numeric' }), ...gradeNames.map(b => m.counts[b] || 0), sum(m.counts)])));
  }

  function render() {
    placeTip = null;
    const stats = CLIMBING_STATS[kind];
    const tile = (value, label) => el('div', 'stat', el('strong', '', String(value)), el('span', '', label));
    root.replaceChildren(
      el('div', 'stats', tile(stats.total, 'Total climbs'), tile(stats.hardest, 'Hardest grade')),
      gradeChart(stats), monthChart(stats));
  }

  document.querySelector('#climbing-source').textContent =
    `Updated ${format(CLIMBING_STATS.updated, { month: 'long', day: 'numeric', year: 'numeric' })}.`;

  if (kinds.length > 1) {
    const buttons = kinds.map(k => {
      const button = el('button', '', k);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(k === kind));
      button.addEventListener('click', () => {
        kind = k;
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        render();
      });
      return button;
    });
    const toggle = el('div', 'toggle', ...buttons);
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Climb type');
    root.before(toggle);
  }
  addEventListener('scroll', () => placeTip?.(), { passive: true, capture: true });
  render();
})();
