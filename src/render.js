// The picture: flat pixel sprites and streets go in, then night is built on top of them.
// 1 scene colour + depth, 2 lights with shadows from buildings, 3 the two combined with wet-road reflections, 4 glowing things, 5 bloom, 6 grade.
import * as THREE from 'three'
import { W, H, wallMask } from './world.js'
export const TAN = Math.tan(37 * Math.PI / 360), MAXL = 220
const HF = THREE.HalfFloatType, NEAR = THREE.NearestFilter, LIN = THREE.LinearFilter
const rt = (type, filter, depth) => { const t = new THREE.WebGLRenderTarget(8, 8, { type, minFilter: filter, magFilter: filter, depthBuffer: !!depth }); if (depth) { t.depthTexture = new THREE.DepthTexture(8, 8); t.depthTexture.type = THREE.UnsignedIntType } return t }
const QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
export class Picture {
  constructor(canvas, low) {
    this.low = low; this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!low }); this.gl.autoClear = false; this.gl.info.autoReset = true
    this.cam = new THREE.PerspectiveCamera(37, 16 / 9, 8, 140); this.cam.up.set(0, 0, -1); this.A = rt(HF, NEAR, true); this.L = rt(HF, LIN); this.C = rt(HF, LIN); this.B = [rt(HF, LIN), rt(HF, LIN), rt(HF, LIN), rt(HF, LIN)]
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false; this.ortho = new THREE.Camera(); this.ambient = new THREE.Color(1, 1, 1); this.night = 0; this.time = 0; this.hurt = 0
    // lights
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    this.a = { iP: new Float32Array(MAXL * 4), iC: new Float32Array(MAXL * 4), iD: new Float32Array(MAXL * 3) }; for (const k in this.a) g.setAttribute(k, new THREE.InstancedBufferAttribute(this.a[k], k === 'iD' ? 3 : 4).setUsage(THREE.DynamicDrawUsage)); this.lg = g
    const mask = new THREE.DataTexture(wallMask(), W * 2, H * 2, THREE.RedFormat); mask.minFilter = mask.magFilter = LIN; mask.unpackAlignment = 1; mask.needsUpdate = true
    this.lu = { tD: { value: this.A.depthTexture }, tM: { value: mask }, cam: { value: new THREE.Vector3() }, asp: { value: 1 }, res: { value: new THREE.Vector2() }, sz: { value: new THREE.Vector2(W, H) } }
    const lm = new THREE.ShaderMaterial({ uniforms: this.lu, side: 2, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
      vertexShader: `attribute vec4 iP,iC;attribute vec3 iD;varying vec4 vP,vC;varying vec3 vD;uniform vec3 cam;uniform float asp;
        void main(){vP=iP;vC=iC;vD=iD;vec2 w=iP.xy+position.xy*iP.w*1.12;vec2 n=(w-cam.xz)/(${TAN.toFixed(6)}*(cam.y-min(iP.z,4.)));gl_Position=vec4(n.x/asp,-n.y,0.,1.);}`,
      fragmentShader: `varying vec4 vP,vC;varying vec3 vD;uniform sampler2D tD,tM;uniform vec3 cam;uniform float asp;uniform vec2 res,sz;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){vec2 s=gl_FragCoord.xy/res;float z=texture2D(tD,s).x;float d=8.*140./(140.-z*132.);vec2 n=s*2.-1.;vec3 P=vec3(cam.x+n.x*asp*${TAN.toFixed(6)}*d,cam.y-d,cam.z-n.y*${TAN.toFixed(6)}*d);
          vec2 q=vP.xy-P.xz;float l=length(q);if(l>vP.w)discard;float f=1.-l*l/(vP.w*vP.w);f*=f;f/=1.+l*l*vC.w;f*=1.-smoothstep(vP.z,vP.z+1.2,P.y);
          if(vD.z>0.){float c=dot(-q/max(l,.01),vD.xy);f*=smoothstep(vD.z,mix(vD.z,1.,.75),c)*smoothstep(.0,1.4,l);}
          if(f<.004)discard;
          float j=h(gl_FragCoord.xy),sh=1.;vec2 o=q/max(l,.01);float a=min(.9,l*.5);bool roof=P.y>2.2&&texture2D(tM,P.xz/sz).r>.5;if(roof)f*=.4;else for(int i=0;i<12;i++){float t=a+(l-a)*(float(i)+j)/12.;vec2 w=P.xz+o*t;if(texture2D(tM,w/sz).r>.5&&l-t>.5){sh=0.;break;}}
          gl_FragColor=vec4(vC.rgb*f*sh,1.);}` })
    this.ls = new THREE.Scene(); const m = new THREE.Mesh(g, lm); m.frustumCulled = false; this.ls.add(m)
    // glowing sprites, added over the lit picture
    this.gs = new THREE.Scene(); this.soft = this.pool(700, true); this.sq = this.pool(900, false)
    const U = this.u = { tA: { value: this.A.texture }, tL: { value: this.L.texture }, tB: { value: this.B[1].texture }, tB2: { value: this.B[3].texture }, amb: { value: this.ambient }, night: { value: 0 }, power: { value: 1 }, wet: { value: 0 }, time: { value: 0 }, cam: { value: this.lu.cam.value }, asp: { value: 1 }, tC: { value: this.C.texture }, dir: { value: new THREE.Vector2() }, src: { value: null }, first: { value: 1 }, hurt: { value: 0 }, res: { value: new THREE.Vector2() } }
    const fm = (f) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: QV, depthTest: false, depthWrite: false, fragmentShader: 'varying vec2 u;uniform sampler2D tA,tL,tB,tB2,tC,src;uniform vec3 amb,cam;uniform float night,power,wet,time,asp,first,hurt;uniform vec2 dir,res;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' + f })
    this.mC = fm(`void main(){vec4 a=texture2D(tA,u);vec3 l=texture2D(tL,u).rgb*.34;l=l/(1.+max(l.r,max(l.g,l.b))*.22);float em=step(abs(a.a-.8),.06),we=step(abs(a.a-.6),.09)*wet;vec2 n=u*2.-1.;vec2 w=cam.xz+vec2(n.x*asp,-n.y)*${TAN.toFixed(6)}*cam.y;
      vec3 c=a.rgb*mix(vec3(1.),vec3(.62,.66,.74),we)*(amb+l);
      if(we>0.){float p=smoothstep(.42,.7,vn(w*.16)*.65+vn(w*.55)*.35);vec2 r=vec2(vn(floor(w*12.)*.21+time*.2)-.5,vn(floor(w*12.)*.17-time*.17)-.5);vec3 g=texture2D(tB,u+r*vec2(.012,.05)*(1.-p*.6)).rgb*.9+texture2D(tB2,u+r*.03).rgb*.8;c+=min(g,vec3(1.6))*(.10+.42*p)*we;}
      c+=a.rgb*em*3.2;gl_FragColor=vec4(c,1.);}`)
    this.mD = fm('void main(){vec3 c=texture2D(src,u).rgb;if(first>.5){float m=max(c.r,max(c.g,c.b));c*=smoothstep(.7,2.2,m)*min(1.,3./max(m,.001))*step(.02,night)*night;}gl_FragColor=vec4(c,1.);}')
    this.mB = fm('void main(){vec3 c=texture2D(src,u).rgb*.19;c+=(texture2D(src,u+dir*1.38).rgb+texture2D(src,u-dir*1.38).rgb)*.26;c+=(texture2D(src,u+dir*3.23).rgb+texture2D(src,u-dir*3.23).rgb)*.115;c+=(texture2D(src,u+dir*5.2).rgb+texture2D(src,u-dir*5.2).rgb)*.03;gl_FragColor=vec4(c,1.);}')
    this.mF = fm(`void main(){vec3 c=texture2D(tC,u).rgb+texture2D(tB,u).rgb*.42+texture2D(tB2,u).rgb*.5;float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.+night*.18);c=mix(c,.62+.38*(1.-exp(-(c-.62)/.38)),step(vec3(.62),c));vec2 v=u-.5;c*=1.-dot(v,v)*(.35+night*.75);c=mix(c,vec3(.55,.02,.02),hurt*dot(v,v)*2.4);
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy+time)-.5)/200.;}`)
  }
  pool(n, soft) { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: soft ? 'varying vec2 u;varying vec3 c;void main(){float d=1.-dot(u,u);if(d<0.)discard;gl_FragColor=vec4(c*d*d,1.);}' : 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' }), n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; m.n = 0; m.max = n; this.gs.add(m); return m }
  put(m, x, y, z, sx, sz, r, g, b, rot = 0) { if (m.n >= m.max) return; const c = Math.cos(rot), s = Math.sin(rot), e = m.instanceMatrix.array, o = m.n * 16; e[o] = c * sx; e[o + 1] = 0; e[o + 2] = s * sx; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = -s * sz; e[o + 9] = 0; e[o + 10] = c * sz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1; m.instanceColor.array.set([r, g, b], m.n * 3); m.n++ }
  begin() { this.n = 0; this.soft.n = this.sq.n = 0 }
  /** a light: ground position, height, reach, colour (linear, may exceed 1), falloff, optional cone [dirx, dirz, cos of half angle] */
  light(x, z, y, r, cr, cg, cb, fall = .05, dx = 0, dz = 0, cone = 0) { if (this.n >= MAXL) return; const c = this.cam.position, R = c.y * TAN; if (Math.abs(z - c.z) > R + r + 2 || Math.abs(x - c.x) > R * this.cam.aspect + r + 2) return; const i = this.n++; this.a.iP.set([x, z, y, r], i * 4); this.a.iC.set([cr, cg, cb, fall], i * 4); this.a.iD.set([dx, dz, cone], i * 3) }
  size(w, h) { this.w = w; this.h = h; this.gl.setSize(w, h, false); this.A.setSize(w, h); this.C.setSize(w, h); this.L.setSize(w >> 1, h >> 1); this.B.forEach((b, i) => b.setSize(Math.max(8, w >> (i < 2 ? 2 : 4)), Math.max(8, h >> (i < 2 ? 2 : 4)))); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  pass(mat, target) { this.fs.material = mat; this.gl.setRenderTarget(target); this.gl.render(this.fs, this.ortho) }
  draw(scene) {
    const g = this.gl, U = this.u, c = this.cam; c.updateMatrixWorld(); this.lu.cam.value.copy(c.position); this.lu.asp.value = U.asp.value = c.aspect; this.lu.res.value.set(this.L.width, this.L.height); U.night.value = this.night; U.time.value = this.time; U.hurt.value = this.hurt; U.wet.value = this.night
    g.setRenderTarget(this.A); g.setClearColor(0x000000, 1); g.clear(); g.render(scene, c)
    this.lg.instanceCount = this.n; for (const k in this.a) this.lg.attributes[k].needsUpdate = true; g.setRenderTarget(this.L); g.clear(); if (this.n) g.render(this.ls, c)
    this.pass(this.mC, this.C); for (const m of [this.soft, this.sq]) { m.count = m.n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true } g.setRenderTarget(this.C); g.render(this.gs, c)
    const B = this.B, blur = (a, b, k) => { for (let i = 0; i < k; i++) { U.src.value = a.texture; U.dir.value.set(1 / a.width, 0); this.pass(this.mB, b); U.src.value = b.texture; U.dir.value.set(0, 1 / a.height); this.pass(this.mB, a) } }
    U.first.value = 1; U.src.value = this.C.texture; this.tmp ||= 0; U.tB.value = null; U.tB2.value = null; this.pass(this.mD, B[1]); blur(B[1], B[0], 1); U.first.value = 0; U.src.value = B[1].texture; this.pass(this.mD, B[3]); blur(B[3], B[2], 2); U.tB.value = B[1].texture; U.tB2.value = B[3].texture; U.src.value = null; this.pass(this.mF, null)
  }
}
