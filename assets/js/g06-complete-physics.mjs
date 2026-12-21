import {excitationWavelength} from './g06-raman-model.mjs';
const cycleDuration = 5800;

function makeHoneycomb() {
  const spacing = 48;
  const rootThree = Math.sqrt(3);
  const points = [];
  const bonds = [];
  for (let a = -6; a <= 6; a++) {
    for (let b = -5; b <= 5; b++) {
      for (const sign of [1, -1]) {
        const x = spacing * rootThree * (a + (b - 1) / 2);
        const y = spacing * (1.5 * b - sign / 2);
        const radius = Math.hypot(x, y);
        if (radius < spacing * 5.5) points.push({x, y, sign, main: Math.abs(radius - spacing) < .01});
      }
    }
  }
  for (let index = 0; index < points.length; index++) {
    for (let previous = 0; previous < index; previous++) {
      const a = points[index], b = points[previous];
      if (Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - spacing) < .02) bonds.push([index, previous]);
    }
  }
  return {points, bonds};
}

export function mountPhysics(root, helpers) {
  const {by, data, t, f, ink, gray, axis, amber, blue, red, teal, white,
    txt, line, rect, dot, pathD, path, arr, render, wbox, point, vector} = helpers;
  const doc = root.ownerDocument || root;
  const browser = doc.defaultView;
  const switchGroup = by('switch3');
  const phaseInput = by('phase');
  const play = by('play');
  const phaseButtons = [...by('p4').querySelectorAll('button[data-at]')];
  const honeycomb = makeHoneycomb();
  let defect = true;
  let angle = 0;
  let startTime = 0;
  let frame = 0;

  function drawScale() {
    const id = 'scale';
    const width = Math.max(wbox(id), 275);
    const small = width < 485;
    const size = small ? 13.3 : 16.5;
    const height = small ? 150 : 159;
    const left = small ? 20 : 32;
    const right = width - left;
    const overviewY = 42;
    const detailY = small ? 119 : 121;
    const labelY = detailY + size + 8;
    const limit = 4 * Math.PI / excitationWavelength;
    const distance = data.bands[100][0];
    const enlargement = 400;
    const zoomWidth = (right - left) / enlargement;
    const overviewEnd = left + (right - left) * limit / distance;
    const detailEnd = left + enlargement * (overviewEnd - left);

    let drawing = path(pathD([
      [left, overviewY + 7], [left + zoomWidth, overviewY + 7],
      [right, detailY - 5], [left, detailY - 5]
    ]) + 'Z', 'none', 0, '#faf8f2');
    drawing += line(left, overviewY + 8, left, detailY - 7, '#ae9c7c', 1.2, '4 4');
    drawing += line(left + zoomWidth, overviewY + 7, right, detailY - 5, '#ae9c7c', 1.2, '4 4');
    drawing += line(left, overviewY, right, overviewY, '#4e5853', 2.1);
    drawing += line(left, overviewY - 8, left, overviewY + 8, '#4e5853', 1.5);
    drawing += line(right, overviewY - 8, right, overviewY + 8, '#4e5853', 1.45);
    drawing += line(left, overviewY, overviewEnd, overviewY, blue, 9);
    drawing += txt(left, overviewY - 13, point('Γ'), size + 5, ink);
    drawing += txt(right, overviewY - 13, point('K'), size + 5, ink);
    drawing += txt((left + right) / 2, overviewY - 10,
      point('Γ') + '–' + point('K') + t('　約 ', '  ≈ ') + distance.toFixed(1) + ' nm⁻¹', size + 1, ink, 700);
    drawing += txt(right, overviewY + 26, point('Γ') + t(' 点付近を 400 倍に拡大', ' region magnified ×400'),
      size - .45, amber, 500, 'end');
    drawing += line(left, detailY, right, detailY, '#818981', 1.4);
    drawing += line(left, detailY - 7, left, detailY + 7, blue, 1.5);
    drawing += line(right, detailY - 6, right, detailY + 6, axis, 1.2);
    drawing += line(left, detailY, detailEnd, detailY, blue, 5);
    drawing += dot(detailEnd, detailY, 5.5, blue);
    drawing += txt(left, labelY, point('Γ'), size + 5, ink);
    drawing += txt((left + detailEnd) / 2, detailY - 10,
      t('約 ', '≈ ') + limit.toFixed(3) + ' nm⁻¹', size + .75, blue, 700);
    drawing += txt(right, labelY, t('約 ', '≈ ') + (distance / enlargement).toFixed(3) + ' nm⁻¹', size - .8, gray, 400, 'end');
    render(id, width, height, drawing, t(
      '波数空間で Γ から K まで約 17.0 nm⁻¹。波長 '+excitationWavelength+' nm の光が渡せる面内波数の上限は約 '+limit.toFixed(3)+' nm⁻¹。Γ 点付近を 400 倍に拡大した。',
      'The distance from Γ to K is about 17.0 nm⁻¹. At a wavelength of '+excitationWavelength+' nm, light can transfer an in-plane wavevector of at most about '+limit.toFixed(3)+' nm⁻¹. The region near Γ is magnified by a factor of 400.'
    ));
  }

  function drawBalance(two, active) {
    const id = two ? 'vecT' : 'vecD';
    const width = Math.min(392, Math.max(267, wbox(id)));
    const height = 163;
    const left = 25, right = width - 25;
    const top = 60, bottom = 100;
    const size = width < 320 ? 15 : 16.5;
    const color = two ? teal : amber;
    let drawing = line(left, top, left, bottom, '#c5cac3', 1.3, '4 4');
    drawing += line(right, top, right, bottom, '#c5cac3', 1.3, '4 4');
    drawing += arr(left, top, right, top, red, 4.2, 16) + dot(left, top, 4.3, red);
    drawing += txt(width / 2, 24, two ? t('一つ目のフォノン', 'First phonon') : t('フォノン', 'Phonon'), size + 1, ink, 600);
    drawing += txt(width / 2, top - 11, vector(two ? '1' : ''), 22, red, 700);
    if (active || two) {
      drawing += arr(right, bottom, left, bottom, color, 4.3, 16, two ? '' : '9 6') + dot(right, bottom, 4.3, color);
      drawing += txt(width / 2, bottom + 23, vector(two ? '2' : 'd'), 22, color, 700);
      drawing += txt(width / 2, height - 6, two
        ? t('二つ目のフォノン', 'Second phonon')
        : t('欠陥による弾性散乱', 'Elastic scattering by a defect'), size + 1, ink, 600);
    } else {
      drawing += line(left, bottom, right, bottom, '#a6aba4', 1.6, '4 5');
      drawing += txt(width / 2, height - 12, t('波数を補う散乱がない', 'No compensating scattering'), size, gray, 500);
    }
    const label = two
      ? t('二つのフォノンの波数ベクトルはほぼ逆向きで打ち消し合う。','The two phonon wavevectors are nearly opposite and cancel.')
      : active
        ? t('欠陥散乱による波数の変化がフォノンの波数を補う。','The wavevector change from defect scattering balances the phonon wavevector.')
        : t('フォノンの波数ベクトルを補う散乱がない。','No scattering balances the phonon wavevector.');
    render(id, width, height, drawing, label);
  }

  function showBalance() {
    const q = '<span class="g06-vector rp-variable rp-vector red">q</span>';
    const qd = '<span class="g06-vector rp-variable rp-vector gold">q</span><sub class="rp-sub">d</sub>';
    for (const button of switchGroup.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String((button.dataset.def === '1') === defect));
    }
    drawScale();
    drawBalance(false, defect);
    drawBalance(true, true);
    by('sumD').innerHTML = defect ? q + ' + ' + qd + ' ≈ <b>0</b>' : q + ' ≠ <b>0</b>';
    by('balanceD').innerHTML = defect
      ? t('欠陥散乱が波数を補う。', 'Defect scattering balances the wavevector.')
        + '<div class="energy red">' + t('光が失うエネルギーはフォノン 1 個分', 'Light loses the energy of one phonon') + '</div>'
      : t('光が渡せる波数では足りない。', 'Light cannot transfer enough wavevector.')
        + '<div class="energy">' + t('試料内部では D は現れない', 'D is absent in the sample interior') + '</div>';
    const result = defect
      ? [t('D は欠陥散乱で、2D は二つ目のフォノンで波数がつり合う。', 'Defect scattering balances the wavevector for D. For 2D, a second phonon does this.'), '']
      : [t('欠陥のない試料内部でも 2D は現れる。', '2D appears even in the defect-free interior.'),
         t('二つのフォノンの波数ベクトルがほぼ打ち消し合う。', 'The two phonon wavevectors nearly cancel.')];
    const markup = '<strong>' + result[0] + '</strong>' + (result[1] ? '<p>' + result[1] + '</p>' : '');
    const output = by('out3');
    if (output.innerHTML !== markup) output.innerHTML = markup;
  }

  const describeMode = index => [
    t('面内の x 方向で A と B が逆向きに動く。', 'A and B move in opposite directions along the in-plane x axis.'),
    t('面内の y 方向で A と B が逆向きに動く。', 'A and B move in opposite directions along the in-plane y axis.'),
    t('面に垂直な z 方向で A と B が逆向きに動く。', 'A and B move in opposite directions perpendicular to the sheet, along z.')
  ][index];

  function makeMode(id, index) {
    const width = 260, height = 223;
    const oblique = index === 2;
    const cosine = Math.cos(Math.PI / 6), sine = .5;
    const points = honeycomb.points.map(point => {
      const x = oblique ? cosine * point.x - sine * point.y : point.x;
      const y = oblique ? (sine * point.x + cosine * point.y) * .5 : point.y;
      return {x:130 + x, y:108 + y, main:point.main, sign:point.sign,
        visible: Math.abs(x) < 133 && Math.abs(y) < 109};
    });
    const links = honeycomb.bonds.filter(([a,b]) => points[a].visible || points[b].visible);
    const atom = 'g06-' + id + '-sphere';
    const metal = 'g06-' + id + '-bond';
    const fog = 'g06-' + id + '-fog';
    const mask = 'g06-' + id + '-mask';
    let drawing = '<defs>'
      + '<radialGradient id="' + atom + '" cx="29%" cy="22%" r="82%"><stop offset="0" stop-color="#b8bdb8"/><stop offset=".21" stop-color="#858b86"/><stop offset=".6" stop-color="#4e5350"/><stop offset=".89" stop-color="#353933"/><stop offset="1" stop-color="#212620"/></radialGradient>'
      + '<linearGradient id="' + metal + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#b6bbb6"/><stop offset=".5" stop-color="#414740"/><stop offset="1" stop-color="#80867e"/></linearGradient>'
      + '<radialGradient id="' + fog + '" cx="50%" cy="48%" r="53%"><stop offset="0" stop-color="white"/><stop offset=".52" stop-color="white"/><stop offset=".78" stop-color="#bbb"/><stop offset=".92" stop-color="#555"/><stop offset="1" stop-color="black"/></radialGradient>'
      + '<mask id="' + mask + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + width + '" height="' + height + '"><rect width="' + width + '" height="' + height + '" fill="url(#' + fog + ')"/></mask>'
      + '</defs><g mask="url(#' + mask + ')">';
    const [kx, ky] = index === 0 ? [1, 0] : index === 1 ? [0, -1] : [0, -Math.sqrt(.75)];
    drawing += '<path data-edge="1" fill="none" stroke="#777e77" stroke-width="4.9" stroke-linejoin="round"/>'
      + '<path data-edge="1" fill="none" stroke="#a2aba0" stroke-width="1.6" transform="translate(-0.55,-1.0)"/>';
    for (const [i, point] of points.entries()) {
      if (!point.visible) continue;
      const color = point.sign === 1 ? red : teal;
      drawing += '<g data-index="' + i + '">'
        + (point.main ? dot(0, 0, 8.1, white, color, 1.55) : '')
        + dot(0, 0, point.main ? 6.7 : 6.3, 'url(#' + atom + ')', '#414942', .5) + '</g>';
    }
    drawing += '</g><g data-arrows="true"></g>';
    const ax = 20, ay = 203;
    const scalar = 'class="g06-scalar rp-variable"';
    drawing += rect(0, 164, 61, 59, white, 8, 'opacity=".88"');
    drawing += arr(ax, ay, ax, ay - 24, gray, 1.6, 7);
    if (oblique) {
      drawing += arr(ax, ay, ax + 23, ay + 8, gray, 1.55, 7) + arr(ax, ay, ax - 13, ay + 11, gray, 1.55, 7);
      drawing += txt(ax + 11, ay - 20, 'z', 18, ink, 400, 'middle', scalar);
    } else {
      drawing += arr(ax, ay, ax + 24, ay, gray, 1.6, 7);
      drawing += txt(ax - 10, ay - 21, 'y', 18, ink, 400, 'middle', scalar);
      drawing += txt(ax + 29, ay + 9, 'x', 18, ink, 400, 'middle', scalar);
    }
    render(id, width, height, drawing, describeMode(index));
    const svg = by(id).querySelector('svg');
    const atoms = [...svg.querySelectorAll('[data-index]')].map(node => [node, Number(node.dataset.index)]);
    const rods = [...svg.querySelectorAll('[data-edge]')];
    const arrows = svg.querySelector('[data-arrows]');

    return {
      updateLocale() {
        const description = describeMode(index);
        svg.setAttribute('aria-label', description);
        svg.querySelector('title').textContent = description;
      },
      setPhase(cosPhase) {
        const positions = points.map(point => [
          point.x + kx * 3.35 * cosPhase * point.sign,
          point.y + ky * 3.35 * cosPhase * point.sign
        ]);
        const bondPath = links.map(([a,b]) =>
          'M' + f(positions[a][0]) + ',' + f(positions[a][1]) + 'L' + f(positions[b][0]) + ',' + f(positions[b][1])).join('');
        for (const rod of rods) rod.setAttribute('d', bondPath);

        let pointers = '';
        for (const [node, i] of atoms) {
          const [x,y] = positions[i];
          const point = points[i];
          node.setAttribute('transform', 'translate(' + f(x) + ',' + f(y) + ')');
          if (!point.main || Math.abs(cosPhase) < .035) continue;
          const amplitude = cosPhase * point.sign;
          const dx = kx * amplitude, dy = ky * amplitude;
          const start = 8.5 / Math.hypot(dx, dy);
          const length = oblique ? 20 : index === 1 ? 10.35 : 12.5;
          const x0 = x + dx * start, y0 = y + dy * start;
          const x1 = x0 + length * dx, y1 = y0 + length * dy;
          const color = point.sign === 1 ? red : teal;
          pointers += arr(x0, y0, x1, y1, white, 5.5, 9) + arr(x0, y0, x1, y1, color, 3.5, 7.6);
        }
        arrows.innerHTML = pointers;
      }
    };
  }

  const models = ['mx','my','mz'].map(makeMode);

  function showPlayback() {
    play.textContent = frame
      ? t('Ⅱ 一時停止', 'Ⅱ Pause')
      : angle > 0 && angle < 360 ? t('▶ 続きから再生', '▶ Resume') : t('▶ 1 周期を再生', '▶ Play one cycle');
    play.setAttribute('aria-pressed', String(Boolean(frame)));
  }

  function setPhase(value) {
    angle = Math.max(0, Math.min(360, value));
    const shownAngle = Math.round(angle);
    phaseInput.value = String(shownAngle);
    for (const button of phaseButtons) {
      button.setAttribute('aria-pressed', String(shownAngle % 360 === Number(button.dataset.at)));
    }
    by('phaseOut').textContent = shownAngle + '°';
    const cosPhase = Math.cos(angle * Math.PI / 180);
    for (const model of models) model.setPhase(cosPhase);
  }

  function stop() {
    if (frame) browser.cancelAnimationFrame(frame);
    frame = 0;
    showPlayback();
  }

  function animate(time) {
    setPhase(360 * (time - startTime) / cycleDuration);
    if (angle >= 360) stop();
    else frame = browser.requestAnimationFrame(animate);
  }

  function seek(value) {
    stop();
    setPhase(value);
    showPlayback();
  }

  switchGroup.addEventListener('click', event => {
    const button = event.target.closest('button[data-def]');
    if (!button) return;
    defect = button.dataset.def === '1';
    showBalance();
  });
  play.addEventListener('click', () => {
    if (frame) {
      stop();
      return;
    }
    if (angle >= 360) setPhase(0);
    startTime = browser.performance.now() - angle * cycleDuration / 360;
    frame = browser.requestAnimationFrame(animate);
    showPlayback();
  });
  phaseInput.addEventListener('input', () => seek(Number(phaseInput.value)));
  for (const button of phaseButtons) button.addEventListener('click', () => seek(Number(button.dataset.at)));
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden && frame) stop();
  });

  setPhase(0);
  showPlayback();
  return () => {
    showBalance();
    showPlayback();
    for (const model of models) model.updateLocale();
  };
}
