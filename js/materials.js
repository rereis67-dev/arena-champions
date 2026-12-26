// Материалы в духе живописного фэнтези: цвет лепки в вершинах, тёплый свет и холодная тень, яркая контровая кромка, свечение.
import * as THREE from 'three';
const KIND = { // rough, metal, сила нормали, повтор uv, контраст детали
  skin: [.50, 0, .30, 1, .20], leather: [.58, 0, .8, 1, .45], metal: [.31, .86, .42, .8, .40], mail: [.40, .80, 1.15, 1, .95], bronze: [.30, .85, .4, .8, .35], cloth: [.86, 0, .60, 2.1, .34], hair: [.44, 0, .38, 1.2, .20], fur: [.85, 0, .9, 1, .5], wood: [.66, 0, .8, 1, .55], eye: [.2, 0, .1, 1, .1], bone: [.46, 0, .6, 1.4, .4], crystal: [.12, 0, .2, .7, .2], glow: [.5, 0, 0, 1, 0], paint: [.62, 0, 0, 1, 0],
};
const TEX = { bronze: 'metal', hair: 'fur', eye: 'skin', bone: 'stone', crystal: 'stone', glow: 'skin', paint: 'skin' };
export const tex = {}, clock = { value: 0 };
// цвета контрового света меняет сцена: слева — сторона Света, справа — сторона Тьмы
export const rim = { uRimA: { value: new THREE.Color(.55, .85, 1.0) }, uRimB: { value: new THREE.Color(1.0, .42, .22) }, uRimK: { value: 1 } };
// для быстрого старта крупные картинки сначала приходят уменьшенными, полные подставляет fullTextures()
const FIRST = { gnrm: 'gnrm_s.webp', mail: 'mail_s.webp', damask: 'damask_s.webp', ground: 'ground.webp', gmask: 'gmask.webp', stone: 'stone.webp' };
export async function fullTextures(base, quiet) {
  for (const n of ['gnrm', 'mail', 'damask']) { const t = await new THREE.TextureLoader().loadAsync(`${base}tex/${n}.jpg`).catch(() => null); if (!t) continue; while (!quiet()) await new Promise(r => setTimeout(r, 400)); tex[n].dispose(); tex[n].image = t.image; tex[n].needsUpdate = true; }
}
export async function loadTextures(base, onStep, aniso = 4) {
  const L = new THREE.TextureLoader();
  await Promise.all(['skin', 'leather', 'metal', 'cloth', 'fur', 'wood', 'stone', 'mail', 'damask', 'ground', 'gnrm', 'gmask'].map(async n => {
    const t = await L.loadAsync(`${base}tex/${FIRST[n] || n + '.jpg'}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = n === 'ground' ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex[n] = t; onStep?.();
  }));
}
export const PERTURB = `
vec3 perturb(vec3 N, vec3 P, vec2 uv, vec2 d){
  vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv);
  vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;
  float m=max(dot(T,T),dot(B,B)); float k=m<1e-12?0.:inversesqrt(m);
  return normalize(N+(T*d.x+B*d.y)*k);
}`;
export const newUniforms = () => ({ uBlood: { value: 0 }, uFlash: { value: 0 }, uPow: { value: 0 }, uTintC: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 }, uIce: { value: 0 }, uGhost: { value: 0 }, uBurnE: { value: 0 }, uHead: { value: new THREE.Vector4(0, 0, 0, 0) }, uBrow: { value: new THREE.Color(0, 0, 0) }, uFaceO: { value: new THREE.Vector4(0, 0, 0, 0) }, uLip: { value: new THREE.Color(1, 1, 1) }, uEye: { value: new THREE.Vector4(0, 0, 0, 0) }, uEyeC: { value: new THREE.Vector4(.75, .70, .66, 0) } });
const MICRO = { skin: .55, leather: .5, metal: .45, bronze: .35, hair: .45, fur: .4, wood: .4, bone: .5 }; // второй, мелкий слой фактуры
// лицо рисуется попиксельно в пространстве головы: веки, брови, губы, морщины, щетина
const FACE = `if(uHead.w>0.){ vec3 q=(vR-uHead.xyz)/uHead.w+vec3(0.,1.65,0.); float fz=smoothstep(.025,.055,q.z); if(fz>0.){ float x=abs(q.x),ex=x-.0312,ey=q.y-1.7200,fe=1.-step(.001,uFaceO.w); float st=texture2D(uTex,q.xy*vec2(9.,5.)).z;
  float so=exp(-(ex*ex/.00036+ey*ey/.00015)); bc*=mix(vec3(1.),vec3(.34,.24,.27),so*uFaceO.x*fz);
  // край века считается по настоящему расстоянию до глазного яблока, поэтому подводка всегда лежит точно по веку
  if(uEye.w>0.){ vec3 e=vec3(abs(vR.x)-uEye.x,vR.yz-uEye.yz)/uEye.w; float d=length(e),ox=smoothstep(-.012,.014,e.x),fr=step(0.,e.z);
    float sh=smoothstep(.030,.016,d)*smoothstep(.001,.008,e.y)*fr; bc=mix(bc,bc*mix(vec3(.62,.48,.50),uLip*.62+.06,fe),sh*(.40+.45*fe)*(.55+.45*ox));
    float ln=smoothstep(.0170+.0012*ox*fe,.0146,d)*smoothstep(-.0015,.0015,e.y)*fr,lo=smoothstep(.0160,.0144,d)*smoothstep(.001,-.002,e.y)*fr; bc=mix(bc,uBrow*.10+vec3(.006,.004,.005),ln*mix(.72,.95,fe)); bc=mix(bc,mix(uBrow*.2,bc*vec3(1.1,.62,.58),.45),lo*mix(.55,.70,fe)*(.4+.6*ox)); }
  float bt=clamp((x-.0085)/.044,0.,1.),by=mix(1.7345+.0062*sin(bt*2.3)-.0025*bt,1.7362+.0085*sin(bt*2.25)-.0030*bt,fe),bw=mix(.0054,.0042,fe)*(1.-bt*.70)*smoothstep(-.10,.16,bt)*(.80+.4*st); float n1=texture2D(uTex,vec2(q.y*1.3-x*3.4,q.y*7.+x*5.)*6.).z; float hs=.62+.38*smoothstep(.25,.65,n1); float bm=smoothstep(bw,bw*.30,abs(q.y-by))*smoothstep(.0055,.0105,x)*smoothstep(1.,.80,bt); bc=mix(bc,uBrow,bm*hs*uFaceO.y*fz);
  float ly=q.y-1.6595,lx=x/.0208,l2=max(0.,1.-lx*lx); float tu=.0092*pow(l2,.62)-.0020*exp(-x*x/.000009)+.0006*exp(-(x-.0052)*(x-.0052)/.00001),td=-.0108*pow(l2,.55); float lm=smoothstep(tu+.0009,tu-.0009,ly)*smoothstep(td-.0012,td+.0012,ly)*step(lx,1.); bc=mix(bc,bc*uLip,lm*uFaceO.z*fz); bc*=1.+fe*.35*lm*exp(-(x*x/.00007+(ly+.0052)*(ly+.0052)/.000006)); bc*=1.-.62*smoothstep(.0017,.0004,abs(ly+.0006-x*x*3.))*smoothstep(1.06,.80,lx)*fz*min(1.,uFaceO.z*1.6);
  bc*=mix(vec3(1.),vec3(.62,.50,.52),exp(-((x-.0135)*(x-.0135)/.000025+(q.y-1.694)*(q.y-1.694)/.00030))*.55*fz); bc*=mix(vec3(1.),vec3(.70,.55,.55),exp(-((x-.045)*(x-.045)/.00022+(q.y-1.668)*(q.y-1.668)/.00050))*.55*fz); bc*=mix(vec3(1.),vec3(1.16,.92,.88),exp(-((x-.043)*(x-.043)/.00018+(q.y-1.694)*(q.y-1.694)/.00016))*.7*fz); bc*=1.+.22*exp(-(x*x/.000018))*smoothstep(1.735,1.72,q.y)*smoothstep(1.685,1.70,q.y)*fz;
  if(uFaceO.w>0.){ float wr=0.; for(int i=0;i<3;i++){ float yy=1.766+float(i)*.0125+.004*sin(x*60.+float(i)*2.)+.002*st; wr=max(wr,smoothstep(.0021,.0004,abs(q.y-yy))*smoothstep(.050,.028,x)); } wr=max(wr,smoothstep(.0022,.0005,abs(x-.0235-(1.685-q.y)*.42+.002*st))*smoothstep(1.645,1.655,q.y)*smoothstep(1.692,1.682,q.y)); wr=max(wr,smoothstep(.0018,.0004,abs(x-.0045))*smoothstep(1.738,1.744,q.y)*smoothstep(1.762,1.752,q.y)); for(int i=0;i<3;i++){ float an=float(i)-1.; wr=max(wr,.8*smoothstep(.0014,.0003,abs(ey+.001-an*(x-.050)*.42))*smoothstep(.050,.054,x)*smoothstep(.068,.060,x)); } bc*=1.-wr*.55*uFaceO.w*fz; } } }`;
export function material(kind, shared, fur, grit) {
  const [rough, metal, nrm, rep, con] = KIND[kind];
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, color: 0xffffff });
  m.onBeforeCompile = s => {
    if (fur) { s.uniforms.uSh = { value: fur.k }; s.uniforms.uLen = { value: fur.len }; }
    Object.assign(s.uniforms, shared, rim, { uTex: { value: tex[TEX[kind] || kind] }, uOrn: { value: tex.damask }, uT: clock });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute float cur; attribute vec2 duv; varying vec4 vT; varying float vC; varying vec2 vD; varying vec3 vR;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=vec4(tint.rgb*tint.rgb,tint.a); vC=cur; vD=duv; vR=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uTex,uOrn; uniform vec4 uHead,uFaceO; uniform vec3 uBrow,uLip; uniform vec4 uEye,uEyeC; uniform float uBlood,uFlash,uPow,uTintK,uIce,uGhost,uBurnE,uT,uRimK; uniform vec3 uTintC,uRimA,uRimB; varying vec4 vT; varying float vC; varying vec2 vD; varying vec3 vR; vec3 gTx,gT2,gDm; float gWear,gBl; ${PERTURB}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        gTx=texture2D(uTex,vD*${rep.toFixed(2)}).xyz; gT2=${MICRO[kind] ? `texture2D(uTex,vD*${(rep * 3.7).toFixed(2)}+.21).xyz` : 'vec3(.5)'}; gDm=${kind === 'cloth' ? 'texture2D(uOrn,vD*1.25).xyz; float dk=smoothstep(1.15,.30,vR.y)*.75+.12; gDm=vec3((gDm.xy-.5)*dk+.5,gDm.z*dk)' : 'vec3(.5,.5,0.)'}; float dt=${MICRO[kind] ? 'gTx.z*.68+gT2.z*.32' : 'gTx.z'}; vec3 big=texture2D(uTex,vD*.23+.37).xyz;
        vec3 bc=vT.rgb; float ao=vT.a, cav=clamp(-vC*1.7,0.,1.); gWear=clamp(vC*1.5-.12+(dt-.5)*.5,0.,1.);
        bc*=mix(1.,.55+dt*.9,${con.toFixed(2)})*mix(1.,.80+big.z*.4,.6);
        ${kind === 'cloth' ? 'bc=mix(bc*.96,bc*1.5+vec3(.012,.010,.008),gDm.z*.50);' : ''}${kind === 'mail' ? 'bc*=smoothstep(.02,.30,gTx.z)*.9+.1;' : ''}
        bc*=mix(.74,1.10,smoothstep(.05,1.75,vR.y));
        ${grit && kind !== 'glow' ? 'float gg=texture2D(uTex,vR.xy*.9+vR.z*.6).z*.6+texture2D(uTex,vR.zy*2.3+.4).z*.4; bc=mix(vec3(dot(bc,vec3(.3,.59,.11))),bc,.80)*mix(.46,1.02,smoothstep(.25,.72,gg));' : ''}
        ${kind === 'glow' || kind === 'paint' ? '' : `float lum=dot(bc,vec3(.3,.59,.11)); vec3 deep=mix(vec3(lum),bc,1.25)*vec3(.40,.30,.46); bc=mix(deep,bc,smoothstep(.12,.95,ao)); bc=mix(bc,bc*vec3(.42,.34,.44),cav*.75);
        bc=mix(bc,bc*1.55+vec3(.035,.03,.025),gWear*${metal ? '.95' : kind === 'skin' ? '.22' : '.55'});`}
        ${kind === 'skin' ? FACE : ''}
        ${kind === 'eye' ? `{ vec2 e=vec2(abs(vR.x)-uEye.x,vR.y-uEye.y)/max(uEye.w,.01); float r=length(e),an=atan(e.y,e.x),fb=texture2D(uTex,vec2(an*1.6,r*14.)).z; vec3 ic=vT.rgb;
          vec3 iris=ic*(.55+.75*fb)*mix(1.25,.62,smoothstep(-.0050,.0045,e.y)); iris=mix(iris,ic*1.5+.05,smoothstep(.0042,.0030,r)*.45*fb); iris*=mix(1.,.16,smoothstep(.0052,.0066,r));
          vec3 wh=uEyeC.rgb*(.86-.45*smoothstep(.0065,.0125,abs(e.x)))*mix(vec3(1.),vec3(1.05,.80,.76),smoothstep(.007,.012,abs(e.x))*.6); bc=mix(iris,wh,smoothstep(.0063,.0070,r)); bc*=mix(.015,1.,smoothstep(.0024,.0031,r)); bc*=1.-.78*smoothstep(.0020,.0072,e.y);
          bc+=vec3(1.1)*smoothstep(.0014,.0007,length(e-vec2(sign(vR.x)*.0017,.0021))); bc+=vec3(.22)*smoothstep(.0014,.0005,length(e-vec2(-sign(vR.x)*.0020,-.0026))); ao=1.; }` : ''}
        gBl=smoothstep(1.06-uBlood*.45,1.16-uBlood*.4,texture2D(uTex,vR.xy*1.3+vR.z*.7+.13).z*.6+texture2D(uTex,vR.zy*.55+.71).z*.6+(1.-ao)*.1)*step(.01,uBlood); bc=mix(bc,vec3(.16,.012,.010),gBl*.7);
        diffuseColor.rgb=bc;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*(1.24-gTx.z*.30-gT2.z*.20-gDm.z*.30)${metal ? '+(1.-vT.a)*.3-gWear*.12' : ''},.10,1.); roughnessFactor=mix(roughnessFactor,.32,gBl*.6);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=metalness*(1.-gBl*.9)${metal ? '*(1.-clamp((1.-vT.a)*.5,0.,.5))' : ''};`)
      .replace('#include <normal_fragment_maps>', nrm ? `normal=perturb(normal,-vViewPosition,vD*${rep.toFixed(2)},((gTx.xy-.5)*-${(nrm * 1.7).toFixed(2)}${MICRO[kind] ? `+(gT2.xy-.5)*-${(nrm * MICRO[kind] * 1.7).toFixed(2)}` : ''}${kind === 'cloth' ? '+(gDm.xy-.5)*-.6' : ''})*faceDirection);` : '')
      .replace('#include <aomap_fragment>', `float occ=vT.a; reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ*occ; reflectedLight.directDiffuse*=mix(1.,occ,.5); reflectedLight.directSpecular*=mix(1.,occ,.7);
        ${kind === 'skin' ? 'float wl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse+=diffuseColor.rgb*(vec3(.09,.035,.02)+vec3(.42,.12,.06)*smoothstep(-.40,.02,wl)*smoothstep(.50,.06,wl))*occ;' : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 vd=normalize(vViewPosition); float nv=min(1.,abs(dot(normal,vd))); vec3 wn=inverseTransformDirection(normal,viewMatrix); float fr=pow(max(0.,1.-nv),2.4);
        float up=smoothstep(-.55,.75,wn.y); vec3 rc=mix(uRimA,uRimB,smoothstep(-.45,.45,wn.z));
        outgoingLight+=rc*uRimK*fr*(.30+.85*up)*mix(vec3(.30),diffuseColor.rgb*1.6+.10,.65)*vT.a*${metal ? '1.15' : kind === 'skin' ? '1.25' : '1.0'};
        ${kind === 'paint' ? 'outgoingLight+=vT.rgb*(.42+uPow*.2);' : ''}
        ${kind === 'cloth' ? 'outgoingLight+=diffuseColor.rgb*(.10+.9*vec3(1.,.93,.82))*pow(1.-nv,3.)*.55*vT.a*(.35+.65*up);' : ''}
        ${kind === 'hair' ? `{ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition); float s0=dFdx(vD.x),s1=dFdy(vD.x); vec3 T=q0*s1-q1*s0; float tl=dot(T,T); outgoingLight+=diffuseColor.rgb*.11; if(tl>1e-14){ T=normalize(T*inversesqrt(tl)+normal*(gTx.z-.5)*.35); vec3 L0=directionalLights[0].direction,H0=normalize(L0+vd); float th=dot(T,H0),sn=sqrt(max(0.,1.-th*th)),nl=smoothstep(-.25,.5,dot(normal,L0)); outgoingLight+=(vec3(.30,.28,.25)*pow(sn,46.)*.45+diffuseColor.rgb*.8*pow(sn,10.))*nl*vT.a*vT.a*.42; } outgoingLight/=1.+max(0.,dot(outgoingLight,vec3(.34))-.30)*1.5; }` : ''}
        ${kind === 'eye' ? 'float ir=length(vec2(abs(vR.x)-uEye.x,vR.y-uEye.y)/max(uEye.w,.01)); outgoingLight+=vT.rgb*uEyeC.a*(1.+uPow*.8)*(.62*smoothstep(.0064,.0050,ir)*smoothstep(.0022,.0036,ir)+.10*smoothstep(.013,.005,ir)*step(.9,uEyeC.a));' : ''}
        ${kind === 'glow' ? 'outgoingLight=vT.rgb*(1.7+.35*sin(uT*3.+vR.y*9.)+uPow*1.8)*(.75+.6*nv);' : ''}
        ${kind === 'crystal' ? 'float ing=texture2D(uTex,vD*.6+vR.xy*.35).z; outgoingLight=outgoingLight*.75+vT.rgb*(.16+.9*pow(max(0.,1.-nv),1.6)+.55*smoothstep(.55,.85,ing)+uPow*.5);' : ''}
        outgoingLight+=uFlash*vec3(1.,.86,.66)*(.10+.7*fr);
        float lm=dot(outgoingLight,vec3(.3,.59,.11)); outgoingLight=mix(outgoingLight,uTintC*(lm*1.25+.02+fr*.18),uTintK);
        if(uIce>.001){ float cr=texture2D(uTex,vR.xy*1.1+vR.zz*.6).z; vec3 ic=vec3(.30,.62,.95)*(lm*1.5+.10)+vec3(.55,.9,1.2)*(fr*.9+.35*smoothstep(.6,.85,cr)); outgoingLight=mix(outgoingLight,ic,uIce); }
        if(uGhost>.001) outgoingLight=mix(outgoingLight,uTintC*(.12+1.6*fr),uGhost);
        outgoingLight+=vec3(1.5,.45,.08)*uBurnE*fr*(.5+.5*sin(vR.y*24.-uT*9.+vR.x*13.));
        #include <opaque_fragment>`);
  };
  if (fur) {
    const base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s);
      s.vertexShader = s.vertexShader.replace('attribute vec4 tint;', 'uniform float uSh,uLen; attribute vec4 tint;').replace('vR=position;', 'vR=position; transformed+=normal*uLen*uSh*smoothstep(.15,.5,tint.a)+vec3(0.,-1.,0.)*uLen*uSh*uSh*.55;');
      s.fragmentShader = s.fragmentShader.replace('uniform sampler2D uTex,uOrn;', 'uniform sampler2D uTex,uOrn; uniform float uSh; float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }')
        .replace('#include <color_fragment>', `vec2 fu=vD*vec2(52.,42.)+(texture2D(uTex,vD*.6).xy-.5)*3.*uSh; vec2 fi=floor(fu),ff=fract(fu)-.5; float rn=hs(fi); vec2 of=(vec2(hs(fi+3.1),hs(fi+7.7))-.5)*.5; if(length(ff-of)>.52*(1.-uSh/(.45+.75*rn))) discard;\n#include <color_fragment>`)
        .replace('#include <opaque_fragment>', 'outgoingLight*=mix(.55,1.25,uSh);\n#include <opaque_fragment>'); };
  }
  m.customProgramCacheKey = () => kind + (fur ? 'f' : '') + (grit ? 'g' : '');
  return m;
}
