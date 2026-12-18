import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';

// Flat facets and a narrow upper bevel catch the light at the game's camera angle.
// Build directly into one buffer per moving assembly instead of one mesh per detail.
export class Plates {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  private face(points: Vector3[], color: Color3, light: number) {
    const start = this.positions.length / 3;
    const normal = Vector3.Cross(points[1].subtract(points[0]),points[2].subtract(points[0])).normalize();
    for (const p of points) {
      this.positions.push(p.x,p.y,p.z);
      this.normals.push(normal.x,normal.y,normal.z);
      this.colors.push(color.r*light,color.g*light,color.b*light,1);
    }
    for (let i=2;i<points.length;i++) this.indices.push(start,start+i,start+i-1);
  }

  private solid(x:number,y:number,z:number, h:number, profile:number[][], hex:string, tilt:number, taper:number, bevel:number, sideways=false) {
    const color = Color3.FromHexString(hex);
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const ring = (v:number, scale:number) => profile.map(([u,w]) =>
      sideways ? new Vector3(x+v,y-u*scale,z+w*scale) :
      new Vector3(x+u*scale, y+v*c-w*scale*s, z+v*s+w*scale*c));
    const bottom = ring(-h/2,1);
    const mid = ring(h/2-bevel,taper);
    const top = bevel ? ring(h/2,taper*.85) : mid;
    this.face(bottom,color,.55);
    for (let i=0;i<bottom.length;i++) {
      const j=(i+1)%bottom.length;
      this.face([bottom[i],mid[i],mid[j],bottom[j]],color,.87);
      if (bevel) this.face([mid[i],top[i],top[j],mid[j]],color,1.18);
    }
    this.face([...top].reverse(),color,1);
  }

  panel(y:number,h:number,outline:number[][],hex:string,taper=1) {
    this.solid(0,y,0,h,outline,hex,0,taper,Math.min(.045,h*.24));
  }

  plate(x:number,y:number,z:number,w:number,h:number,d:number,hex:string,tilt=0,taper=1) {
    const a=w/2,b=d/2,k=Math.min(a,b)*.38;
    this.solid(x,y,z,h,[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]],
      hex,tilt,taper,Math.min(h*.23,k*.6));
  }

  drum(x:number,y:number,z:number,d:number,h:number,hex:string,tilt=0,taper=1,n=10,sideways=false) {
    const shape=Array.from({length:n},(_,i)=>{
      const a=Math.PI*2*i/n;
      return [Math.cos(a)*d/2,Math.sin(a)*d/2];
    });
    this.solid(x,y,z,h,shape,hex,tilt,taper,n>=8?Math.min(h*.18,d*.055):0,sideways);
  }

  wheel(x:number,y:number,z:number,diameter:number,width:number,hex:string){
    this.drum(x,y,z,diameter,width,hex,0,1,12,true);
  }

  mount(name:string,parent:TransformNode | null,material:Material) {
    const mesh=new Mesh(name,material.getScene());
    const data=new VertexData();
    data.positions=this.positions;
    data.indices=this.indices;
    data.colors=this.colors;
    data.normals=this.normals;
    data.applyToMesh(mesh);
    mesh.parent=parent;
    mesh.material=material;
    mesh.isPickable=false;
    return mesh;
  }
}
