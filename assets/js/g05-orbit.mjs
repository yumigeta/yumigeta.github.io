const svgNS = 'http://www.w3.org/2000/svg';
const rotationByView = {
  top: {polar: .025, azimuth: -Math.PI / 2},
  side: {polar: Math.PI / 2, azimuth: 0},
  orbit: {polar: 55 * Math.PI / 180, azimuth: 25 * Math.PI / 180},
};

function svgNode(parent, tag, attributes = {}) {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  parent.append(node);
  return node;
}

function atomIndex(instance, {cell, s}) {
  return instance.atoms.findIndex(atom => atom.sublattice === s &&
    atom.cell[0] === cell[0] && atom.cell[1] === cell[1]);
}

function projectionOverlay(view, labels, highlights, translation, axes, showEquilibriumBond) {
  const underlay = showEquilibriumBond ? svgNode(view, 'svg', {class:'g05-orbit-overlay g05-orbit-underlay', 'aria-hidden':'true'}) : null;
  const equilibriumBond = underlay ? svgNode(underlay, 'line', {class:'g05-cell-equilibrium-bond'}) : null;
  const overlay = svgNode(view, 'svg', {class:'g05-orbit-overlay', 'aria-hidden':'true'});
  const rings = highlights.map(site => ({site, element:svgNode(overlay, 'circle', {
    class:'g05-orbit-ring g05-orbit-sublattice-' + (site.s ? 'b' : 'a'), fill:'none'
  })}));
  const guides = translation.length === 2 ? {
    line: svgNode(overlay, 'line', {class:'g05-orbit-translation'}),
    head: svgNode(overlay, 'path', {class:'g05-orbit-translation-head'}),
    text: svgNode(overlay, 'text', {class:'g05-orbit-translation-label rp-vector'}),
  } : null;
  if (guides) guides.text.textContent = 'a';
  const captions = labels.map(site => {
    const element = svgNode(overlay, 'text', {class:'g05-orbit-atom-label rp-atom g05-orbit-sublattice-' + (site.s ? 'b' : 'a')});
    const indexed = /^([AB])([0-9])$/.exec(site.text.normalize('NFKC'));
    element.textContent = indexed ? indexed[1] : site.text;
    if (indexed) svgNode(element, 'tspan', {'font-size':'0.75em', dy:'2.5'}).textContent = indexed[2];
    return {site, element};
  });
  const a0Caption = labels.findIndex(site=>site.text==='A₀');
  const a1Caption = labels.findIndex(site=>site.text==='A₁');
  const triad = axes ? [0, 1, 2].map(axis => {
    const line = svgNode(overlay, 'line', {class:'g05-orbit-axis'});
    const head = svgNode(overlay, 'path', {class:'g05-orbit-axis-head'});
    const text = svgNode(overlay, 'text', {class:'g05-orbit-axis-label rp-variable'});
    text.textContent = 'xyz'[axis];
    return {line, head, text};
  }) : [];
  let previous = null;
  let targetIndices;
  function indexList(instance) {
    if (previous !== instance) {
      targetIndices = {
        rings:rings.map(({site})=>atomIndex(instance,site)),
        captions:captions.map(({site})=>atomIndex(instance,site)),
        guide:translation.map(site=>atomIndex(instance,site)),
      };
      previous = instance;
    }
    return targetIndices;
  }
  const setPoint = (element, start, end) => {
    element.setAttribute('x1', start[0]); element.setAttribute('y1', start[1]);
    element.setAttribute('x2', end[0]); element.setAttribute('y2', end[1]);
  };
  const placeText = (element,x,y) => {
    element.setAttribute('x',x); element.setAttribute('y',y);
  };
  const setTip = (element, end, ux, uy, length, halfWidth) => {
    const x=end[0]-ux*length, y=end[1]-uy*length;
    element.setAttribute('d','M'+end.join(' ')+' L'+(x-uy*halfWidth)+' '+(y+ux*halfWidth)+
      ' L'+(x+uy*halfWidth)+' '+(y-ux*halfWidth)+' Z');
  };

  return (project, instance, width, height) => {
    overlay.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    const indices = indexList(instance);
    const { THREE, camera, atomRadius } = instance;
    const horizontal = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    if (equilibriumBond) {
      underlay.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      const center = new THREE.Vector3(...instance.centroid);
      const [a, b] = instance.atoms.map(atom => project(new THREE.Vector3(...atom.rest).sub(center)));
      setPoint(equilibriumBond, a, b);
    }
    rings.forEach(({element},i)=>{
      const mesh = instance.atomMeshes[indices.rings[i]];
      if (!mesh) { element.setAttribute('visibility','hidden'); return; }
      const [x,y] = project(mesh.position);
      const edge = project(mesh.position.clone().addScaledVector(horizontal, atomRadius));
      element.setAttribute('cx', x);
      element.setAttribute('cy', y);
      element.setAttribute('r', Math.hypot(edge[0]-x, edge[1]-y)+1.4);
    });
    const captionPoints = indices.captions.map(i=>instance.atomMeshes[i] && project(instance.atomMeshes[i].position));
    const a0Left = !captionPoints[a1Caption] || !captionPoints[a0Caption] ||
      captionPoints[a0Caption][0] <= captionPoints[a1Caption][0];
    captions.forEach(({site,element},i)=>{
      const point=captionPoints[i];
      if (!point) { element.setAttribute('visibility','hidden'); return; }
      const [x,y] = point;
      const dx = i === a0Caption ? (a0Left?-8:8) : i === a1Caption ? (a0Left?8:-8) : 8;
      element.setAttribute('text-anchor', dx < 0 ? 'end' : 'start');
      placeText(element,x+dx,y+(site.s?-8:14));
    });
    if (guides) {
      const points = indices.guide.map(i => instance.atoms[i] &&
        project(new THREE.Vector3(...instance.atoms[i].rest).sub(new THREE.Vector3(...instance.centroid))));
      const length = points.every(Boolean) ? Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]) : 0;
      for (const element of Object.values(guides)) element.setAttribute('visibility',length>18?'visible':'hidden');
      if (length > 18) {
        const dx=(points[1][0]-points[0][0])/length, dy=(points[1][1]-points[0][1])/length;
        const start=[points[0][0]+dx*9,points[0][1]+dy*9], end=[points[1][0]-dx*9,points[1][1]-dy*9];
        setPoint(guides.line,start,end);
        setTip(guides.head,end,dx,dy,Math.min(6,(length-18)*.35),Math.min(2.9,(length-18)*.18));
        placeText(guides.text,(start[0]+end[0])/2+6,(start[1]+end[1])/2-4);
      }
    }
    const compact=width<110, scale=compact?8.5:16;
    overlay.classList.toggle('g05-orbit-overlay-small',compact);
    const origin = compact?[13,height-13]:[scale+5,height-scale-7];
    const inverse = camera.quaternion.clone().invert();
    triad.forEach(({line,head,text}, axis)=>{
      const direction = new THREE.Vector3().setComponent(axis,1).applyQuaternion(inverse);
      const dx = direction.x, dy = -direction.y, projected = Math.hypot(dx,dy);
      const length=scale*projected;
      for (const element of [line,head,text]) element.setAttribute('visibility',length>=4.5?'visible':'hidden');
      if (length<4.5) return;
      const tip = [origin[0]+dx*scale,origin[1]+dy*scale];
      const ux=dx/projected, uy=dy/projected;
      const nose = Math.min(compact?3.2:4.3,length*.38);
      setPoint(line,origin,[tip[0]-ux*nose*.75,tip[1]-uy*nose*.75]);
      setTip(head,tip,ux,uy,nose,nose*.47);
      const padding=compact?4:5;
      placeText(text,tip[0]+ux*padding-2,tip[1]+uy*padding+3);
    });
  };
}

