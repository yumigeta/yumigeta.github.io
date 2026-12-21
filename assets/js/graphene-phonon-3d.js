/* Calculated-mode adapter for the completed graphene Raman 3D renderer.
 * Meshes, materials, lighting, arrows and camera fitting are shared directly.
 * This file supplies saved complex displacements and fixed camera projections. */
(function(root,factory){
  const GraphenePhonon3D=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=GraphenePhonon3D;
  else root.GraphenePhonon3D=GraphenePhonon3D;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const TAU=2*Math.PI,RAW_SCALE_NM=.028;
  const initialRotation={polar:55*Math.PI/180,azimuth:25*Math.PI/180};

  class GraphenePhonon3D{
    constructor(canvas,model,options={}){
      const THREE=root.THREE,views=root.GrapheneRamanViews;
      if(!THREE||!views?.lattice3DRenderer)throw new Error('The shared graphene Raman WebGL renderer is required');
      if(!canvas||canvas.tagName!=='CANVAS'||!model?.displacement)throw new TypeError('A canvas and calculated graphene model are required');
      this.THREE=THREE;this.canvas=canvas;this.model=model;this.backend=views.lattice3DRenderer;
      this.compact=Boolean(options.compact||options.coordinates);this.coordinates=Boolean(options.coordinates);
      this.mode=null;this.phase=0;this.disposed=false;this.contextLost=false;this.renderCount=0;
      this.view=options.view||'orbit';this.interactive=options.interactive!==false;this.zoom=options.zoom??1.15;
      this.polar=this.view==='top'?0:this.view==='side'?Math.PI/2:initialRotation.polar;
      this.azimuth=this.view==='top'||this.view==='side'?-Math.PI/2:initialRotation.azimuth;
      if(options.rotation){this.polar=options.rotation.polar;this.azimuth=options.rotation.azimuth;}
      this.homeRotation=options.rotation||initialRotation;
      this.projectionCallback=options.onProjection;
      this.palette=options.palette||views.palette;
      this.arrowLift=options.arrowLift??0;
      this.balancedArrowHeads=Boolean(options.balancedArrowHeads);
      this.bondLength=Math.hypot(...model.tau[1].map((x,d)=>x-model.tau[0][d]));
      this.atomRadius=.30*this.bondLength;
      const determinant=model.lattice[0][0]*model.lattice[1][1]-model.lattice[0][1]*model.lattice[1][0];
      const cellFromR=R=>[
        Math.round((R[0]*model.lattice[1][1]-R[1]*model.lattice[1][0])/determinant),
        Math.round((model.lattice[0][0]*R[1]-model.lattice[0][1]*R[0])/determinant)
      ];
      const sourceAtoms=options.atoms?options.atoms.map(({cell,s,context})=>{
        const R=model.lattice[0].map((x,d)=>cell[0]*x+cell[1]*model.lattice[1][d]);
        return {R,s,context,eq:R.map((x,d)=>x+model.tau[s][d])};
      }):this.compact?[0,1].map(s=>({R:[0,0],s,eq:model.tau[s].slice()})):this.backend.makeFlake(this.bondLength);
      this.atoms=sourceAtoms.map(atom=>({cell:cellFromR(atom.R),sublattice:atom.s,rest:[...atom.eq,0],R:atom.R.slice(),context:atom.context,displacement:[0,0,0]}));
      this.arrowAtoms=options.arrowAtoms?new Set(this.atoms.flatMap((atom,index)=>
        options.arrowAtoms.some(({cell,s})=>atom.sublattice===s&&atom.cell[0]===cell[0]&&atom.cell[1]===cell[1])?[index]:[])):null;
      this.cells=Array.from(new Map(this.atoms.map(atom=>[atom.cell.join(','),atom.cell])).values());
      this.centroid=[0,1,2].map(d=>this.atoms.reduce((sum,atom)=>sum+atom.rest[d],0)/this.atoms.length);
      this.bondPairs=[];
      this.atoms.forEach((a,i)=>this.atoms.slice(i+1).forEach((b,k)=>{
        if(Math.abs(Math.hypot(...a.rest.map((x,d)=>x-b.rest[d]))-this.bondLength)<this.bondLength*.2)this.bondPairs.push([i,i+k+1]);
      }));
      // The primitive parallelogram is translated by -tau_B, placing the
      // basis sites at its 1/3 and 2/3 positions without changing Bloch R.
      this.unitCells=options.showUnitCells===false?[]:this.cells.filter(cell=>[0,1].every(s=>this.atoms.some(atom=>atom.sublattice===s&&atom.cell[0]===cell[0]&&atom.cell[1]===cell[1]))).map(cell=>{
        const origin=[cell[0]*model.lattice[0][0]+cell[1]*model.lattice[1][0]-model.tau[1][0],
          cell[0]*model.lattice[0][1]+cell[1]*model.lattice[1][1]-model.tau[1][1],0];
        const a1=[...model.lattice[0],0],a2=[...model.lattice[1],0];
        return {cell:cell.slice(),origin,points:[origin.slice(),origin.map((x,d)=>x+a1[d]),origin.map((x,d)=>x+a1[d]+a2[d]),origin.map((x,d)=>x+a2[d])]};
      });
      this.coordinateDirections=this.coordinates?this.atoms.flatMap((atom,index)=>['x','y','z'].map((axis,d)=>{
        const direction=[0,0,0];direction[d]=1;
        // A's +y axis is collinear with the A–B bond. A surface tripod on
        // the initial camera-facing octant keeps its real shaft outside
        // that thicker bond; all three positive directions stay orthogonal.
        const face=[Math.sin(initialRotation.polar)*Math.cos(initialRotation.azimuth),
          Math.sin(initialRotation.polar)*Math.sin(initialRotation.azimuth),Math.cos(initialRotation.polar)];
        const origin=atom.rest.map((x,k)=>x+face[k]*(this.atomRadius+.005));
        const length=.50*this.bondLength;
        return {index,axis,direction,length,origin,endpoint:origin.map((x,k)=>x+direction[k]*length)};
      })):[];
      this.fitPoints=this.unitCells.flatMap(cell=>cell.points).concat(this.coordinateDirections.map(entry=>entry.endpoint));
      this.state=this.backend.getScene(canvas,THREE);
      this.renderer=this.state.renderer;this.scene=this.state.scene;this.camera=this.state.camera;
      // Fixed projections change the camera only: both scenes retain the
      // same saved three-dimensional displacement and display amplitude.
      if(this.view==='top')this.camera.up.set(0,1,0);
      this.atomMeshes=this.state.atomPool;this.bondMeshes=this.state.bondPool;
      this.boundaryMeshes=this.state.boundaryPool||(this.state.boundaryPool=[]);
      this.width=0;this.height=0;this.events=[];
      this.wrapper=canvas.parentElement?.classList.contains('g05-3d-view')?canvas.parentElement:canvas.ownerDocument.createElement('div');
      if(canvas.parentElement!==this.wrapper){this.wrapper.className='g05-3d-view';canvas.parentNode.insertBefore(this.wrapper,canvas);this.wrapper.appendChild(canvas);}
      this.wrapper.style.position='relative';
      this.labelLayer=canvas.ownerDocument.createElement('div');this.labelLayer.className='g05-3d-labels';this.labelLayer.setAttribute('aria-hidden','true');
      this.labelLayer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';this.wrapper.appendChild(this.labelLayer);
      this.labels=[];
      if(this.coordinates){
        this.atoms.forEach((atom,index)=>this.addLabel(atom.sublattice?'B':'A',{atomIndex:index}));
        this.coordinateDirections.forEach(entry=>this.addLabel(entry.axis,{coordinate:entry,quantity:true}));
      }
      canvas._graphenePhonon3D=this;canvas.dataset.renderer='three-webgl';canvas.dataset.backend='graphene-raman-shared';
      canvas.dataset.atomCount=String(this.atoms.length);canvas.dataset.cellCount=String(this.cells.length);
      canvas.dataset.atomGeometry='SphereGeometry';canvas.dataset.bondGeometry='CylinderGeometry';
      if(this.interactive){if(!canvas.hasAttribute('tabindex'))canvas.tabIndex=0;}
      else canvas.removeAttribute('tabindex');
      this.bindEvents();
      if(typeof root.ResizeObserver==='function'){this.resizeObserver=new root.ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);}
      if(typeof root.MutationObserver==='function'){
        this.paletteObserver=new root.MutationObserver(()=>this.render(this.phase));
        this.paletteObserver.observe(canvas.ownerDocument.documentElement,{attributes:true,attributeFilter:['class','style','data-theme']});
      }
      if(canvas.ownerDocument.fonts){canvas.ownerDocument.fonts.ready.then(()=>this.render(this.phase));this.listen(canvas.ownerDocument.fonts,'loadingdone',()=>this.render(this.phase));}
      if(this.coordinates)this.render(0);
    }
    addLabel(text,options){
      const node=this.canvas.ownerDocument.createElement('span');
      node.className='g05-3d-label'+(options.quantity?' rp-notation rp-variable':'');
      node.dataset.typographyRole=options.quantity?'quantity':'identifier';node.textContent=text;
      if(options.coordinate){node.dataset.atom=this.atoms[options.coordinate.index].sublattice?'B':'A';node.dataset.axis=options.coordinate.axis;}
      else if(options.atomIndex!==undefined)node.dataset.atom=this.atoms[options.atomIndex].sublattice?'B':'A';
      node.style.cssText='position:absolute;transform:translate(-50%,-50%)';this.labelLayer.appendChild(node);this.labels.push({node,...options});
    }
    listen(target,name,handler,options){target.addEventListener(name,handler,options);this.events.push([target,name,handler,options]);}
    bindEvents(){
      if(this.interactive)this.bindInteraction();
      this.listen(this.canvas,'webglcontextlost',event=>{event.preventDefault();this.contextLost=true;this.canvas.dataset.webglStatus='context-lost';});
      this.listen(this.canvas,'webglcontextrestored',()=>{this.contextLost=false;this.render(this.phase);});
    }
    bindInteraction(){
      let dragging=null;
      this.listen(this.canvas,'pointerdown',event=>{if(event.button!==0)return;dragging={id:event.pointerId,x:event.clientX,y:event.clientY};this.canvas.setPointerCapture(event.pointerId);});
      this.listen(this.canvas,'pointermove',event=>{
        if(!dragging||dragging.id!==event.pointerId)return;
        // Move the orbiting camera opposite the drag so the foreground
        // geometry follows the pointer in both screen directions.
        this.setRotation({polar:this.polar-(event.clientY-dragging.y)*.010,azimuth:this.azimuth-(event.clientX-dragging.x)*.010},false);
        dragging.x=event.clientX;dragging.y=event.clientY;
      });
      const endDrag=event=>{if(dragging?.id===event.pointerId){dragging=null;if(this.canvas.hasPointerCapture(event.pointerId))this.canvas.releasePointerCapture(event.pointerId);}};
      this.listen(this.canvas,'pointerup',endDrag);this.listen(this.canvas,'pointercancel',endDrag);
      this.listen(this.canvas,'keydown',event=>{
        if(event.key==='Home'){event.preventDefault();this.setRotation(this.homeRotation,false);return;}
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
        event.preventDefault();const next=this.getRotation();
        if(event.key==='ArrowLeft')next.azimuth-=.15;if(event.key==='ArrowRight')next.azimuth+=.15;
        if(event.key==='ArrowUp')next.polar+=.12;if(event.key==='ArrowDown')next.polar-=.12;
        this.setRotation(next,false);
      });
    }
    getRotation(){return {polar:this.polar,azimuth:this.azimuth};}
    setRotation(rotation,silent=true){
      if(!Number.isFinite(rotation?.polar)||!Number.isFinite(rotation?.azimuth))throw new TypeError('Finite orbit angles are required');
      this.polar=Math.max(.025,Math.min(Math.PI-.025,rotation.polar));this.azimuth=rotation.azimuth;this.render(this.phase);
      if(!silent&&this.rotationCallback)this.rotationCallback(this.getRotation());
    }
    setRotationCallback(callback){if(callback!==null&&typeof callback!=='function')throw new TypeError('A camera callback is required');this.rotationCallback=callback;}
    setMode(mode){
      if(this.coordinates)throw new TypeError('The coordinate picture is static');
      if(!mode||this.model.mode(mode.qIndex,mode.branchId)!==mode)throw new TypeError('Select a saved calculated phonon mode');
      this.mode=mode;this.canvas.dataset.selectionId=`q${mode.qIndex}:b${mode.branchId}`;this.render(this.phase);
    }
    render(phase=this.phase){
      if(this.disposed||this.contextLost||(!this.coordinates&&!this.mode))return;
      if(!Number.isFinite(phase))throw new TypeError('A finite display phase is required');
      this.phase=this.coordinates||this.mode.isZero?0:((phase%TAU)+TAU)%TAU;
      const box=this.canvas.getBoundingClientRect();
      this.width=Math.max(1,Math.round(box.width||this.canvas.clientWidth||220));this.height=Math.max(1,Math.round(box.height||this.canvas.clientHeight||180));
      // Cancel only the model's common maximum-atom factor to preserve
      // exactly .028 times the original complex source eigenvector.
      this.displayAmplitude=this.coordinates?0:RAW_SCALE_NM/this.model.normalization(this.mode);
      const byCell=new Map();
      const disp=this.atoms.map(atom=>{
        let displacement=[0,0,0];
        if(!this.coordinates){const key=atom.cell.join(',');if(!byCell.has(key))byCell.set(key,this.model.displacement(this.mode,atom.cell,this.phase,this.displayAmplitude));displacement=byCell.get(key)[atom.sublattice];}
        atom.displacement=displacement.slice();return displacement;
      });
      const positions=this.atoms.map(atom=>({layer:0,s:atom.sublattice,R:atom.R,pos:atom.rest,context:atom.context}));
      this.backend.render(this.canvas,this.width,this.height,{positions,disp,bond:this.bondLength,
        rotX:this.polar*180/Math.PI,rotZ:this.azimuth*180/Math.PI,zoom:this.zoom,
        unitCells:this.unitCells,fitPoints:this.fitPoints,coordinateDirections:this.coordinateDirections,
        arrowAtoms:this.arrowAtoms,arrowLift:this.arrowLift,balancedArrowHeads:this.balancedArrowHeads},
        {palette:this.palette});
      this.atomGeometry=this.atomMeshes[0].geometry;this.bondGeometry=this.bondMeshes[0]?.geometry;
      this.centroid=this.state.centroid.slice();this.camera.updateMatrixWorld();this.renderCount++;
      this.canvas.dataset.webglStatus='ready';this.canvas.dataset.displayPhase=String(this.phase);this.canvas.dataset.cameraView=this.view;this.updateLabels();
    }
    updateLabels(){
      if(!this.labels.length&&!this.projectionCallback)return;
      const box=this.canvas.getBoundingClientRect(),width=box.width||this.width,height=box.height||this.height;
      const project=position=>{const p=position.clone().project(this.camera);return [(p.x+1)*width/2,(1-p.y)*height/2,p.z];};
      this.projectionCallback?.(project,this,width,height);
      // Each name has one permanent attachment. Project a short extension
      // of its own arrow, never a normalized screen direction: the latter
      // reverses abruptly when an arrow points toward the camera. Small
      // fixed text offsets also keep the A/B tripods distinct in that view.
      this.labels.forEach(label=>{
        const isAtom=label.atomIndex!==undefined;
        const atomIndex=isAtom?label.atomIndex:label.coordinate.index;
        const side=this.atoms[atomIndex].sublattice?1:-1;
        const position=isAtom?this.atomMeshes[atomIndex].position.clone():
          this.state.coordinatePool[this.coordinateDirections.indexOf(label.coordinate)].userData.endpoint.clone();
        const anchor=project(position);
        label.node.hidden=anchor[2]<-1||anchor[2]>1;if(label.node.hidden)return;
        if(!isAtom)position.addScaledVector(new this.THREE.Vector3(...label.coordinate.direction),.10*this.bondLength);
        const point=project(position);
        const offset=isAtom?[side*14,side*7]:[side*7,{x:7,y:-7,z:-10}[label.coordinate.axis]];
        label.node.style.left=(point[0]+offset[0])+'px';label.node.style.top=(point[1]+offset[1])+'px';
        label.node.dataset.anchorX=String(anchor[0]);label.node.dataset.anchorY=String(anchor[1]);
      });
    }
    resize(){this.render(this.phase);}
    getDebug(){
      const atom=this.atomMeshes[0],bond=this.bondMeshes[0];
      return {renderer:this.renderer instanceof this.THREE.WebGLRenderer?'WebGLRenderer':this.renderer.constructor.name,
        context:this.renderer.getContext().constructor.name,backend:'GrapheneRamanViews.lattice3DRenderer',backendShared:this.backend===root.GrapheneRamanViews.lattice3DRenderer,
        depthTest:this.atomMeshes.every(mesh=>mesh.material.depthTest)&&this.bondMeshes.every(mesh=>mesh.material.depthTest),
        atomCount:this.atoms.length,bondCount:this.bondPairs.length,cellCount:this.cells.length,
        atomGeometry:atom?.geometry.type,bondGeometry:bond?.geometry.type,
        displayAmplitude:this.displayAmplitude,amplitude:this.displayAmplitude,eigenvectorScale:RAW_SCALE_NM,
        geometry:{atomRadius:atom?.geometry.parameters.radius,atomWidthSegments:atom?.geometry.parameters.widthSegments,atomHeightSegments:atom?.geometry.parameters.heightSegments,bondRadius:bond?.geometry.parameters.radiusTop,bondRadialSegments:bond?.geometry.parameters.radialSegments},
        material:{color:atom?'#'+atom.material.color.getHexString():null,roughness:atom?.material.roughness,metalness:atom?.material.metalness},
        atoms:this.atoms.map((a,i)=>({sublattice:a.sublattice?'B':'A',cell:a.cell.slice(),rest:a.rest.slice(),position:this.atomMeshes[i].position.toArray().map((x,d)=>x+this.centroid[d]),displacement:a.displacement.slice(),geometry:this.atomMeshes[i].geometry.type})),
        bonds:this.bondPairs.map((pair,i)=>({atoms:pair.slice(),geometry:this.bondMeshes[i].geometry.type,length:this.bondMeshes[i].scale.y})),
        cellBoundaries:this.unitCells.map(cell=>({cell:cell.cell.slice(),origin:cell.origin.slice(),points:cell.points.map(p=>p.slice()),geometry:'CylinderGeometry'})),
        boundaryCount:this.boundaryMeshes.filter(mesh=>mesh.visible).length,
        arrows:this.state.arrowPool.filter(group=>group.visible).map(group=>({geometry:group.userData.shaft.geometry.type,capGeometry:group.userData.cone.geometry.type})),
        coordinateDirections:this.coordinateDirections.map((entry,i)=>{
          const group=this.state.coordinatePool[i],start=group.userData.start.clone().project(this.camera),end=group.userData.endpoint.clone().project(this.camera);
          return {sublattice:this.atoms[entry.index].sublattice?'B':'A',axis:entry.axis,origin:entry.origin.slice(),endpoint:entry.endpoint.slice(),length:entry.length,
            geometry:group.userData.shaft.geometry.type,capGeometry:group.userData.cone.geometry.type,visible:group.visible,
            projectedLength:Math.hypot((end.x-start.x)*this.width/2,(end.y-start.y)*this.height/2),
            shaftLength:group.userData.shaft.scale.y,headLength:group.userData.cone.geometry.parameters.height*group.userData.cone.scale.y};
        }),
        mode:this.mode?{qIndex:this.mode.qIndex,branchId:this.mode.branchId}:null,phase:this.phase,
        interactive:this.interactive,
        camera:{view:this.view,position:this.camera.position.toArray(),polar:this.polar,azimuth:this.azimuth,fov:this.camera.fov,up:this.camera.up.toArray()},
        renderCount:this.renderCount,contextLost:this.contextLost,disposed:this.disposed};
    }
    dispose(){
      if(this.disposed)return;this.disposed=true;this.resizeObserver?.disconnect();this.paletteObserver?.disconnect();
      this.events.forEach(([target,name,handler,options])=>target.removeEventListener(name,handler,options));this.backend.dispose(this.canvas);this.labelLayer.remove();
      if(this.canvas._graphenePhonon3D===this)delete this.canvas._graphenePhonon3D;this.canvas.dataset.webglStatus='disposed';
    }
  }
  return GraphenePhonon3D;
});
