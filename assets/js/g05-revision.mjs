import {mountPanel01} from './g05-panel01.mjs';
import {mountPanel02} from './g05-panel02.mjs';
import {mountPanel03} from './g05-panel03.mjs';

const roots = [
  [document.getElementById('g05-panel01'), mountPanel01],
  [document.getElementById('g05-panel02'), mountPanel02],
  [document.getElementById('g05-panel03'), mountPanel03],
];

async function initialize() {
  const response = await fetch(window.GraphenePhononModel.DATA_URL);
  if (!response.ok) throw new Error('Failed to load the graphene phonon data');
  const model = window.GraphenePhononModel.create(await response.json());
  for (const [root, mount] of roots) {
    if (!root) continue;
    mount(root, model);
    root.dataset.ready = 'true';
  }
}

initialize().catch(error => {
  console.error(error);
  for (const [root] of roots) {
    if (!root || root.dataset.ready === 'true') continue;
    const message = document.createElement('p');
    message.className = 'learn-panel-note';
    message.setAttribute('role', 'status');
    message.innerHTML = '<span class="i18n-en">The dispersion data could not be loaded.</span><span class="i18n-ja">分散データを読み込めなかった。</span>';
    root.append(message);
  }
});
