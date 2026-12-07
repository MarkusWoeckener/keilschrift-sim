'use strict';
// Schreibverlauf, Schreibrecht und Speicherzustand je Tafel.
// Jede Tafel merkt sich den zuletzt gelesenen oder geschriebenen Stand im Speicher (base).
// Liegen eigene Änderungen nur in der Sitzung vor, werden sie bei der nächsten Übernahme
// gespeichert, solange kein anderer Tab den gespeicherten Stand inzwischen geändert hat.
function boardStorage(storage){
  const boards=new Map();
  function open(key,validAction){
    let journal={actions:[],cursor:0},base,dirty=false,failed=false,blocked=null,editing=false;
    function read(){
      const text=storage.getItem(key);
      if(text===null)return [text,{actions:[],cursor:0}];
      const data=JSON.parse(text);
      if(!data||!Array.isArray(data.actions)||!data.actions.every(validAction)||!Number.isInteger(data.cursor)||data.cursor<0||data.cursor>data.actions.length)throw Error('Ungültiger Schreibverlauf');
      return [text,data];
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
