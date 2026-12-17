import type {Material} from '@babylonjs/core/Materials/material';
import {Plates} from './plates';

export function createRocket(name:string,material:Material){
  const p = new Plates(), forward = Math.PI / 2;
  p.drum(0,0,0,.155,.41,'#eefaff',forward);
  p.drum(0,0,.28,.16,.16,'#ff303d',forward,.08);
  p.drum(0,0,.12,.164,.044,'#ff3e37',forward);
  p.drum(0,0,-.205,.18,.115,'#223652',forward,.8);
  for (const side of [-1,1]) {
    p.plate(side*.097,0,-.17,.14,.047,.18,'#ff3838',forward,.24);
    p.plate(0,side*.097,-.17,.045,.18,.14,'#ff3838',forward,.24);
  }
  p.drum(0,0,-.415,.129,.34,'#ff651a',-forward,.04);
  p.drum(0,0,-.30,.148,.13,'#fff7bb',-forward,.58);
  return p.mount(name,null,material);
}
