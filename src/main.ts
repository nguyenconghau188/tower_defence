import './style.css';
import {showProfiles} from './ui/profiles';
import {createMusic} from './ui/music';

const music=createMusic();
const params=new URLSearchParams(location.search);
let dispose:(()=>void)|undefined;
const load=()=>import('./launch');
if(import.meta.env.DEV && (params.get('boss')==='1'||params.has('cp16'))){
  void load().then(m=>{dispose=m.launch({id:'legacy',name:'Preview'},music);});
}else{
  showProfiles(load,stop=>{dispose=stop;},music);
}
if(import.meta.hot) import.meta.hot.dispose(()=>{dispose?.();music.dispose();});
