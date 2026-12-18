import {CreateGround} from '@babylonjs/core/Meshes/Builders/groundBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';

export const finish={
  rubber:'#10141d', graphite:'#354358', steel:'#8296ad',
  silver:'#c2d2e3', edge:'#e8f3ff', red:'#ef2539', crimson:'#981329',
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
      varying vec3 local;
      varying vec3 n;
      void main(){
        gl_Position=worldViewProjection*vec4(position,1.);
        n=mat3(worldView)*normal;
        local=position;
        tint=color.rgb;
      }`,
    fragmentSource:`
      precision highp float;
      varying vec3 tint;
      varying vec3 local;
      varying vec3 n;
      void main(){
        vec3 N=normalize(n);
        vec3 R=reflect(vec3(0.,0.,1.),N);
        float light=max(0.,dot(N,normalize(vec3(-.55,.72,-.51))));
        float chroma=max(max(tint.r,tint.g),tint.b)-min(min(tint.r,tint.g),tint.b);
        float metal=(1.-smoothstep(.17,.32,chroma))*smoothstep(.08,.32,tint.g);
        float glass=smoothstep(.32,.61,chroma)*smoothstep(.52,.88,max(tint.g,tint.b));
        float rim=pow(1.-min(1.,abs(N.z)),3.);
        // Broad cool skylight and narrow warm bounce across the curved armour.
        float sweep=dot(R,vec3(.31,.90,-.24))+.32*local.x+.18*local.z;
        float strip=1.-smoothstep(.02,.22,abs(sweep-.64));
        float bounce=1.-smoothstep(.02,.15,abs(sweep+.59));
        float shade=smoothstep(-.28,.58,local.y+.19*local.z);
        vec3 sky=mix(vec3(.46,.60,.82),vec3(1.,.99,.94),smoothstep(-.68,.36,R.y));
        vec3 base=tint*(.47+.60*light)*mix(.77,1.04,shade);
        vec3 alloy=tint*sky*(.63+.38*light+.19*shade);
        vec3 spec=vec3(.84,.96,1.)*(.33*strip+.26*rim)+vec3(1.,.76,.54)*bounce*.15;
        vec3 rgb=mix(base,alloy,metal)+spec*(.12+.88*metal);
        rgb=max(rgb,tint*smoothstep(.29,.7,chroma)*.86);
        gl_FragColor=vec4(mix(rgb,tint*1.10+vec3(.05+.25*strip),glass),1.);
      }`
  },{attributes:['position','normal','color'],uniforms:['worldViewProjection','worldView']});
}

// A soft contact shadow anchors the model against transparent gallery backgrounds.
// Combat already has terrain shadows in groundLight.
export function studioShadow(scene:Scene){
  const plane=CreateGround('studio-shadow',{width:2,height:2},scene);
  const shade=new ShaderMaterial('studio-shadow',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec2 point;
      void main(){
        point=position.xz;
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,
    fragmentSource:`
      precision highp float;
      varying vec2 point;
      void main(){
        float d=length(point);
        float opacity=.76*(1.-smoothstep(.28,.88,d));
        gl_FragColor=vec4(.008,.019,.046,opacity);
      }`
  },{attributes:['position'],uniforms:['worldViewProjection'],needAlphaBlending:true});
  plane.material=shade;
  plane.isPickable=false;
  return plane;
}
