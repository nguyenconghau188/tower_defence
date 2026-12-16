import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';

export const finish={
  rubber:'#10141d', graphite:'#303844', steel:'#788699',
  silver:'#b8c3cf', edge:'#e1ebf5', red:'#e51b30', crimson:'#981329',
  sensor:'#69eeff'
} as const;

// Vertex colours are baked when the tower is built, so levels can share one material.
const standard={paint:finish.red,shade:finish.crimson,lamp:'#ff6553'};
const elite={paint:'#ff8614',shade:'#cf5008',lamp:'#ffca54'};
export const towerTrim=(level:number)=>level===4?elite:standard;

// Orthographic game and gallery cameras share the same studio reflections.
// Towers only scale uniformly. Metals, rubber and paint share one draw per part.
export function towerFinish(scene:Scene){
  return new ShaderMaterial('tower-satin',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec3 normal;
      attribute vec4 color;
      uniform mat4 worldViewProjection;
      uniform mat4 worldView;
      varying vec3 tint;
      varying vec3 n;
      void main(){
        gl_Position=worldViewProjection*vec4(position,1.);
        n=mat3(worldView)*normal;
        tint=color.rgb;
      }`,
    fragmentSource:`
      precision highp float;
      varying vec3 tint;
      varying vec3 n;
      void main(){
        vec3 N=normalize(n);
        vec3 R=reflect(vec3(0.,0.,1.),N);
        float light=clamp(dot(N,normalize(vec3(-.48,.72,-.50))),0.,1.);
        float metal=(1.-smoothstep(.11,.34,abs(tint.b-tint.r)))*smoothstep(.12,.43,tint.g);
        float band=dot(R,normalize(vec3(.31,.92,-.24)));
        float strip=1.-smoothstep(.015,.20,abs(band-.63));
        float rim=pow(max(0.,1.-abs(N.z)),3.);
        vec3 base=tint*(.52+.56*light);
        vec3 sky=mix(vec3(.70,.78,.91),vec3(.97,1.,1.),smoothstep(-.1,.65,R.y));
        vec3 reflected=tint*sky*(.52+.27*light+.21*smoothstep(-.2,.35,R.y));
        vec3 spec=sky*(strip*.27+.23*rim+.065*max(0.,R.y));
        vec3 rgb=mix(base,reflected,metal)+spec*(.08+.92*metal);
        float accent=smoothstep(.20,.56,max(tint.r,tint.b)-min(tint.r,tint.g));
        gl_FragColor=vec4(max(rgb,tint*accent*.91),1.);
      }`
  },{attributes:['position','normal','color'],uniforms:['worldViewProjection','worldView']});
}
