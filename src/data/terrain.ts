import type {GameConfig} from '../sim/config';
import type {Cell} from '../sim/types';

// Row profiles give the number of missing tiles at the left and right edges.
// Keep these in grid space so the road, picking and the platform share a contour.
export const silhouettes={
  5: [26,[3,1,0,0,3,6,3,1,1,0,0,1,3,6],[6,3,2,1,0,0,1,3,4,2,1,0,0,2]],
  6: [24,[6,3,1,1,0,0,0,0,0,0,1,2,3,5,7,9],[6,4,3,2,1,0,0,0,1,1,2,2,3,5,7,9]],
  7: [25,[8,6,4,2,1,0,1,3,2,1,0,1,3,5,8],[8,5,4,2,1,0,0,1,1,2,4,5,6,8,10]],
  8: [27,[6,3,2,1,0,0,2,1,0,0,0,2,4,6],[10,7,4,2,1,0,0,1,2,3,4,6,8,10]],
  9: [28,[2,1,0,0,0,1,2,2,1,0,1,2,3,4],[9,7,5,3,1,0,1,2,2,3,4,4,5,6]],
  10:[25,[9,6,4,3,2,1,0,0,0,0,1,2,2,2,3,4,6],[4,3,2,1,0,0,1,2,4,5,4,2,0,0,0,1,3]],
  11:[23,[7,3,1,0,0,1,3,5,6,6,5,4,3,2,1,0,0,1],[7,5,3,2,1,0,0,0,0,0,0,1,2,3,5,7,9,11]],
  12:[27,[10,8,5,3,2,1,0,0,1,1,0,0,1,2,4,6],[10,7,4,2,1,0,0,0,1,2,1,0,0,1,3,6]],
  13:[25,[8,5,2,1,1,0,0,0,0,0,1,2,2,1,0,0],[7,4,2,1,0,0,1,2,4,6,5,3,1,0,2,6]],
  14:[26,[1,0,0,0,1,3,5,6,4,2,1,0,0,0,1,1,2],[10,8,6,4,3,2,1,0,0,1,2,3,3,2,1,0,0]],
  15:[30,[8,5,3,2,1,0,0,1,2,0,1,3,3,1,0,1,3,6],[12,9,6,3,1,0,0,1,3,4,3,1,0,0,0,0,1,2]]
} as const;
export type LunarStage=keyof typeof silhouettes;

export function terrain(stage:LunarStage,grid:GameConfig['grid'],anchors:readonly Cell[]=[]):GameConfig['grid']{
  const [width,left,right]=silhouettes[stage];
  const cutouts:Cell[]=[];
  const protectedCells=[...grid.pathCells,...anchors];
  for(let z=0;z<left.length;z++){
    for(let x=0;x<width;x++){
      if(x>=left[z] && x<width-right[z]) continue;
      if(protectedCells.some(p=>Math.abs(p.x-x)+Math.abs(p.z-z)<=1)) continue;
      cutouts.push({x,z});
    }
  }
  const blockedCells=grid.blockedCells.filter(p=>!cutouts.some(c=>c.x===p.x && c.z===p.z));
  return {...grid,width,depth:left.length,blockedCells,cutouts};
}
