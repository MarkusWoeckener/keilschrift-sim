import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Helles und dunkles Erscheinungsbild im Browser (#23): Schalter auf allen Seiten, Wahl gemerkt und seitenübergreifend,
// ohne Wahl Systemeinstellung, gesperrter Speicher, Kontraste nach WCAG AA, Tafel und 3D-Szene unverändert.
// Läuft mit node web/pruefen.mjs --erscheinungsbild.
const pages=['web/index.html?uebung=haustiere','web/index.html#n5147','web/keilpaare.html','web/haustiere/Auswertung.html','gruppe/Vergleich.html','vergleich/Vergleich.html'];

// Sichtbarer Text gegen seinen tatsächlichen Hintergrund. Deaktivierte Bedienelemente sind nach WCAG ausgenommen.
const contrastScan=`(()=>{
  const parse=c=>{const m=c.match(/[\\d.]+/g);return m?m.map(Number):[0,0,0,0];};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
  const over=(top,bottom)=>{const a=top[3]??1;return [0,1,2].map(i=>top[i]*a+bottom[i]*(1-a));};
  function background(el){
    const layers=[];
    for(let node=el;node;node=node.parentElement){
      const cs=getComputedStyle(node),c=parse(cs.backgroundColor);
      if(cs.backgroundImage!=='none'||['IMG','CANVAS','VIDEO'].includes(node.tagName))return null;
      if((c[3]??1)>0)layers.push(c);
      if((c[3]??1)>=1)break;
    }
    let base=parse(getComputedStyle(document.documentElement).backgroundColor);
    if(!layers.length||(layers.at(-1)[3]??1)<1)layers.push((base[3]??1)>0?base:[255,255,255,1]);
    return layers.reverse().reduce((acc,c)=>over(c,acc));
  }
  const failures=[];let checked=0;
  for(const el of document.querySelectorAll('body *')){
    if(el.closest('svg,canvas,[hidden],[aria-hidden=true]'))continue;
    const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    if(!own)continue;
    const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
    if(el.closest(':disabled,a:not([href])')&&el.closest(':disabled'))continue;
    if(el.closest(':disabled'))continue;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden')continue;
    const bg=background(el);if(!bg)continue;
    const fg=over(parse(cs.color),bg),l1=lum(fg),l2=lum(bg);
    const ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05),size=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700;
    const need=size>=24||(size>=18.66&&bold)?3:4.5;checked++;
    if(ratio<need)failures.push(el.tagName+(el.id?'#'+el.id:'')+' "'+el.textContent.trim().slice(0,30)+'" '+ratio.toFixed(2));
  }
  return {checked,failures};
})()`;

export async function checkThemes({call,evaluate,root}){
  const url=page=>pathToFileURL(path.join(root,'..',page.split(/[?#]/)[0])).href+(page.match(/[?#].*/)?.[0]??'');
  const open=async page=>{await call('Page.navigate',{url:url(page)});
    for(let i=0;i<60&&!(await evaluate('document.readyState==="complete"&&!!window.erscheinungsbild'));i++)await new Promise(r=>setTimeout(r,100));
    await new Promise(r=>setTimeout(r,300));};
  const theme=()=>evaluate('document.documentElement.dataset.theme');
  const system=value=>call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value}]});
  await open(pages[0]);await evaluate("localStorage.removeItem('erscheinungsbild-v1')");

  // Ohne gespeicherte Wahl folgt jede Seite der Systemeinstellung.
  for(const value of ['light','dark']){
    await system(value);
    for(const page of pages){await open(page);assert.equal(await theme(),value,page+' folgt der Systemeinstellung '+value);}
  }
  await system('light');

  // Jede Seite: Schalter sichtbar, per Tastatur bedienbar, beide Modi lesbar, Tafel und 3D-Szene unverändert.
  const report={};
  for(const page of pages){
    await open(page);
    const looks={};
    for(const mode of ['light','dark']){
      if(await theme()!==mode){
        await evaluate("document.querySelector('[data-theme-toggle]').focus()");
        assert(await evaluate("document.activeElement.matches('[data-theme-toggle]')"),page+': Schalter fokussierbar');
        for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})});
      }
      assert.equal(await theme(),mode,page+': Schalter wechselt per Tastatur');
      assert.equal(await evaluate("document.querySelector('[data-theme-toggle]').getAttribute('aria-pressed')"),String(mode==='dark'));
      assert(await evaluate("(()=>{const r=document.querySelector('[data-theme-toggle]').getBoundingClientRect();return r.width>0&&r.height>0})()"),page+': Schalter sichtbar');
      const {checked,failures}=await evaluate(contrastScan);
      assert.deepEqual(failures,[],page+' '+mode+': Kontrast unter WCAG AA');
      report[page+' '+mode]=checked;
      looks[mode]=await evaluate(`JSON.stringify({stage:document.querySelector('#stage')&&getComputedStyle(document.querySelector('#stage')).backgroundColor,
        scene:typeof board!=='undefined'&&board?.renderer?board.renderer.getClearColor(new THREE.Color()).getHexString()+'/'+(typeof THREE!=='undefined'&&board.camera?1:0):null,
        canvases:[...document.querySelectorAll('canvas')].map(c=>getComputedStyle(c).backgroundColor),
        images:[...document.querySelectorAll('img')].map(i=>getComputedStyle(i).filter+getComputedStyle(i).opacity)})`);
    }
    assert.equal(looks.light,looks.dark,page+': Tafel, Szene und Bilder bleiben unverändert');
  }

  // Die Wahl gilt nach Neuladen und auf allen anderen Seiten, auch gegen die Systemeinstellung.
  await open(pages[2]);
  if(await theme()!=='dark')await evaluate("document.querySelector('[data-theme-toggle]').click()");
  assert.equal(await evaluate("localStorage.getItem('erscheinungsbild-v1')"),'dunkel');
  for(const page of pages){await open(page);assert.equal(await theme(),'dark',page+' übernimmt die gespeicherte Wahl');}
  await call('Page.reload');await new Promise(r=>setTimeout(r,500));assert.equal(await theme(),'dark');
  await evaluate("document.querySelector('[data-theme-toggle]').click()");
  await open(pages[4]);assert.equal(await theme(),'light');
  await system('dark');await open(pages[3]);assert.equal(await theme(),'light','Gespeicherte Wahl geht vor Systemeinstellung');
  await system('light');
  await evaluate("localStorage.removeItem('erscheinungsbild-v1')");

  // Gesperrter Speicher: der Schalter wirkt für die Sitzung der Seite.
  const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('gesperrt','SecurityError')}})"});
  await open(pages[2]);
  assert.equal(await theme(),'light');
  await evaluate("document.querySelector('[data-theme-toggle]').click()");
  assert.equal(await theme(),'dark','Schalter wirkt bei gesperrtem Speicher');
  await evaluate("document.querySelector('[data-theme-toggle]').click()");
  assert.equal(await theme(),'light');
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  console.log('Erscheinungsbild: '+pages.length+' Seiten in beiden Modi, Textelemente geprüft: '+JSON.stringify(report));
}
