import { mountSpectra } from './g06-complete-spectra.mjs';
import { mountPhysics } from './g06-complete-physics.mjs';

const root = document.querySelector('body[data-learn-slug="graphene-raman-spectrum-map"]');
const dataUrl = '/assets/data/graphene-raman/g06-complete.json';

const f = value => Number(value.toFixed(2));
const map = (value, from, to, start, end) => start + (end - start) * (value - from) / (to - from);
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function drawHelpers(root, data) {
  const by = id => root.querySelector('#' + id);
  const $ = selector => Array.from(root.querySelectorAll('.g06-complete-panel ' + selector));
  const t = (ja, en) => document.documentElement.dataset.lang === 'ja' ? ja : en;
  const style = getComputedStyle(document.documentElement);
  const color = property => style.getPropertyValue(property).trim();
  const ink = color('--color-text'), gray = color('--ink-2'), mute = color('--color-neutral');
  const axis = color('--color-neutral'), white = color('--color-bg');
  const grid = 'color-mix(in srgb, ' + axis + ' 22%, ' + white + ')';
  const slate = 'color-mix(in srgb, ' + axis + ' 72%, ' + white + ')';
  const amber = color('--learn-toggle-accent') || color('--panel-selected-background');
  const blue = color('--color-indigo'), red = color('--color-accent-suo');
  const teal = color('--color-jade'), mauve = color('--color-violet');

  const wbox = id => Math.max(1, Math.floor(by(id).getBoundingClientRect().width));
  const txt = (x, y, text, size = 16, fill = ink, weight = 400, anchor = 'middle', extra = '') =>
    '<text x="' + f(x) + '" y="' + f(y) + '" text-anchor="' + anchor + '" font-size="' + size +
    '" font-weight="' + weight + '" fill="' + fill + '" ' + extra + '>' + text + '</text>';
  const line = (x, y, u, v, stroke = axis, width = 1, dash = '', extra = '') =>
    '<line x1="' + f(x) + '" x2="' + f(u) + '" y1="' + f(y) + '" y2="' + f(v) + '" stroke="' + stroke +
    '" stroke-width="' + width + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' ' + extra + '/>';
  const rect = (x, y, width, height, fill, radius = 0, extra = '') =>
    '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(width) + '" height="' + f(height) + '" fill="' + fill +
    '" rx="' + radius + '" ' + extra + '/>';
  const dot = (x, y, radius, fill = ink, stroke = 'none', width = 0) =>
    '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + radius + '" fill="' + fill + '" stroke="' + stroke +
    '" stroke-width="' + width + '"/>';
  const pathD = points => 'M' + points.map(([x, y]) => f(x) + ',' + f(y)).join('L');
  const path = (d, stroke = ink, width = 1.6, fill = 'none', extra = '') =>
    '<path d="' + d + '" stroke="' + stroke + '" stroke-width="' + width + '" fill="' + fill +
    '" stroke-linejoin="round" stroke-linecap="round" ' + extra + '/>';

  function arr(x0, y0, x1, y1, stroke = ink, width = 3, size = 10, dash = '') {
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length < .7) return '';
    const head = Math.min(size, length * .63);
    const dx = (x1 - x0) / length, dy = (y1 - y0) / length;
    const x = x1 - dx * head, y = y1 - dy * head;
    const wing = head * .48;
    return line(x0, y0, x + dx * .6, y + dy * .6, stroke, Math.min(width, wing * 1.4), dash) +
      path(pathD([[x1,y1],[x - dy * wing,y + dx * wing],[x + dy * wing,y - dx * wing]]) + 'Z', 'none', 0, stroke);
  }
  function render(id, width, height, content, description, interactive = false) {
    const label = escape(description);
    by(id).innerHTML = '<svg viewBox="0 0 ' + width + ' ' + height + '" role="' + (interactive ? 'group' : 'img') +
      '" aria-label="' + label + '"><title>' + label + '</title>' + content + '</svg>';
  }
  function clip(id, left, top, right, bottom, content) {
    return '<defs><clipPath id="g06-clip-' + id + '">' + rect(left,top,right-left,bottom-top,white) +
      '</clipPath></defs><g clip-path="url(#g06-clip-' + id + ')">' + content + '</g>';
  }

  const point = value => '<tspan class="g06-point">' + escape(value) + '</tspan>';
  const script = value => '<tspan class="g06-script" font-size="72%" baseline-shift="sub">' + escape(value) + '</tspan>';
  const vector = (sub = '') => '<tspan class="g06-vector">q</tspan>' + (sub ? script(sub) : '');
  const representation = () => '<tspan class="g06-representation">E</tspan>' + script('2g');
  return {by,$,data,t,f,ink,gray,mute,grid,axis,slate,amber,blue,red,teal,mauve,white,txt,line,rect,dot,pathD,path,arr,render,clip,map,wbox,point,vector,representation};
}

async function initialize() {
  const status = root.querySelector('[data-g06-load]');
  try {
    const response = await fetch(dataUrl);
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const helpers = drawHelpers(root, data);
    const repaintSpectra = mountSpectra(root, helpers);
    const repaintPhysics = mountPhysics(root, helpers);
    const paint = () => {
      repaintSpectra();
      repaintPhysics();
    };
    paint();
    root.dataset.g06 = 'ready';
    status.hidden = true;

    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
    };
    const resized = new ResizeObserver(schedule);
    resized.observe(root.querySelector('#p1'));
    new MutationObserver(schedule).observe(document.documentElement, {attributes:true,attributeFilter:['data-lang']});
    document.fonts.ready.then(schedule);
  } catch (error) {
    root.dataset.g06 = 'unavailable';
    status.querySelector('.i18n-ja').textContent = '図のデータを読み込めなかった。ページを再読み込みすると再試行できる。';
    status.querySelector('.i18n-en').textContent = 'The figure data could not be loaded. Reload the page to try again.';
    console.error('G06 panels', error);
  }
}

if (root) initialize();