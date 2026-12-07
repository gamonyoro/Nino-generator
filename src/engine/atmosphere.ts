// NINOMIYA-RUSH の sky.ts (atmosphere) を移植・拡張 (2026-12-07)。
// シェーダ空ドーム: グラデーション + 手続き雲 + 太陽 + 夜の星。時刻で色が変わる。
import * as THREE from 'three';

export interface SkyRefs { update: (hour: number) => { sunDir: THREE.Vector3; day: number } }

export function createSky(scene: THREE.Scene): SkyRefs {
  const uniforms = {
    topColor: { value: new THREE.Color(0x2e6db4) },
    horizonColor: { value: new THREE.Color(0xcfe4ee) },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(0xffe9b8) },
    cloudColor: { value: new THREE.Color(0xffffff) },
    nightFactor: { value: 0 },
    uTime: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 vWorld; void main(){ vWorld=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 topColor, horizonColor, sunColor, cloudColor, sunDirection;
      uniform float nightFactor, uTime;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 r=normalize(vWorld-cameraPosition);
        float y=max(0.,r.y);
        vec3 col=mix(horizonColor,topColor,smoothstep(0.,.55,y));
        vec2 uv=r.xz/(y+.22)*2.7 + uTime*.004;
        float f=noise(uv)*.56+noise(uv*2.1)*.27+noise(uv*4.4)*.12+noise(uv*9.7)*.05;
        float cloud=smoothstep(.48,.72,f)*smoothstep(.015,.18,y)*(1.-nightFactor*.85);
        float s=max(0.,dot(r,sunDirection));
        col=mix(col,cloudColor+pow(s,8.)*.18,cloud*.8);
        col+=sunColor*pow(s,18.)*.35;
        col+=sunColor*smoothstep(.9993,.99985,s)*1.4;
        // 星
        if(nightFactor>0.02){
          vec2 sp=floor(r.xz/max(.001,(1.-abs(r.y)))*90.);
          float st=step(.997,hash(sp))*nightFactor*smoothstep(.05,.3,y);
          col+=vec3(st*(.6+.4*sin(uTime*2.+hash(sp+.7)*40.)));
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1; scene.add(sky);

  const DAY = { top: new THREE.Color(0x2e6db4), hor: new THREE.Color(0xcfe4ee), sun: new THREE.Color(0xffe9b8), cloud: new THREE.Color(0xffffff) };
  const DUSK = { top: new THREE.Color(0x35507e), hor: new THREE.Color(0xf2a65e), sun: new THREE.Color(0xff9a3c), cloud: new THREE.Color(0xf7c489) };
  const NIGHT = { top: new THREE.Color(0x060d1f), hor: new THREE.Color(0x16233d), sun: new THREE.Color(0xbcd2ff), cloud: new THREE.Color(0x2a3648) };
  const tmp = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), cloud: new THREE.Color() };
  function palette(h: number) {
    // 6-17時:昼 / 17-19:夕 / 19-5:夜 / 5-6:夜明け
    if (h >= 6 && h < 17) return { a: DAY, b: DAY, t: 0, night: 0 };
    if (h >= 17 && h < 19) return { a: DAY, b: DUSK, t: (h - 17) / 2, night: 0 };
    if (h >= 19 && h < 21) return { a: DUSK, b: NIGHT, t: (h - 19) / 2, night: (h - 19) / 2 };
    if (h >= 21 || h < 4) return { a: NIGHT, b: NIGHT, t: 0, night: 1 };
    if (h >= 4 && h < 5) return { a: NIGHT, b: NIGHT, t: 0, night: 1 };
    return { a: NIGHT, b: DAY, t: (h - 5), night: 1 - (h - 5) };
  }
  function update(hour: number) {
    const ang = ((hour - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(ang) * 0.8, Math.sin(ang), 0.35).normalize();
    if (sunDir.y < -0.12) sunDir.y = -0.12; // 月として扱う下限
    uniforms.sunDirection.value.copy(sunDir);
    uniforms.uTime.value = performance.now() * 0.001;
    const p = palette(hour);
    tmp.top.lerpColors(p.a.top, p.b.top, p.t); tmp.hor.lerpColors(p.a.hor, p.b.hor, p.t);
    tmp.sun.lerpColors(p.a.sun, p.b.sun, p.t); tmp.cloud.lerpColors(p.a.cloud, p.b.cloud, p.t);
    uniforms.topColor.value.copy(tmp.top); uniforms.horizonColor.value.copy(tmp.hor);
    uniforms.sunColor.value.copy(tmp.sun); uniforms.cloudColor.value.copy(tmp.cloud);
    uniforms.nightFactor.value = p.night;
    const day = THREE.MathUtils.clamp(Math.sin(ang) * 1.4, 0, 1);
    return { sunDir, day };
  }
  return { update };
}