function updateCanvasLabel(canvas) {
  const ja = document.documentElement.dataset.lang === 'ja' || document.documentElement.lang === 'ja';
  canvas.setAttribute('aria-label', ja?'原子の3Dモデル':'3D atomic model');
  canvas.setAttribute('aria-description', ja
    ? 'ドラッグまたは矢印キーで視点を変更。Homeキーで元の視点に戻る。'
    : 'Drag or use the arrow keys to rotate. Press Home to reset the view.');
}

export function mountOrbit(host, model, options = {}) {
  if (!host || !window.GraphenePhonon3D || !window.THREE) return null;
  const { compact = false, view = 'orbit', labels = [], highlights = labels, translation = [],
    axes = !compact, atoms, arrowAtoms, unitCellOutline = false } = options;
  const rotation = options.rotation ?? rotationByView[view];
  const diagram = document.createElement('div');
  diagram.className = 'g05-3d-view g05-orbit-view' + (compact ? ' g05-orbit-compact' : '');
  const canvas = document.createElement('canvas');
  canvas.className = 'g05-orbit-canvas';
  canvas.setAttribute('role','img');
  const caption = host.getAttribute('aria-labelledby');
  if (caption) canvas.setAttribute('aria-labelledby',caption);
  updateCanvasLabel(canvas);
  diagram.append(canvas);
  host.append(diagram);
  host.classList.add('g05-orbit-host');
  const fallback = Array.from(host.children).find(element => element.localName === 'svg');
  let instance;
  try {
    const projection = projectionOverlay(diagram,labels,highlights,translation,axes,unitCellOutline && view === 'side');
    instance = new window.GraphenePhonon3D(canvas,model,{
      interactive:true, compact, view, rotation, atoms, arrowAtoms,
      showUnitCells:unitCellOutline,
      zoom:options.zoom ?? (compact?1.45:1.08), arrowLift:options.arrowLift ?? .16, onProjection:projection,
      balancedArrowHeads:true,
      palette:()=>{
        const palette=window.GrapheneRamanViews.palette(), colors=palette.colors.slice();
        const style = getComputedStyle(host);
        colors[2]=style.getPropertyValue('--g05-b').trim() || colors[2];
        const cellEdge = unitCellOutline ? style.getPropertyValue('--color-terracotta').trim() : '';
        return {...palette,colors,cellEdge};
      },
    });
  } catch (error) {
    diagram.remove();
    host.classList.remove('g05-orbit-host');
    if (fallback) fallback.removeAttribute('hidden');
    console.warn('The 3D phonon model is unavailable.',error);
    return null;
  }

  function show(available) {
    diagram.hidden=!available;
    if (fallback) fallback.toggleAttribute('hidden',available);
    host.dataset.orbitAvailable=String(available);
  }
  show(true);
  canvas.addEventListener('webglcontextlost',()=>show(false));
  canvas.addEventListener('webglcontextrestored',()=>{ show(true); instance.render(); });
  const locale = new MutationObserver(()=>updateCanvasLabel(canvas));
  locale.observe(document.documentElement,{attributes:true,attributeFilter:['data-lang','lang']});
  return {
    instance,
    get available(){return !instance.contextLost && !instance.disposed;},
    set(mode,phase) {
      if (instance.mode!==mode) {
        instance.phase=phase;
        instance.setMode(mode);
      } else if (instance.contextLost) {
        instance.phase=phase;
      } else if (instance.phase!==phase) {
        instance.render(phase);
      }
    },
    setView(view, {rotation=rotationByView[view]}={}) {
      instance.view=view;
      instance.homeRotation=rotation;
      const top=view==='top';
      instance.camera.up.set(0,top?1:0,top?0:1);
      instance.setRotation(rotation);
    },
    dispose() {
      locale.disconnect();
      instance.dispose();
      diagram.remove();
      if (fallback) fallback.removeAttribute('hidden');
      delete host.dataset.orbitAvailable;
    },
  };
}
