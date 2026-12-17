import {createProgress} from './progress';

import {stages,type Stage} from '../sim/stages';
export {stages};
const flags={1:'tower-defence.unlocked.2',2:'tower-defence.cleared.2',3:'tower-defence.cleared.3',4:'tower-defence.cleared.4',5:'tower-defence.cleared.5',6:'tower-defence.cleared.6',7:'tower-defence.cleared.7',8:'tower-defence.cleared.8'};
const prefix='tower-defence.profile.';
const last=prefix+'selected';
export type Profile={id:string;name:string};

export function profiles(storage:Storage){
  const all:Profile[]=[];
  // Keep the original save in place. New commanders have independent keys.
  if(storage.getItem('tower-defence.upgrades.v1') || stages.some(n=>storage.getItem(flags[n])==='1'))
    all.push({id:'legacy',name:'Commander 01'});
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i)!;
    if(key.startsWith(prefix) && key.endsWith('.name')){
      const name=storage.getItem(key);
      if(name) all.push({id:key.slice(prefix.length,-5),name});
    }
  }
  function create(name:string){
    name=name.trim().normalize();
    if(!name || all.some(p=>p.name.toLowerCase()===name.toLowerCase())) return;
    const profile={id:crypto.getRandomValues(new Uint32Array(4)).join('-'),name};
    storage.setItem(prefix+profile.id+'.name',name);
    all.push(profile);
    return profile;
  }
  return {all,create,selected:all.find(p=>p.id===storage.getItem(last))??all[0],
    select:(p:Profile)=>storage.setItem(last,p.id)};
}

export function profileSave(id:string,storage=()=>localStorage){
  const scope=id==='legacy'?'':prefix+id+'.';
  const progress=createProgress(()=>({
    getItem:key=>storage().getItem(scope+key),
    setItem:(key,value)=>storage().setItem(scope+key,value)
  }));
  const cleared=new Set<Stage>();
  for(const n of stages){
    try{if(progress.best(n)||storage().getItem(scope+flags[n])==='1') cleared.add(n);}catch{/* session only */}
  }
  // Local testing grants access without recording victories or awarding stars.
  const testKey=scope+'tower-defence.test-maps';
  let testMaps=false;
  if(import.meta.env.DEV){
    try{testMaps=storage().getItem(testKey)==='1';}catch{/* session only */}
  }
  return {progress,cleared,
    get testMaps(){return testMaps;},
    available(stage:Stage){return stage===1 || testMaps || cleared.has(stages[stage-2]);},
    setTestMaps(enabled:boolean){
      if(!import.meta.env.DEV) return;
      testMaps=enabled;
      if(enabled) storage().setItem(testKey,'1');
      else storage().removeItem(testKey);
    },
    clear(stage:Stage){
      cleared.add(stage);
      try{storage().setItem(scope+flags[stage],'1');}catch{/* session only */}
    }
  };
}
