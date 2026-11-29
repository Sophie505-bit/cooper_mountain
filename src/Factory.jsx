import React,{useEffect,useRef} from 'react';
import {MACHINES} from './engine.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export default function Factory(props){
 const node=useRef(null),latest=useRef(props);latest.current=props;
 useEffect(()=>{
 const host=node.current;
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,220);
let renderer;
try {renderer=new T.WebGLRenderer({antialias:true,alpha:true})} catch(e){host.textContent='Для просмотра модели требуется WebGL 2. Включите аппаратное ускорение браузера.';return}
host.append(renderer.domElement);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.setClearColor(0,0);
const room=new RoomEnvironment(), pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(room,.04).texture;room.dispose();pm.dispose();
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=2;controls.maxDistance=105;
scene.add(new T.HemisphereLight(0xe5f4ff,0x908374,1.5));
const sun=new T.DirectionalLight(0xffe7bc,3.4);sun.position.set(-18,40,20);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-34,right:34,top:32,bottom:-32});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;scene.add(sun);
function surface(color,metalness,roughness,grain){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
 let seed=79;function random(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<9000;i++){ctx.fillStyle=random()>.5?'rgba(255,255,255,.09)':'rgba(0,0,0,.08)';ctx.fillRect(random()*256,random()*256,grain?random()*26+1:2,1)}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({map,metalness,roughness,bumpMap:map,bumpScale:.012});
}
const steel=surface('#b8c2c3',.84,.33,true),dark=surface('#344047',.68,.44,true),paint=surface('#788e87',.48,.48),rubber=surface('#232727',.08,.82), brass=surface('#b89550',.7,.37,true),yellow=surface('#d7a13e',.2,.52), white=surface('#e1e2d9',.28,.51), carton=surface('#b8966e',.03,.94);
const glass=new T.MeshPhysicalMaterial({color:0x87b9ba,transparent:true,opacity:.22,depthWrite:false,roughness:.12});
const light=new T.MeshStandardMaterial({color:0xffddb3,emissive:0xffbe75,emissiveIntensity:1.6});
const box=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(.5,.5,1,24), nut=new T.CylinderGeometry(.5,.5,1,6);
const batches=new Map(), anchors={}, motors=[],dummy=new T.Object3D();let x=0,z=0,owner=null;
function part(geo,mat,a,b,c,w,h,d,rz=0,rx=0,motion){
 const key=geo.uuid+mat.uuid;if(!batches.has(key))batches.set(key,{geo,mat,items:[]});
 batches.get(key).items.push({a:x+a,b,c:z+c,w,h,d,rz,rx,motion,owner});
}
const B=(mat,...args)=>part(box,mat,...args), C=(mat,...args)=>part(cylinder,mat,...args);
function roller(a,b,c,r,len){C(steel,a,b,c,r*2,len,r*2,0,Math.PI/2);B(brass,a,b,c+len/2+.012,r*1.55,.035,.03,0,0,'spin')}
function table(){B(dark,0,.63,0,2.95,.15,1.4);for(const a of [-1.27,1.27])for(const c of [-.54,.54]){B(paint,a,.34,c,.14,.58,.14);C(rubber,a,.055,c,.27,.09,.27);part(nut,steel,a,.13,c,.18,.09,.18)}}
function cabinet(a,b,c,w,h,d){B(paint,a,b,c,w,h,d);B(white,a,b,c+d/2+.012,w*.93,h*.92,.025);B(dark,a+w*.33,b,c+d/2+.05,.035,h*.19,.06);for(let i=0;i<6;i++)B(dark,a-w*.17,b-h*.28+i*.04,c+d/2+.035,w*.34,.014,.018)}
function gantry(h){for(const a of [-.86,.86])B(paint,a,(h+.7)/2,0,.21,h-.7,1.08);B(paint,0,h,0,1.97,.26,1.12)}
function tanks(n){for(let i=0;i<n;i++){const a=(i-(n-1)/2)*.95;B(steel,a,.99,0,.86,.58,1.14);C(dark,a,1.3,0,.67,.06,.67);C(steel,a,1.65,-.28,.09,.75,.09);roller(a,1.39,.27,.16,.58)}}
const builders={
 press(){gantry(2.2);C(steel,0,1.9,0,.31,.58,.31);B(dark,0,1.36,0,1.05,.23,.83,0,0,'stroke');B(steel,0,.89,0,1.23,.22,.88);roller(-.89,2.13,.46,.43,.36)},
 heat(){cabinet(0,1.35,0,2.15,1.27,1.29);for(const a of [-.7,0,.7]){C(steel,a,2.24,-.18,.22,.7,.22);B(light,a,1.37,.68,.42,.09,.04)}},
 print(){for(const a of [-.85,0,.85]){roller(a,1.13,0,.34,1);roller(a,.84,0,.17,.99)}},
 laser(){gantry(1.95);B(steel,0,1.74,0,1.72,.12,.2);B(dark,0,1.54,0,.29,.32,.31,0,0,'slide');B(glass,0,1.38,.59,1.55,.94,.04)},
 rewind(){for(const a of [-.84,.84]){roller(a,1.37,0,.57,.76);for(const c of [-.42,.42])roller(a,1.37,c,.64,.045)}},
 grind(){roller(-.51,1.32,0,.53,.43);roller(.58,1.18,0,.36,.62);B(steel,.19,.94,.3,1.55,.11,.58,0,0,'slide');B(glass,0,1.47,.57,1.84,.85,.04)},
 wash(){tanks(2);B(steel,0,1.98,-.28,2.12,.12,.12)},
 chrome(){tanks(3);for(const a of [-.9,0,.9])B(brass,a,1.65,0,.06,.7,.6,0,0,'stroke')},
 tef(){cabinet(.22,1.23,0,1.74,1.02,1.24);roller(-1.03,1.03,0,.27,.9);C(steel,.64,2.01,0,.35,.55,.35)},
 lube(){tanks(1);for(const a of [-.94,.94]){C(steel,a,1.16,0,.71,.9,.71);C(brass,a,1.67,0,.13,.15,.13)}},
 wrap(){roller(-.74,1.69,0,.42,.78);B(steel,-.74,1.22,-.44,.16,1.03,.13);gantry(1.5);B(brass,.48,1.04,0,.32,.19,.85,0,0,'stroke')},
 pack(){gantry(1.83);B(carton,0,.95,0,.52,.41,.55,0,0,'feed');B(steel,0,1.52,0,.71,.16,.62,0,0,'stroke')}
};
// Only contact shadows are painted over the page background.
const ground=new T.Mesh(new T.PlaneGeometry(140,140),new T.ShadowMaterial({opacity:.32,depthWrite:false}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
MACHINES.forEach((m,i)=>{const row=Math.floor(i/8);x=((row%2?7-i%8:i%8)-3.5)*4.9;z=(row-2.5)*4.45;owner=m.id;anchors[m.id]=new T.Vector3(x,1,z);table();builders[m.type]();
 cabinet(1.18,1.02,-.16,.42,.62,.78);B(dark,1.18,1.13,.255,.28,.19,.04);B(light,1.18,1.14,.28,.2,.095,.012);C(yellow,1.31,1.53,-.32,.1,.28,.1);
 for(let j=0;j<6;j++){part(nut,steel,-1.15+j*.45,.739,.57,.071,.06,.071);B(rubber,-1.1+j*.42,.55,.714,.24,.025,.022)}
 });
function matrix(p,t=0){dummy.position.set(p.a,p.b,p.c);dummy.rotation.set(p.rx,0,p.rz);dummy.scale.set(p.w,p.h,p.d);if(p.motion==='spin')dummy.rotation.z+=t*4;if(p.motion==='stroke')dummy.position.y+=Math.cos(t*4)*.13;if(p.motion==='slide')dummy.position.x+=Math.sin(t*2)*.42;if(p.motion==='feed')dummy.position.x+=(t%2)-1;dummy.updateMatrix();return dummy.matrix}
for(const group of batches.values()){const mesh=new T.InstancedMesh(group.geo,group.mat,group.items.length);group.items.forEach((p,i)=>{mesh.setMatrixAt(i,matrix(p));if(p.motion)motors.push({mesh,i,p})});mesh.userData.parts=group.items;mesh.castShadow=group.mat!==glass;mesh.receiveShadow=true;scene.add(mesh)}

 const envelopes=new Map(), partBounds=new T.Box3();
 for(const {geo,items} of batches.values()){
   geo.computeBoundingBox();
   for(const item of items){
     if(!envelopes.has(item.owner)) envelopes.set(item.owner,new T.Box3());
     envelopes.get(item.owner).union(partBounds.copy(geo.boundingBox).applyMatrix4(matrix(item)));
   }
 }
 const corners=[];
 for(const {min,max} of envelopes.values()) for(const a of [min.x,max.x]) for(const b of [min.y,max.y]) for(const c of [min.z,max.z]) corners.push(new T.Vector3(a,b,c));
 let target=null,overview=true,selected=latest.current.selected,view=latest.current.view;
 function overviewPose(){
   const probe=camera.clone(),center=new T.Vector3(),eye=new T.Vector3();
   const direction=(view==='top'?new T.Vector3(0,45,.1):new T.Vector3(23,31,37)).normalize();
   const projected=new T.Vector3(),bounds=new T.Box2(),point=new T.Vector2();
   let distance=48;
   for(let i=0;i<10;i++){
     eye.copy(center).addScaledVector(direction,distance);
     probe.position.copy(eye);probe.lookAt(center);probe.updateMatrixWorld();bounds.makeEmpty();
     for(const corner of corners){projected.copy(corner).project(probe);bounds.expandByPoint(point.set(projected.x,projected.y))}
     const extent=bounds.getSize(new T.Vector2()),mid=bounds.getCenter(point);
     projected.copy(center).project(probe);
     center.copy(projected.set(mid.x,mid.y,projected.z).unproject(probe));
     distance*=Math.max(.8,Math.min(1.5,Math.max(extent.x,extent.y)/1.82));
   }
   return {center,eye:eye.copy(center).addScaledVector(direction,distance)};
 }
 const cancel=()=>{target=null;overview=false};controls.addEventListener('start',cancel);
 const ray=new T.Raycaster();let down;
 host.onpointerdown=e=>{down=[e.clientX,e.clientY]};
 host.onpointerup=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=host.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const hit=ray.intersectObjects(scene.children,false).find(h=>h.object.userData.parts?.[h.instanceId]?.owner);if(hit)latest.current.onSelect(hit.object.userData.parts[hit.instanceId].owner)};
 const header=host.parentElement.querySelector('.spatial-header'),panel=host.parentElement.querySelector('.control-panel');
 function fit(){
   const top=header.getBoundingClientRect().bottom;
   const height=Math.max(1,Math.round(panel.getBoundingClientRect().top+window.scrollY-top));
   host.style.top=top+'px';host.style.height=height+'px';
   renderer.setSize(host.clientWidth,height,false);camera.aspect=host.clientWidth/height;camera.updateProjectionMatrix();
   if(overview){const pose=overviewPose();camera.position.copy(pose.eye);controls.target.copy(pose.center);target=null;controls.update()}
 }
 const resize=new ResizeObserver(fit);resize.observe(header);resize.observe(panel);window.addEventListener('resize',fit);fit();
 const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=64;
 const ctx=haloCanvas.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
 fade.addColorStop(0,'rgba(255,215,240,.95)');fade.addColorStop(.27,'rgba(255,96,173,.66)');fade.addColorStop(1,'rgba(255,72,150,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
 const haloMap=new T.CanvasTexture(haloCanvas);haloMap.colorSpace=T.SRGBColorSpace;
 const halos=new T.InstancedMesh(new T.PlaneGeometry(1.05,1.05),new T.MeshBasicMaterial({map:haloMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),256);
 halos.frustumCulled=false;scene.add(halos);
 const particles=new T.InstancedMesh(new T.SphereGeometry(.105,10,8),new T.MeshBasicMaterial({color:0xffe7f1,toneMapped:false}),256);particles.frustumCulled=false;scene.add(particles);
 const pos=new T.Vector3(),mx=new T.Matrix4(),phase={};let last=performance.now(),elapsed=0;
 renderer.setAnimationLoop(now=>{const dt=Math.min(.1,(now-last)/1000);last=now;
 const {states,flows,playing,showFlows}=latest.current;

 if(selected!==latest.current.selected||view!==latest.current.view){const changedView=view!==latest.current.view;selected=latest.current.selected;view=latest.current.view;overview=changedView;const p=anchors[selected];target=changedView?overviewPose():{center:p,eye:p.clone().add(new T.Vector3(5,4,6))}}
 if(target){const f=matchMedia('(prefers-reduced-motion:reduce)').matches?1:1-Math.exp(-dt*6);camera.position.lerp(target.eye,f);controls.target.lerp(target.center,f)}
 if(playing){elapsed+=dt;for(const m of MACHINES)if(states[m.id]?.status==='running')phase[m.id]=(phase[m.id]||0)+dt;for(const {mesh,i,p} of motors){mesh.setMatrixAt(i,matrix(p,phase[p.owner]||0));mesh.instanceMatrix.needsUpdate=true}}
 let count=0;for(const l of flows.links){if(!l.source||!l.target||(!showFlows&&l.source!==selected&&l.target!==selected)||count>=256)continue;pos.copy(anchors[l.source]).lerp(anchors[l.target],(elapsed*.32+count*.37)%1);particles.setMatrixAt(count,mx.makeTranslation(pos.x,1,pos.z));halos.setMatrixAt(count++,mx.makeRotationFromQuaternion(camera.quaternion).setPosition(pos.x,1,pos.z))}halos.count=count;halos.instanceMatrix.needsUpdate=true;particles.count=count;particles.instanceMatrix.needsUpdate=true;
 controls.update();renderer.render(scene,camera)});
 return ()=>{renderer.setAnimationLoop(null);resize.disconnect();window.removeEventListener('resize',fit);controls.dispose();const assets=new Set();scene.traverse(o=>{if(o.geometry)assets.add(o.geometry);if(o.material){assets.add(o.material);if(o.material.map)assets.add(o.material.map)}});assets.forEach(a=>a.dispose());renderer.dispose();host.replaceChildren()};
 },[]);
 return <div ref={node} className="plant-world" aria-label="Интерактивная модель цеха"/>;
}
