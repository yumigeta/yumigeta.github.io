import {modelSpectrum, peakCenter, spectrumRange, zoomRange} from './g06-raman-model.mjs';

const names = {D:'D', G:'G', P:'D′', T:'2D'};
const ranges = {D:[1310,1390], G:[1565,1605], P:[1616,1642], T:[2640,2730]};
const fullTicks = [1200,1600,2000,2400,2800];

function peak(spectrum, band) {
  const shift = peakCenter(names[band]);
  return [shift, spectrum.at(shift)];
}

export function mountSpectra(root, h) {
  const {by, data, t, f, ink, gray, grid, axis, slate, blue, red, teal, mauve, white,
    txt, line, rect, dot, pathD, path, arr, render, clip, map, wbox, point, vector, representation} = h;
  const colors = {D:red, G:blue, P:mauve, T:teal};
  const mix = (base, percent) => 'color-mix(in srgb, '+base+' '+percent+'%, '+white+')';
  const zoomFill = 'var(--g06-zoom)';
  const halo = 'style="paint-order:stroke fill;stroke:'+white+';stroke-width:3.4px"';
  const shiftLabel = () => t('ラマンシフト (cm⁻¹)', 'Raman shift (cm⁻¹)');
  const intensityLabel = () => t('相対強度', 'Relative intensity');
  const spectra = {few: modelSpectrum(false), introduced: modelSpectrum(true)};
  let selected = 'T';

  function trace(points, X, Y, lo, hi, color, width, opacity) {
    const start = points.findIndex(point => point[0] >= lo);
    const end = points.findIndex(point => point[0] > hi);
    const series = points.slice(Math.max(0,start-1), end < 0 ? points.length : end+1)
      .map(([x,y]) => [X(x),Y(y)]);
    const curve = pathD(series);
    const ground = f(Y(0));
    const fill = opacity ? path(curve + 'L' + f(series.at(-1)[0]) + ',' + ground +
      'L' + f(series[0][0]) + ',' + ground + 'Z','none',0,color,'opacity="'+opacity+'"') : '';
    return fill + path(curve,color,width);
  }

  function axes({X,Y,L,R,T,B,yt,xt,size,xLabel='',yLabel='',height,pointLabels=[]}) {
    let drawing = '';
    for (const tick of yt) {
      const y = Y(tick);
      if (tick !== 0) drawing += line(L,y,R,y,grid);
      drawing += line(L-4,y,L,y,axis,1.2) + txt(L-7,y+size*.31,tick,size,gray,400,'end');
    }
    for (const [index,tick] of xt.entries()) {
      const x = X(tick);
      if (pointLabels.length && index > 0 && index < xt.length - 1) drawing += line(x,T,x,B,grid,1.1);
      const text = pointLabels.length ? point(pointLabels[index]) : tick;
      drawing += line(x,B,x,B+4,axis,1.1) + txt(x,B+size+7,text,pointLabels.length ? size+3 : size,gray);
    }
    drawing += line(L,T,L,B,axis,1.05) + line(L,B,R,B,axis,1.1);
    if (xLabel) drawing += txt((L+R)/2,height-4,xLabel,size+1,gray);
    if (yLabel) drawing += txt(0,0,yLabel,size,gray,400,'middle','transform="translate('+(size+1)+','+((T+B)/2)+') rotate(-90)"');
    return drawing;
  }

  function combinationLabel(spectrum, X, Y, size) {
    const center = peakCenter('D+D″');
    const x = X(center), y = Y(spectrum.at(center));
    const label = t('D＋D″（G*）', 'D+D″ (G*)');
    return '<g class="g06-combination-label" tabindex="0" role="img" aria-label="' + label + '">' +
      '<title>' + label + '</title>' +
      rect(x - 14, y - 12, 28, 24, 'transparent') +
      txt(x, y - 16, label, size, gray, 600, 'middle', halo + ' class="g06-combination-tooltip"') + '</g>';
  }

  function firstChart(id, spectrum, isZoom, introduced) {
    const panelStyle = getComputedStyle(by('p1'));
    const compact = by('p1').clientWidth - parseFloat(panelStyle.paddingLeft) - parseFloat(panelStyle.paddingRight) <= 480;
    const width = Math.max(wbox(id), isZoom ? 137 : 265);
    const size = compact || width < 300 ? 12 : 14;
    const height = compact ? (isZoom ? 151 : 193) : (width < 290 ? 169 : 192);
    const [lo,hi] = isZoom ? zoomRange : spectrumRange;
    const L = isZoom ? 25 : size*2.7, R = width-13, T = 12, B = height-(compact ? 43 : 24);
    const X = x => map(x,lo,hi,L,R);
    const Y = y => map(y,0,isZoom ? 1.2 : 3,B,T);
    const color = introduced ? red : blue;
    const ticks = isZoom ? [1560,1600,1640] : fullTicks;
    let drawing = isZoom
      ? rect(L,T,R-L,B-T,zoomFill)
      : rect(X(zoomRange[0]),T,X(zoomRange[1])-X(zoomRange[0]),B-T,zoomFill,0,'stroke="'+mix(h.amber,66)+'" stroke-width="1" stroke-dasharray="4 3"');
    drawing += axes({X,Y,L,R,T,B,size,height,xt:ticks,yt:isZoom ? [0,.5,1] : [0,1,2,3],
      xLabel:compact ? shiftLabel() : '',yLabel:isZoom ? '' : intensityLabel()});
    drawing += clip(id,L,T,R,B+1,trace(spectrum.samples,X,Y,lo,hi,color,isZoom ? 2.15 : 1.85,isZoom ? .09 : .075));
    const condition = introduced ? t('欠陥を導入した例', 'Defects introduced') : t('欠陥の少ない例', 'Few defects');
    if (!isZoom) {
      const x = X(width < 380 ? 2020 : 2100);
      drawing += txt(x,T+21,condition,size+1.5,color,700,'middle',halo);
      drawing += combinationLabel(spectrum,X,Y,size);
    }
    const bands = isZoom ? (introduced ? ['G','P'] : ['G']) : ['D','G','T'];
    for (const band of bands) {
      const [shift,intensity] = peak(spectrum,band);
      const x = X(shift), y = Y(intensity);
      let dx = 0, dy = -10;
      if (isZoom && band === 'G') { dx = -21; dy = 4; }
      if (dx) drawing += line(x+dx+10,y-1,x-3,y-1,color,1.1);
      drawing += txt(x+dx,y+dy,names[band],size+2.5,color,700,'middle',halo);
    }
    const dRatio = spectrum.at(peakCenter('D')).toFixed(2);
    const twoDRatio = spectrum.at(peakCenter('2D')).toFixed(1);
    const details = isZoom
      ? (introduced ? t('Gの右にD′が見える。','D′ is visible to the right of G.') : t('G付近の拡大。D′は明瞭ではない。','Close-up of G. D′ is indistinct.'))
      : t('Dと2Dの強度はGの位置での強度の約'+dRatio+'倍と'+twoDRatio+'倍。',
        'D and 2D are about '+dRatio+' and '+twoDRatio+' times the intensity at G.');
    render(id,width,height,drawing,condition+t('。モデルスペクトル。','. Model spectrum. ')+details,!isZoom);
  }

  function drawSpectrum() {
    const id = 'oneSpec';
    const width = Math.max(wbox(id),270), small = width < 460;
    const height = small ? 190 : 205, size = small ? 12 : 14;
    const L = small ? 38 : 48, R = width-14, T = 21, B = height-47;
    const X = x => map(x,...spectrumRange,L,R), Y = y => map(y,0,2,B,T);
    const spectrum = spectra.introduced, color = colors[selected];
    const [lo,hi] = ranges[selected];
    const position = X(peakCenter(names[selected]));
    const half = Math.max((X(hi)-X(lo))*.55,7);
    let drawing = axes({X,Y,L,R,T,B,size,height,xLabel:shiftLabel(),yLabel:intensityLabel(),
      xt:small ? fullTicks : [1200,1400,1600,1800,2000,2200,2400,2600,2800], yt:[0,.5,1,1.5,2]});
    drawing += rect(position-half,T,2*half,B-T,color,4,'opacity=".055"');
    drawing += clip(id,L,T,R,B+1,trace(spectrum.samples,X,Y,...spectrumRange,slate,1.7,.035) +
      trace(spectrum.samples,X,Y,lo,hi,color,2.55,.16));
    drawing += combinationLabel(spectrum,X,Y,size);
    const offsets = {D:[0,-12], G:[small ? -8 : -13,-21], P:[small ? 31 : 42,-11], T:[0,-13]};
    for (const band of ['D','G','P','T']) {
      const [shift,intensity] = peak(spectrum,band);
      const x = X(shift), y = Y(intensity);
      const [dx,dy] = offsets[band], labelX = x+dx, labelY = y+dy;
      const active = band === selected, accent = active ? color : gray;
      if (dx) drawing += line(x,y-4,labelX-(dx>0 ? 12 : -3),labelY+(dx>0 ? -4 : 3),accent,1.2);
      if (active) drawing += dot(x,y,4.8,color,white,1.5);
      drawing += '<g data-pick="'+band+'" role="button" tabindex="0" aria-pressed="'+active+'" aria-label="'+
        t(names[band]+'を選択','Select '+names[band])+'" style="cursor:pointer">';
      drawing += rect(labelX-16,labelY-20,32,28,'transparent') + rect(x-4,y-5,8,B-y+5,'transparent');
      drawing += txt(labelX,labelY,names[band],active ? size+6 : size+3,accent,700,'middle',halo) + '</g>';
    }
    render(id,width,height,drawing,t('欠陥を導入した例のモデルスペクトル。'+names[selected]+'を強調。','Model spectrum with introduced defects, highlighting '+names[selected]+'.'),true);
  }

  function dispersion() {
    const id = 'disp', width = Math.max(wbox(id),250), small = width < 400;
    const height = small ? 225 : 270, size = small ? 12 : 14;
    const L = small ? 47 : 63, R = width-14, T = 14, B = height-30;
    const X = x => map(x,0,data.bands.at(-1)[0],L,R), Y = y => map(y,0,1710,B,T);
    const ticks = [0,100,200,300].map(index => data.bands[index][0]);
    const color = colors[selected];
    const branch = (index,start=0,end=300) => pathD(data.bands.slice(start,end+1)
      .map(row => [X(row[0]),Y(row[index+1])]));
    let drawing = axes({X,Y,L,R,T,B,size,height,xt:ticks,pointLabels:['Γ','K','M','Γ'],
      yt:[0,400,800,1200,1600],yLabel:t('分光波数 (cm⁻¹)','Wavenumber (cm⁻¹)')});
    for (const index of [0,3,1,2,4,5]) {
      const outOfPlane = index === 0 || index === 3;
      drawing += path(branch(index),slate,outOfPlane ? 1.35 : 1.65,'none',outOfPlane ? 'stroke-dasharray="4.5 3.5"' : '');
    }
    if (selected === 'D' || selected === 'T') {
      const atK = data.bands[100], x = X(atK[0]), y = Y(atK[5]);
      drawing += path(branch(4,85,127),color,5.8) +
        line(x+6,y-5,x+22,y-24,color,1.4) + txt(x+25,y-24,'TO',size+2,color,700,'start',halo);
    } else if (selected === 'G') {
      const y = Y(data.bands[0][5]);
      for (const x of [L,R]) drawing += dot(x,y,6.1,color,white,1.7);
      drawing += line(L+4,y-4,L+22,y-13,color,1.4) + txt(L+26,y-8,representation(),size+4,color,400,'start',halo);
    } else {
      drawing += path(branch(5,10,30),color,5.2) + path(branch(5,265,288),color,5.2);
      const x = X(data.bands[21][0]), y = Y(data.bands[21][6]);
      drawing += line(x+2,y-4,x+17,y-17,color,1.4) + txt(x+20,y-13,'LO',size+2,color,700,'start',halo);
    }
    const described = {
      G:t('Γ点の縮退した面内光学モード。','Degenerate in-plane optical modes at Γ.'),
      P:t('Γ点近くのLO分枝。','The LO branch near Γ.'),
      D:t('K点近くのTO分枝。','The TO branch near K.'),
      T:t('K点近くのTO分枝。','The TO branch near K.'),
    };
    render(id,width,height,drawing,described[selected]);
    const inside = selected === 'G' ? t('Γ点の面内光学モード','In-plane optical modes at Γ') : t('関係する波数域','Representative wavevector region');
    by('dispkey').innerHTML = '<span class="key" style="color:var(--accent)"><span class="' +
      (selected === 'G' ? 'dots' : 'sampleline') + '"></span>' + inside +
      '</span><span class="key"><span class="sampleline dash" style="color:'+slate+'"></span>' +
      t('面外の分枝','Out-of-plane branches') + '</span>';
  }

  function zone(description) {
    const width = 268, height = 227, cx = 134, cy = 114, radius = 101;
    const color = colors[selected];
    const corners = Array.from({length:6},(_,i) => [cx + radius*Math.cos(i*Math.PI/3),cy - radius*Math.sin(i*Math.PI/3)]);
    const [K, neighbor] = corners, Kp = corners[3];
    const M = [(K[0]+neighbor[0])/2,(K[1]+neighbor[1])/2];
    let drawing = path(pathD(corners)+'Z',axis,1.6,mix(axis,4));
    for (const [x,y] of corners) drawing += line(cx,cy,x,y,grid,1.2,'5 4');
    drawing += path(pathD([[cx,cy],K,M,[cx,cy]]),mix(h.amber,74),1.6,mix(h.amber,12));
    for (const [x,y] of [K,Kp,M]) drawing += dot(x,y,3.3,ink);
    drawing += txt(K[0]+16,cy+7,point('K'),21) + txt(Kp[0]-17,cy+7,point('K′'),21) +
      txt(M[0]+13,M[1]-8,point('M'),21) + txt(cx,cy+26,point('Γ'),21);
    function arrow(sign, fraction, sub, fill = color) {
      const x = cx + sign*radius*fraction;
      return arr(cx,cy,x-sign*3,cy,fill,3.6,11.2) + dot(x,cy,4.7,fill,white,1.35) +
        txt((cx+x)/2,cy-12,vector(sub),22,fill,700,'middle',halo);
    }
    if (selected === 'T') drawing += arrow(-1,.865,'2') + arrow(1,.865,'1',red);
    if (selected === 'D' || selected === 'P') drawing += arrow(1,selected === 'D' ? .865 : .22,'');
    if (selected === 'G') {
      drawing += dot(cx,cy,13,mix(color,16)) + dot(cx,cy,6,color,white,1.8);
      drawing += txt(cx,cy-23,vector()+' <tspan class="g06-math">≈ 0</tspan>',21,color);
    } else drawing += dot(cx,cy,3.7,ink);
    render('bz',width,height,drawing,t('第一ブリルアンゾーン内の代表的な波数。','Representative wavevector in the first Brillouin zone. ') + description);
  }

  function updateSelection() {
    const val = peakCenter(names[selected]);
    const symbol = names[selected];
    const pointText = name => '<span class="g06-point">' + name + '</span>';
    const gamma = pointText('Γ'), K = pointText('K'), Kp = pointText('K′');
    const E = '<span class="g06-representation">E<sub>2g</sub></span>';
    const infos = {
      G: [t(gamma+'点',gamma+' point'), t(gamma+'点の面内光学フォノン（'+E+'）1個','One in-plane optical phonon ('+E+') at '+gamma),
        t('光が渡す波数が小さいため、フォノンの波数もほぼゼロになる。','The wavevector transferred by light is small, so the phonon wavevector is close to zero.')],
      D: [t(K+'点の近く','Near '+K),t(K+'点付近のTOフォノン1個','One TO phonon near '+K),
        t('欠陥や端での散乱が波数を補う。','Scattering at a defect or an edge supplies the remaining wavevector.')],
      P: [t(gamma+'点の近く','Near '+gamma),t(gamma+'点付近のLOフォノン1個','One LO phonon near '+gamma),
        t('光だけで渡せる波数を超えるため、欠陥や端での散乱を伴う。','The phonon wavevector exceeds the optical transfer, so scattering at a defect or an edge is involved.')],
      T: [t(K+'と'+Kp+'の近く','Near '+K+' and '+Kp),t('波数ベクトルが逆向きのTOフォノン2個','Two TO phonons with oppositely directed wavevectors'),
        t('ラマンシフト '+val+' cm⁻¹ は、フォノン1個あたり約 '+Math.round(val/2)+' cm⁻¹ に相当する。',
          'A Raman shift of '+val+' cm⁻¹ corresponds to about '+Math.round(val/2)+' cm⁻¹ per phonon.')],
    };
    by('p2').style.setProperty('--accent',colors[selected]);
    for (const button of by('peaks').querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.band === selected));
    by('readPeak').textContent = symbol + t('　約 ',' · about ') + val + ' cm⁻¹';
    by('letter').textContent = symbol;
    const [where,topic,summary] = infos[selected];
    by('where').innerHTML = where;
    const story = '<strong>'+topic+'</strong><p>'+summary+'</p>';
    if (by('bandStory').innerHTML !== story) by('bandStory').innerHTML = story;
    drawSpectrum();
    dispersion();
    zone(by('where').textContent);
  }

  function select(band, focus = false) {
    if (!(band in names)) return;
    selected = band;
    updateSelection();
    if (focus) by('oneSpec').querySelector('[data-pick="'+band+'"]').focus({preventScroll:true});
  }

  by('peaks').addEventListener('click', event => {
    const button = event.target.closest('[data-band]');
    if (button) select(button.dataset.band);
  });
  by('oneSpec').addEventListener('click', event => {
    const label = event.target.closest('[data-pick]');
    if (label) select(label.dataset.pick,true);
  });
  by('oneSpec').addEventListener('keydown', event => {
    const label = event.target.closest('[data-pick]');
    if (!label || !['Enter',' '].includes(event.key)) return;
    event.preventDefault();
    select(label.dataset.pick,true);
  });
  return () => {
    firstChart('spFew',spectra.few,false,false);
    firstChart('zFew',spectra.few,true,false);
    firstChart('spIntroduced',spectra.introduced,false,true);
    firstChart('zIntroduced',spectra.introduced,true,true);
    updateSelection();
  };
}