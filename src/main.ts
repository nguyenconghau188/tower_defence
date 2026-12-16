import './style.css';
import {showProfiles} from './ui/profiles';

const params=new URLSearchParams(location.search);
let dispose:(()=>void)|undefined;
const load=()=>import('./launch');
if(import.meta.env.DEV && (params.get('boss')==='1'||params.has('cp16'))){
  void load().then(m=>{dispose=m.launch({id:'legacy',name:'Preview'});});
}else{
  showProfiles(load,stop=>{dispose=stop;});
}
if(import.meta.hot) import.meta.hot.dispose(()=>dispose?.());
