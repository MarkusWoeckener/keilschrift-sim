'use strict';
// Schreibverlauf, Schreibrecht und Speicherzustand je Tafel.
// Jede Tafel merkt sich den zuletzt gelesenen oder geschriebenen Stand im Speicher (base).
// Liegen eigene Änderungen nur in der Sitzung vor, werden sie bei der nächsten Übernahme
// gespeichert, solange kein anderer Tab den gespeicherten Stand inzwischen geändert hat.
// neu() liefert den Verlauf einer unbenutzten Tafel, erneuern(journal) hebt Verläufe früherer Fassungen auf den heutigen Stand.
function boardStorage(storage,{neu=()=>({actions:[],cursor:0}),erneuern=journal=>journal}={}){
  const boards=new Map();
  function open(key,validAction){
    let journal=neu(),base,dirty=false,failed=false,blocked=null,editing=false;
    function read(){
      const text=storage.getItem(key);
      if(text===null)return [text,neu()];
      const data=JSON.parse(text);
      if(!data||!Array.isArray(data.actions)||!data.actions.every(action=>validAction(action,data))||!Number.isInteger(data.cursor)||data.cursor<0||data.cursor>data.actions.length)throw Error('Ungültiger Schreibverlauf');
      return [text,erneuern(data)];
    }
    function write(){
      const text=JSON.stringify(journal);
      try{storage.setItem(key,text);base=text;dirty=false;failed=false;}
      catch{dirty=true;failed=true;}
    }
    function save(){
      if(blocked)dirty=true;
      else write();
    }
    function change(apply){
      if(!editing)return false;
      apply();save();return true;
    }
    return {
      get journal(){return journal;},
      get editing(){return editing;},
      // saved, failed (nächster Schritt versucht es erneut), conflict, unreadable oder unlocked.
      get state(){return blocked??(failed?'failed':'saved');},
      get sessionOnly(){return dirty;},
      // Ohne Schreibrecht den gespeicherten Stand anzeigen. Eigene, ungespeicherte Änderungen haben Vorrang.
      refresh(){
        if(dirty||editing)return;
        try{[base,journal]=read();if(blocked==='unreadable')blocked=null;}
        catch{blocked='unreadable';base=undefined;}
      },
      // exclusive: false, wenn der Browser keine Sperre gegen gleichzeitiges Schreiben bietet.
      claim({exclusive=true}={}){
        if(!exclusive){this.refresh();editing=true;blocked='unlocked';return;}
        editing=true;blocked=null;
        let text,data;
        try{[text,data]=read();}
        catch{blocked='unreadable';base=undefined;return;}
        if(!dirty){base=text;journal=data;failed=false;}
        else if(text===JSON.stringify(journal)){base=text;dirty=false;failed=false;}
        else if(text===base)write();
        else blocked='conflict';
      },
      release(){editing=false;},
      add(action){return change(()=>{journal.actions.splice(journal.cursor,Infinity,action);journal.cursor++;});},
      undo(){return journal.cursor>0&&change(()=>journal.cursor--);},
      redo(){return journal.cursor<journal.actions.length&&change(()=>journal.cursor++);},
      setVariants(variants){return change(()=>{journal.variants={...journal.variants,...variants};});},
      // Griffelwinkel je Griffelkennung (#34), wie die Größen.
      setAngles(angles){return change(()=>{journal.winkel={...angles};});},
      // Modellkennung eines Abdrucks nachträglich ändern (Rückfall von MPM auf das Höhenfeld, #34).
      // Nur für genau diese Aktion des aktuellen Verlaufs.
      retag(index,action,model){
        return journal.actions[index]===action&&change(()=>{action[4]=model;});
      },
      // Ganzen Verlauf ersetzen: andere Tafelgröße oder Tafel aus einer Datei.
      replace(next){return change(()=>{journal=next;});},
      describe(){
        const own=dirty?' Eigene Änderungen liegen nur in dieser Sitzung vor.':'';
        if(!editing)return 'Warte auf Schreibzugriff. Ist diese Tafel in einem anderen Tab geöffnet, schließe ihn, um hier weiterzuschreiben.'+own;
        switch(blocked){
          case 'conflict':return 'Ein anderer Tab hat diese Tafel inzwischen geändert. Sein Stand bleibt gespeichert, Neuladen zeigt ihn.'+own;
          case 'unreadable':return 'Lokaler Speicher nicht lesbar. Diese Sitzung bleibt im Arbeitsspeicher.'+own;
          case 'unlocked':return 'Sicherer Schreibzugriff ist im Browser nicht verfügbar. Diese Sitzung bleibt im Arbeitsspeicher.'+own;
        }
        return failed?'Speichern im Browser fehlgeschlagen. Eigene Änderungen liegen nur in dieser Sitzung vor.':'';
      }
    };
  }
  return {
    open(key,validAction){
      if(!boards.has(key))boards.set(key,open(key,validAction));
      return boards.get(key);
    }
  };
}

// Gespeicherte Tafelstände (#34) in IndexedDB: je Tafel die Stände am Cursor und einige Zwischenstände,
// als Int16 in stempel.unit, gekennzeichnet durch die Prüfsumme des Verlaufs bis dorthin (web/tafelrechner.js).
// Der Verlauf im localStorage bleibt die Wahrheit. Fehlt IndexedDB, ist es gesperrt oder schlägt das Schreiben
// fehl, liefert lesen() nichts und schreiben() tut nichts: Die Tafel wird dann aus dem Verlauf neu gerechnet.
function tafelstaende(indexedDB,{warten=3000}={}){
  let db=null;
  const name='keilschrift-tafelstaende',store='staende';
  function oeffnen(){
    if(!db)db=new Promise((ok,nein)=>{
      const r=indexedDB().open(name,1);
      r.onupgradeneeded=()=>{r.result.createObjectStore(store,{keyPath:'id'}).createIndex('tafel','tafel');};
      r.onsuccess=()=>ok(r.result);r.onerror=()=>nein(r.error);r.onblocked=()=>nein(Error('IndexedDB blockiert'));
      setTimeout(()=>nein(Error('IndexedDB antwortet nicht')),warten);
    });
    return db;
  }
  const fertig=tx=>new Promise((ok,nein)=>{tx.oncomplete=ok;tx.onerror=tx.onabort=()=>nein(tx.error);});
  return {
    async lesen(tafel){
      try{
        const d=await oeffnen(),tx=d.transaction(store,'readonly');
        const r=tx.objectStore(store).index('tafel').getAll(tafel);
        const liste=await new Promise((ok,nein)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>nein(r.error);});
        return liste.map(e=>({kennung:e.kennung,daten:e.daten}));
      }catch{return [];}
    },
    async schreiben(tafel,eintraege,weg){
      try{
        const d=await oeffnen(),tx=d.transaction(store,'readwrite'),s=tx.objectStore(store);
        for(const {kennung,daten} of eintraege)s.put({id:tafel+'|'+kennung,tafel,kennung,daten});
        for(const kennung of weg)s.delete(tafel+'|'+kennung);
        await fertig(tx);return true;
      }catch{return false;}
    }
  };
}
