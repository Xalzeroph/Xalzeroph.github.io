(() => {
  'use strict';
  const section=document.getElementById('spatial');if(!section)return;
  const live=window.XALZEROPH_LIVE,scene=live?.contributionScene,detail=document.getElementById('spatialDetail');
  const canvas=document.getElementById('spatialCanvas'),status=document.getElementById('spatialStatus'),
    select=document.getElementById('spatialDate'),slider=document.getElementById('spatialProgress'),
    play=document.getElementById('spatialPlay'),unavailable=document.getElementById('spatialUnavailable');
  const root=document.documentElement,zh=()=>root.dataset.lang==='zh',tr=(en,cn)=>zh()?cn:en;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  if(!scene||!gl){canvas.hidden=true;unavailable.hidden=false;section.querySelector('.spatial-controls').hidden=true;section.querySelector('.spatial-data').hidden=true;return;}
  const vertex='attribute vec3 p,n,c; uniform vec3 center; uniform vec2 orbit,scale; uniform float depth; varying vec3 color; void main(){vec3 v=p-center; float a=orbit.x,b=orbit.y; float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b); vec3 q=vec3(ca*v.x+sa*v.z,v.y,-sa*v.x+ca*v.z); vec3 t=vec3(q.x,cb*q.y-sb*q.z,sb*q.y+cb*q.z); gl_Position=vec4(t.x*scale.x,t.y*scale.y,-t.z/depth,1.0); float light=0.56+0.44*max(0.0,dot(normalize(n),normalize(vec3(-0.45,0.85,0.55)))); color=c*light;}';
  const fragment='precision mediump float; varying vec3 color; void main(){gl_FragColor=vec4(color,1.0);}';
  function compile(type,source){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));return shader;}
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  const at=['p','n','c'].map(name=>gl.getAttribLocation(program,name)),u=Object.fromEntries(['center','orbit','scale','depth'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const staticBuffer=gl.createBuffer(),dynamicBuffer=gl.createBuffer();
  const meshCache=new Map();
  function draw(buffer,data,usage){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);if(data)gl.bufferData(gl.ARRAY_BUFFER,(data instanceof Float32Array?data:new Float32Array(data)),usage);at.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12);});}
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const length=a=>Math.hypot(...a),unit=a=>mul(a,1/(length(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
  const emit=(out,p,n,c)=>out.push(...p,...n,...c);
  const quad=(out,a,b,c,d,n,col)=>{for(const p of [a,b,c,a,c,d])emit(out,p,n,col);};
  function box(out,cell,col,topOnly=false){const {x,z,h}=cell,a=x-.46,b=x+.46,c=z-.52,d=z+.52;
    quad(out,[a,h,c],[b,h,c],[b,h,d],[a,h,d],[0,1,0],col);
    if(topOnly)return;
    quad(out,[a,0,c],[a,h,c],[a,h,d],[a,0,d],[-1,0,0],col);
    quad(out,[b,0,d],[b,h,d],[b,h,c],[b,0,c],[1,0,0],col);
    quad(out,[b,0,c],[b,h,c],[a,h,c],[a,0,c],[0,0,-1],col);
    quad(out,[a,0,d],[a,h,d],[b,h,d],[b,0,d],[0,0,1],col);
  }
  const path=scene.worldPath.map(([x,z,h])=>[x,h,z]),dist=[0];for(let i=1;i<path.length;i++)dist.push(dist.at(-1)+length(sub(path[i],path[i-1])));
  const total=dist.at(-1)||1,unitLength=total/Math.max(1,scene.route.length)*.82;
  const cells=new Map(scene.cells.map(v=>[v.index,v])),active=[],sums=[0],datePhases=new Map();
  scene.route.forEach((r,i)=>{const cell=cells.get(r.index);if(cell){datePhases.set(cell.dt,scene.phases[i]);if(cell.count){active.push({cell,phase:scene.phases[i]});sums.push(sums.at(-1)+cell.count);}}});
  for(const cell of scene.cells){const opt=document.createElement('option');opt.value=cell.dt;opt.textContent=cell.dt+' · '+cell.count;select.append(opt);}
  const dateCells=new Map(scene.cells.map(v=>[v.dt,v])),worksByTitle=new Map((live.works?.items||[]).map(v=>[v.title,v])),edgesByTitle=new Map();
  for(const edge of live.projectGraph?.edges||[]){for(const [source,target] of [[edge.source,edge.target],[edge.target,edge.source]]){if(!edgesByTitle.has(source))edgesByTitle.set(source,[]);edgesByTitle.get(source).push({target,weight:edge.weight});}}
  const bounds=path.concat(scene.cells.map(v=>[v.x,v.h,v.z])),low=[0,1,2].map(i=>Math.min(...bounds.map(p=>p[i]))),high=[0,1,2].map(i=>Math.max(...bounds.map(p=>p[i])));
  const baseCenter=mix(low,high,.5),baseRadius=Math.max(1,length(sub(high,low))*.53);
  let center=baseCenter,radius=baseRadius,mode='contribution',meshMeta=null,meshLoading=false,meshError=false,meshRequest=null,meshCount=0;
  const modeSelect=document.getElementById('spatialMode'),anchorSelect=document.getElementById('spatialAnchor'),anchorLabel=document.getElementById('spatialAnchorLabel'),dateLabel=document.getElementById('spatialDateLabel');
  let yaw=-.28,pitch=.74,zoom=1,phase=0,playing=false,visible=false,frame=0,last=0,terrainCount=0,theme='',geometryPhase=-1,dynamicCount=0;
  const upper=(arr,x,key=v=>v)=>{let a=0,b=arr.length;while(a<b){const m=(a+b)>>>1;if(key(arr[m])<=x)a=m+1;else b=m;}return a;};
  function terrain(){
    const night=root.dataset.theme==='dark',zero=rgb(night?'#3b4348':'#e6ebeb'),lo=rgb(night?'#4c716e':'#c4ddd5'),hi=rgb(night?'#9dd1b6':'#4e8e78'),vertices=[];
    for(const cell of scene.cells)box(vertices,cell,cell.count?mix(lo,hi,Math.log1p(cell.count)/Math.log1p(scene.maximum)):zero);
    terrainCount=vertices.length/9;draw(staticBuffer,vertices,gl.STATIC_DRAW);theme=root.dataset.theme;
  }
  function pointAt(s){const i=Math.max(0,Math.min(path.length-2,upper(dist,s)-1));return mix(path[i],path[i+1],(s-dist[i])/Math.max(1e-8,dist[i+1]-dist[i]));}
  function body(out,tail,head,color){
    if(head-tail<1e-6)return;
    const start=upper(dist,tail),end=upper(dist,head),points=[pointAt(tail),...path.slice(start,end),pointAt(head)];
    const segments=10,rings=[];
    for(let i=0;i<points.length;i++){
      const p=points[i],t=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)])),a=unit(cross(t,Math.abs(t[1])>.92?[1,0,0]:[0,1,0])),b=cross(t,a),r=.35*(.32+.68*Math.min(1,(i+1)/Math.max(1,points.length*.12)));
      rings.push(Array.from({length:segments},(_,j)=>{const q=j*Math.PI*2/segments,n=add(mul(a,Math.cos(q)),mul(b,Math.sin(q)));return {p:add(p,mul(n,r)),n};}));
    }
    for(let i=1;i<rings.length;i++)for(let j=0;j<segments;j++){const k=(j+1)%segments,a=rings[i-1][j],b=rings[i][j],c=rings[i][k],d=rings[i-1][k];for(const v of [a,b,c,a,c,d])emit(out,v.p,v.n,color);}
  }
  function sphere(out,center,radii,color){
    const rings=8,segments=12,point=(i,j)=>{const a=Math.PI*i/rings,b=Math.PI*2*j/segments,n=[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];return {p:add(center,n.map((v,k)=>v*radii[k])),n};};
    for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);for(const v of [a,b,c,a,c,d])emit(out,v.p,v.n,color);}
  }
  function render(){
    if(!visible||gl.isContextLost())return;
    const dpr=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
    if(mode==='contribution'&&theme!==root.dataset.theme)terrain();
    if(mode!=='contribution'&&(meshLoading||meshError||!meshMeta))return;
    gl.uniform3fv(u.center,center);gl.uniform2f(u.orbit,yaw,pitch);const scale=zoom/radius,aspect=w/h;gl.uniform2f(u.scale,scale/Math.max(1,aspect),scale*Math.min(1,aspect));gl.uniform1f(u.depth,radius*3);
    draw(staticBuffer,null,gl.STATIC_DRAW);
    if(mode!=='contribution'){gl.drawArrays(gl.TRIANGLES,0,meshCount);return;}
    gl.drawArrays(gl.TRIANGLES,0,terrainCount);
    const count=upper(active,phase,v=>v.phase);
    if(geometryPhase!==phase){
    const i=Math.max(0,Math.min(scene.route.length-2,upper(scene.phases,phase)-1)),t=Math.min(1,Math.max(0,(phase-scene.phases[i])/Math.max(1e-8,scene.phases[i+1]-scene.phases[i]))),
      head=dist[scene.route[i].pathIndex]+t*(dist[scene.route[i+1].pathIndex]-dist[scene.route[i].pathIndex]),vertices=[];
    for(let k=0;k<count;k++){const v=active[k].cell;box(vertices,{...v,h:v.h+.018},rgb('#d8bd78'),true);}
    body(vertices,Math.max(0,head-unitLength*(count+1)),head,rgb('#87b49a'));
    const pt=pointAt(head);sphere(vertices,pt,[.48,.35,.43],rgb('#b7d8b1'));
    const direction=unit(sub(pointAt(Math.min(total,head+.3)),pointAt(Math.max(0,head-.3)))),side=unit(cross(direction,[0,1,0]));
    for(const sign of [-1,1])sphere(vertices,add(add(pt,mul(side,.26*sign)),add([0,.20,0],mul(direction,.23))),[.075,.075,.075],rgb('#14291e'));
    draw(dynamicBuffer,vertices,gl.DYNAMIC_DRAW);dynamicCount=vertices.length/9;geometryPhase=phase;
    }else draw(dynamicBuffer,null,gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,dynamicCount);
    slider.value=String(phase);status.textContent=tr('Absorbed ','已吸收 ')+count+' / '+active.length+tr(' active days · ',' 个活跃日 · ')+sums[count].toLocaleString()+tr(' contributions',' 次贡献');
  }
  const disciplines={mathematics:[['Algebra','代数'],['Analysis','分析'],['Geometry','几何'],['Probability','概率']],science:[['Dynamics','动力学'],['Information','信息'],['Computation','计算'],['Control','控制']],engineering:[['Intelligent agents','智能体'],['Communications','通信'],['Electronic systems','电子系统'],['Software','软件工程']]};
  function anchorName(key){if(key.startsWith('work:'))return key.slice(5);const [,tier,index]=key.split(':');const name=disciplines[tier]?.[Number(index)];return name?tr(...name):key;}
  function inspect(key){
    detail.replaceChildren();detail.hidden=!key;if(!key)return;
    const append=(tag,value,href)=>{const el=document.createElement(tag);el.textContent=value;if(href)el.href=href;detail.append(el);return el;};
    if(mode==='contribution'){
      const cell=dateCells.get(key);if(!cell)return;
      append('strong',cell.dt+' · '+cell.count.toLocaleString()+tr(' contributions',' 次贡献'));
      const owner=live.source.repository.split('/')[0];append('a',tr('Open public activity on GitHub ↗','查看 GitHub 当日公开活动 ↗'),'https://github.com/'+encodeURIComponent(owner)+'?tab=overview&from='+encodeURIComponent(cell.dt)+'&to='+encodeURIComponent(cell.dt));
      return;
    }
    append('strong',anchorName(key));
    if(mode==='works'){
      const item=worksByTitle.get(key.slice(5));if(!item)return;
      if(item.description)append('p',item.description.replace(/\s+/g,' ').trim());
      if(item.url)append('a',tr('Open resource ↗','打开资源 ↗'),item.url);
      if(item.upstream?.url)append('a',tr('Forked from ','派生自 ')+item.upstream.name+' ↗',item.upstream.url);
      if(item.homepage&&item.homepage!==item.url)append('a',tr('Website / documentation ↗','网站／文档 ↗'),item.homepage);
      const edges=edgesByTitle.get(item.title)||[];
      if(edges.length){append('small',tr('Measured repository similarity','实测仓库相似度'));for(const edge of edges.sort((a,b)=>b.weight-a.weight)){const target=worksByTitle.get(edge.target);if(target?.url)append('a',target.title+' · '+(100*edge.weight).toFixed(1)+'%',target.url);}}
    }else{
      const tier=key.split(':')[1];append('p',tier==='mathematics'?tr('Mathematical foundations','数学基础'):tier==='science'?tr('Scientific abstraction','科学抽象'):tr('Engineering realization','工程实现'));
      append('small',tr('Conceptual structure, not an empirical dependency graph.','概念结构，不代表实证依赖关系。'));
    }
  }
  // Project the same world coordinates as the vertex shader and select the nearest visible anchor.
  function pick(e){
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,aspect=rect.width/rect.height,s=zoom/radius,ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
    const candidates=mode==='contribution'?scene.cells.map(v=>[v.dt,[v.x,v.h,v.z]]):Object.entries(meshMeta?.anchors||{});
    let best=null,score=Infinity;
    for(const [key,p] of candidates){const [a,b,c]=sub(p,center),qx=ca*a+sa*c,qz=-sa*a+ca*c,px=rect.width/2*(1+qx*s/Math.max(1,aspect)),py=rect.height/2*(1-(cb*b-sb*qz)*s*Math.min(1,aspect));const distance=Math.hypot(x-px,y-py);
      if(distance<score){score=distance;best=key;}}
    if(best===null||score>Math.max(12,rect.width*.035))return;
    if(mode==='contribution'){select.value=best;select.dispatchEvent(new Event('change'));}else{anchorSelect.value=best;inspect(best);}
  }
  function sceneHeading(){
    const title=document.getElementById('spatialTitle'),intro=document.getElementById('spatialIntro');
    const copy={contribution:[['Contribution landscape','贡献空间景观'],['The measured calendar in a rotatable spatial scene. Select a date to inspect its public activity.','真实贡献日历的可旋转空间场景，选择日期即可查询公开活动。']],works:[['Portfolio atlas','成果图谱'],['Original Blender geometry. Select or click a resource to inspect its links and measured repository relationships.','原始 Blender 几何。选择或点击资源，查看真实链接和仓库关联。']],theory:[['Knowledge structure','知识结构'],['Original Blender geometry. Select or click a concept to inspect its conceptual level.','原始 Blender 几何。选择或点击概念，查看对应知识层级。']]};
    const [heading,description]=copy[mode];title.textContent=tr(...heading);intro.textContent=tr(...description)+' '+tr('Drag to orbit; use the zoom controls.','拖动旋转，使用按钮缩放。');
    canvas.setAttribute('aria-label',tr(...heading));
  }
  function sceneStatus(){
    if(mode==='contribution')return;
    status.textContent=meshLoading?tr('Loading original Blender geometry…','正在加载原始 Blender 几何…'):meshError?tr('Scene load failed. Select the scene again to retry.','场景加载失败，重新选择即可重试。'):meshMeta?tr('Original Blender geometry · ','原始 Blender 几何 · ')+(meshCount/3).toLocaleString()+tr(' triangles',' 个三角面'):'';
  }
  function setMode(next){
    stop();meshRequest?.abort();mode=next;modeSelect.value=next;sceneHeading();
    const calendar=next==='contribution';
    play.hidden=!calendar;slider.parentElement.hidden=!calendar;dateLabel.hidden=!calendar;anchorLabel.hidden=calendar;
    center=baseCenter;radius=baseRadius;zoom=1;yaw=-.28;pitch=.74;theme='';meshMeta=null;meshCount=0;meshLoading=false;meshError=false;
    anchorSelect.replaceChildren();inspect('');if(calendar){render();return;}
    const skin=root.dataset.theme==='dark'?'dark':'light',name=next+'-'+skin+'.mesh.gz';
    if(!live.meshes?.[name]||!live.source?.revision){meshError=true;sceneStatus();render();return;}
    meshLoading=true;sceneStatus();render();
    const request=new AbortController();meshRequest=request;
    const url='https://raw.githubusercontent.com/'+live.source.repository+'/'+live.source.revision+'/assets/atelier/'+name;
    (async()=>{
      const hash=live.meshes[name];let cached=meshCache.get(hash);
      if(!cached){
        const response=await fetch(url,{signal:request.signal});if(!response.ok)throw Error('Mesh HTTP '+response.status);
        let bytes=await response.arrayBuffer(),first=new Uint8Array(bytes,0,2);
        if(first[0]===31&&first[1]===139)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        const headerLength=new DataView(bytes).getUint32(0,true),header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,headerLength))),vertices=new Float32Array(bytes.slice(4+headerLength));
        cached={header,vertices};meshCache.set(hash,cached);
      }
      if(request.signal.aborted)return;
      const {header,vertices}=cached;
      meshMeta=header;meshCount=vertices.length/9;center=mix(header.low,header.high,.5);radius=Math.max(.1,length(sub(header.high,header.low))*.53);
      const all=document.createElement('option');all.value='';all.textContent=tr('Entire scene','完整场景');anchorSelect.append(all);
      for(const key of Object.keys(header.anchors)){const option=document.createElement('option');option.value=key;option.textContent=anchorName(key);anchorSelect.append(option);}
      draw(staticBuffer,vertices,gl.STATIC_DRAW);meshLoading=false;sceneStatus();render();
    })().catch(error=>{if(!request.signal.aborted){meshLoading=false;meshError=true;sceneStatus();render();}});
  }
  modeSelect.addEventListener('change',()=>setMode(modeSelect.value));
  anchorSelect.addEventListener('change',()=>{if(!meshMeta)return;center=meshMeta.anchors[anchorSelect.value]||mix(meshMeta.low,meshMeta.high,.5);zoom=anchorSelect.value?2:1;inspect(anchorSelect.value);render();});
  function stop(){playing=false;cancelAnimationFrame(frame);frame=0;last=0;play.textContent=tr('Play','播放');}
  function tick(now){frame=0;if(!playing||!visible||document.hidden){last=0;return;}if(last)phase=(phase+(now-last)/1000/scene.duration)%1;last=now;render();frame=requestAnimationFrame(tick);}
  function schedule(){if(playing&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(tick);}
  play.addEventListener('click',()=>{if(playing)stop();else{playing=true;play.textContent=tr('Pause','暂停');schedule();}});
  slider.addEventListener('input',()=>{stop();phase=Number(slider.value);render();});
  select.addEventListener('change',()=>{stop();phase=datePhases.get(select.value)||0;render();inspect(select.value);});
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const zoomBy=k=>{zoom=clamp(zoom*k,.65,3);render();};
  document.getElementById('spatialZoomIn').addEventListener('click',()=>zoomBy(1.18));
  document.getElementById('spatialZoomOut').addEventListener('click',()=>zoomBy(1/1.18));
  document.getElementById('spatialReset').addEventListener('click',()=>{yaw=-.28;pitch=.74;zoom=1;if(meshMeta){center=mix(meshMeta.low,meshMeta.high,.5);anchorSelect.value='';}render();});
  let drag=null,dragStart=null;canvas.addEventListener('pointerdown',e=>{drag=dragStart=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.008;pitch=clamp(pitch+(e.clientY-drag[1])*.008,.05,1.48);drag=[e.clientX,e.clientY];render();});
  canvas.addEventListener('pointerup',e=>{if(dragStart&&Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])<5)pick(e);drag=dragStart=null;});
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=dragStart=null;});
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.addEventListener('keydown',e=>{const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(k))return;e.preventDefault();if(k==='ArrowLeft'||k==='ArrowRight')yaw+=k==='ArrowLeft'?-.12:.12;else if(k==='ArrowUp'||k==='ArrowDown')pitch=clamp(pitch+(k==='ArrowUp'?-.10:.10),.05,1.48);else zoomBy(k==='+'?1.18:1/1.18);render();});
  canvas.addEventListener('webglcontextlost',()=>{stop();canvas.hidden=true;unavailable.hidden=false;section.querySelector('.spatial-controls').hidden=true;section.querySelector('.spatial-data').hidden=true;});
  new ResizeObserver(render).observe(canvas);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){render();schedule();}else{cancelAnimationFrame(frame);frame=0;last=0;}}).observe(canvas);
  let lastSkin=root.dataset.theme;
  new MutationObserver(()=>{play.textContent=playing?tr('Pause','暂停'):tr('Play','播放');if(mode!=='contribution'&&lastSkin!==root.dataset.theme)setMode(mode);else{sceneHeading();sceneStatus();if(!detail.hidden)inspect(mode==='contribution'?select.value:anchorSelect.value);for(const option of anchorSelect.options)option.textContent=option.value?anchorName(option.value):tr('Entire scene','完整场景');render();}lastSkin=root.dataset.theme;}).observe(root,{attributes:true,attributeFilter:['data-theme','data-lang']});
  const initial=new URLSearchParams(location.search).get('scene');if(initial==='works'||initial==='theory')setMode(initial);else sceneHeading();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;}else{render();schedule();}});
})();
