// Einzeldatei in einer Vorschau (Chat, Mail, Dateiablage): Dort steht sie in einem abgeschotteten Rahmen. Neuladen mit
// ?teil=… führt dann ins Leere, und der Browser-Speicher ist meist gesperrt. Diese Funktion steht als erstes Skript im
// Kopf der fertigen Datei. Als eigene Seite geöffnet (Doppelklick, Server) tut sie nichts. In einer Vorschau öffnet sie
// jeden Teil in einem inneren Rahmen, der eine Kopie der Datei enthält, und hält Gemerktes nur im Arbeitsspeicher.
//
// window.teilRahmen gibt es nur im inneren Rahmen: {adresse, speicher} von der äußeren Seite.
// Nachrichten nach außen: {teil:'bereit'}, {teil:'oeffnen',ziel} und {teil:'merken',eintraege}.
export function einbettung(){
  const innen=window.teilRahmen;
  if(!innen&&window===window.top&&/^(file|https?):$/.test(location.protocol))return;
  const nachAussen=nachricht=>parent.postMessage(nachricht,'*');

  // Gesperrter Speicher: Ersatz im Arbeitsspeicher, damit etwa der Satzbaukasten einen Text an die Schreib-App übergeben kann.
  let gemerkt=null;
  try{localStorage.getItem('');}
  catch{
    gemerkt=new Map(innen?innen.speicher:[]);
    const melden=()=>{if(innen)nachAussen({teil:'merken',eintraege:[...gemerkt]});};
    const ersatz={getItem:k=>gemerkt.get(String(k))??null,setItem(k,v){gemerkt.set(String(k),String(v));melden();},
      removeItem(k){gemerkt.delete(String(k));melden();},clear(){gemerkt.clear();melden();},
      key:i=>[...gemerkt.keys()][i]??null,get length(){return gemerkt.size;}};
    Object.defineProperty(window,'localStorage',{value:ersatz,configurable:true});
    // Ohne Browser-Speicher gibt es keinen zweiten Tab, der dieselbe Tafel ändern könnte.
    Object.defineProperty(navigator,'locks',{value:{request:async(name,optionen,arbeit)=>arbeit()},configurable:true});
  }
  // In einem Rahmen ohne eigene Adresse wirft replaceState. Die Adresse ist dort ohnehin unsichtbar.
  const ersetzen=history.replaceState.bind(history);
  history.replaceState=(...werte)=>{try{ersetzen(...werte);}catch{}};

  // Adresse des gezeigten Teils: im inneren Rahmen die gewünschte, sonst die echte.
  if(innen){const u=new URL(innen.adresse,'https://datei.invalid/');window.seitenAdresse={search:u.search,hash:u.hash};}

  let quelle='',rahmen=null,tafel=null,frist=0;
  function schliessen(){
    clearTimeout(frist);rahmen?.remove();tafel?.remove();rahmen=tafel=null;
    for(const e of document.body.children)e.inert=false;
    document.documentElement.style.overflow='';
  }
  function oeffnen(ziel){
    if(innen){nachAussen({teil:'oeffnen',ziel});return;}
    schliessen();
    // Die äußere Seite ist die Startseite: Zurück heißt, den Rahmen zu schließen und „Zuletzt“ neu zu lesen.
    if(ziel==='?teil=start'&&document.getElementById('wahl')){dispatchEvent(new StorageEvent('storage'));return;}
    // Die verdeckte Seite lebt weiter. Wie beim Verlassen gibt sie ihre Tafel frei, sonst wartet der Rahmen auf die Schreibsperre.
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    for(const e of document.body.children)e.inert=true;
    document.documentElement.style.overflow='hidden';
    tafel=document.createElement('div');tafel.setAttribute('role','status');tafel.textContent='Wird geöffnet …';
    tafel.style.cssText='position:fixed;inset:0;z-index:9998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:2rem;text-align:center;font-size:1.3rem;background:Canvas;color:CanvasText';
    rahmen=document.createElement('iframe');rahmen.title='Keilschrift';rahmen.allow='fullscreen; clipboard-write';
    rahmen.style.cssText='position:fixed;inset:0;z-index:9999;width:100%;height:100%;border:0;visibility:hidden';
    const start=JSON.stringify({adresse:ziel,speicher:gemerkt?[...gemerkt]:[]}).replace(/</g,'\\u003c');
    rahmen.srcdoc='<!doctype html><html lang="de"><head><meta charset="utf-8"><script>window.teilRahmen='+start+';</'+'script>'+quelle;
    document.body.append(tafel,rahmen);
    frist=setTimeout(()=>{
      rahmen.remove();
      tafel.textContent='Diese Vorschau kann den Teil nicht öffnen. Bitte die Datei herunterladen und mit Doppelklick in Edge oder Chrome öffnen.';
      const zurueck=document.createElement('button');zurueck.textContent='◀ Zurück';zurueck.onclick=()=>{schliessen();dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));};tafel.append(zurueck);zurueck.focus();
    },20000);
  }
  if(!innen)addEventListener('message',e=>{
    if(!rahmen||e.source!==rahmen.contentWindow||!e.data)return;
    if(e.data.teil==='bereit'){clearTimeout(frist);rahmen.style.visibility='';tafel.remove();rahmen.focus();}
    else if(e.data.teil==='merken'&&gemerkt){gemerkt.clear();for(const [k,v] of e.data.eintraege)gemerkt.set(k,v);}
    else if(e.data.teil==='oeffnen')oeffnen(e.data.ziel);
  });
  // Nach den Klickbehandlungen der Seite: Sie dürfen den Wechsel anhalten (preventDefault).
  addEventListener('click',e=>{
    const link=e.target.closest?.('a[href]'),ziel=link?.getAttribute('href');
    if(!link||e.defaultPrevented)return;
    if(ziel.startsWith('?teil=')){e.preventDefault();oeffnen(ziel);}
    // Fremde Seiten nie in den Rahmen laden, dort käme man nicht zurück.
    else if(/^https?:/.test(ziel)){link.target='_blank';link.rel='noopener';}
  });
  window.seiteOeffnen=oeffnen;
  // Vom Ladeskript aufgerufen, bevor und nachdem es die Seite einsetzt.
  window.teilLaden={
    // Nur die eigenen Teile kopieren: Die Vorschau kann eigene Skripte in die Seite gesetzt haben.
    vorher(){
      if(innen)return;
      const teile=[...document.querySelectorAll('[data-fest]')],text=liste=>liste.map(e=>e.outerHTML).join('\n');
      const mitte=teile.findIndex(e=>e.localName==='template');
      quelle=text(teile.slice(0,mitte))+'</head><body>'+text(teile.slice(mitte))+'</body></html>';
    },
    nachher(){
      if(innen){nachAussen({teil:'bereit'});return;}
      const hinweis=document.querySelector('.start .hinweis');
      if(hinweis)hinweis.textContent=(gemerkt?'Das ist nur eine Vorschau: Tafeln und Texte gehen beim Schließen verloren. ':'Das ist nur eine Vorschau. ')+
        'Dateien öffnen, speichern und drucken kann hier gesperrt sein. Zum richtigen Arbeiten die Datei herunterladen und mit Doppelklick in Edge oder Chrome öffnen.';
    }
  };
}
