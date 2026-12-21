// Run via Vite in a browser. Export once so the profile menu needs no WebGL scene.
import {createGatlingView} from '../view/gatlingView';
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';

export async function monitor(angle=3.89,elevation=3.8) {
  const canvas=document.createElement('canvas');
  const w=848,h=608;
  canvas.width=w;canvas.height=h;
  const engine=new Engine(canvas,false,{alpha:true,preserveDrawingBuffer:true});
  engine.setSize(w,h);
  try {
    const scene=new Scene(engine);
    scene.clearColor=new Color4(0,0,0,0);
    const camera=new FreeCamera('monitor',new Vector3(0,elevation,-10),scene);
    camera.setTarget(new Vector3(0,.56,0));
    camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoTop=.78;camera.orthoBottom=-.78;
    camera.orthoLeft=-.78*w/h;camera.orthoRight=.78*w/h;
    const material=new ShaderMaterial('depth',scene,{
      vertexSource:`precision highp float;
        attribute vec3 position, normal;
        uniform mat4 worldViewProjection,worldView;
        varying vec3 surface;
        void main(){
          vec3 n=normalize(mat3(worldView)*normal);
          surface=vec3(.5+.5*n.xy,((worldView*vec4(position,1.)).z-9.)/4.);
          gl_Position=worldViewProjection*vec4(position,1.);
        }`,
      fragmentSource:`precision highp float;
        varying vec3 surface;
        void main(){ gl_FragColor=vec4(surface,1.); }`
    },{attributes:['position','normal'],uniforms:['worldViewProjection','worldView']});
    const root=new TransformNode('base',scene),modules=new TransformNode('head',scene);
    modules.parent=root;modules.position.y=.65;
    root.rotation.y=angle;
    createGatlingView(scene,1,3,root,modules,material,true);
    await scene.whenReadyAsync();
    scene.render();
    const out=document.createElement('canvas');
    out.width=w;out.height=h;
    const ctx=out.getContext('2d')!;
    ctx.drawImage(canvas,0,0);
    const pixels=ctx.getImageData(0,0,w,h).data;
    const lines=ctx.createImageData(w,h);
    // Only visible contours and creases, no triangle diagonals or hidden edges.
    for(let y=8;y<h-8;y++)for(let x=8;x<w-8;x++){
      const p=4*(x+y*w);
      let alpha=0;
      for(const stride of [4,4*w]){
        if(pixels[p+7*stride+3]!==pixels[p-7*stride+3])alpha=255;
        const a=p+3*stride,b=p-3*stride;
        if(Math.abs(pixels[a+2]-pixels[b+2])>5)alpha=Math.max(alpha,235);
        if(Math.abs(pixels[a]-pixels[b])+Math.abs(pixels[a+1]-pixels[b+1])>102)alpha=Math.max(alpha,162);
      }
      if(alpha)lines.data.set([175,255,229,alpha],p);
    }
    ctx.putImageData(lines,0,0);
    return out.toDataURL();
  } finally {engine.dispose()}
}
