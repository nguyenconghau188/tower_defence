import { english } from './english';

import './language.css';
const key='tower-defence.language';
let en=false;
try { en=localStorage.getItem(key)==='en'; } catch { /* session only */ }

// Longest phrases win, so a full message takes precedence over its individual labels.
const phrases=Object.keys(english).sort((a,b)=>b.length-a.length)
  .map(phrase=>phrase.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const pattern=new RegExp(phrases.join('|'),'gu');
export function translate(source:string){
  if(!en) return source;
  return source.replace(pattern,match=>english[match]).replace(/(\d),(\d)(?=%| tiles|×|$)/g,'$1.$2');
}

export function languagePicker(compact=false){
  const picker=document.createElement('select');
  picker.className='language-picker';
  picker.setAttribute('aria-label','Ngôn ngữ / Language');
  picker.innerHTML='<option value="vi">VN</option><option value="en">EN</option>';
  if(compact) picker.classList.add('compact-language');
  picker.value=en?'en':'vi';
  return picker;
}

// Preserve the original HUD strings when switching back mid-match. Only process
// updated nodes during play, including text added by the battle and audio panels.
export function localize(root:HTMLElement,pageTitle='Tháp Phòng Thủ'){
  const saved=new WeakMap<Node,Map<string,{original:string,shown:string}>>();
  const attrs=['title','aria-label','aria-valuetext','alt'];
  function apply(node:Node,field:string,current:string,write:(s:string)=>void){
    const fields=saved.get(node)??new Map();
    const old=fields.get(field);
    const original=old?.shown===current?old.original:current;
    const shown=translate(original);
    if(shown!==original){
      fields.set(field,{original,shown});
      saved.set(node,fields);
    }else fields.delete(field);
    if(current!==shown) write(shown);
  }
  function visit(node:Node){
    if(node instanceof Element && node.closest('[translate=no]') || node.parentElement?.closest('[translate=no]')) return;
    if(node.nodeType===3){
      apply(node,'text',node.nodeValue??'',v=>node.nodeValue=v);
    }else if(node instanceof Element){
      if(node.classList.contains('language-picker')) return;
      for(const name of attrs){
        const value=node.getAttribute(name);
        if(value) apply(node,name,value,v=>node.setAttribute(name,v));
      }
      node.childNodes.forEach(visit);
    }
  }
  const observer=new MutationObserver(records=>{
    for(const item of records){
      if(item.type==='childList') item.addedNodes.forEach(visit);
      else visit(item.target);
    }
  });
  function refresh(){
    observer.disconnect();
    const code=en?'en':'vi';
    document.documentElement.lang=code;
    document.title=translate(pageTitle);
    document.getElementById('game-canvas')?.setAttribute('aria-label',translate('Bản đồ trận đấu'));
    document.getElementById('hud-root')?.setAttribute('aria-label',translate('Giao diện chỉ huy'));
    root.querySelectorAll<HTMLSelectElement>('.language-picker').forEach(p=>{
      p.value=code;
      p.title=en?'Choose language':'Chọn ngôn ngữ';
    });
    visit(root);
    if(en) observer.observe(root,{childList:true,subtree:true,characterData:true,attributeFilter:attrs});
  }
  function change(event:Event){
    const picker=event.target;
    if(!(picker instanceof HTMLSelectElement) || !picker.classList.contains('language-picker')) return;
    en=picker.value==='en';
    try {localStorage.setItem(key,picker.value);} catch { /* session only */ }
    refresh();
  }
  function sync(event:StorageEvent){
    if(event.key!==key && event.key!==null) return;
    en=event.newValue==='en';
    refresh();
  }
  refresh();
  window.addEventListener('storage',sync);
  root.addEventListener('change',change);
  return ()=>{window.removeEventListener('storage',sync);observer.disconnect();root.removeEventListener('change',change);};
}
