'use strict';
// Startseite: nennt zu jedem Einstieg, was dort zuletzt offen war, und teilt die Einstellung „Große Bedienung“.
// Liest nur, was die anderen Seiten im Browser gemerkt haben.
(()=>{
  const byId=id=>document.getElementById(id),ansicht='ansicht-v1';
  function lesen(key){try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'?v:{};}catch{return {};}}
  function zuletzt(id,text){byId(id).querySelector('.zuletzt').textContent=text||'';}
  const kurz=t=>t.length>70?t.slice(0,69)+'…':t;
  const textName=t=>typeof t==='string'?(t.match(/^&\S+[ \t]*=[ \t]*(.+)$/m)||[])[1]?.trim():'';

  function zeigen(){
    const n=(lesen('einstieg-v1').geschafft||[]).length;
    zuletzt('wahlLernen',n?n+(n===1?' Schritt':' Schritte')+' von 6 geschafft':'');
    const vorlage=lesen('letzte-vorlage-v1').vorlage;
    const name=vorlage==='atf'?textName(lesen('atf-vorlage-v1').text):{haustiere:'Haustiere',n5147:'Keilgruppe N5147'}[vorlage];
    zuletzt('wahlSchreiben',name&&'Zuletzt: '+kurz(name));
    const satz=lesen('satzbaukasten-v1'),saetze=satz.saetze||[satz.satz];
    zuletzt('wahlSatz',typeof saetze[0]==='string'&&'Zuletzt: '+kurz(saetze[satz.aktiv]||saetze[0]));
    const editor=lesen('atf-editor-v1'),text=editor.name||textName(editor.text);
    zuletzt('wahlEditor',text&&'Zuletzt: '+kurz(text)+(editor.geaendert?' · noch nicht als Datei gespeichert':''));
    const gross=lesen(ansicht).gross===true;
    document.documentElement.classList.toggle('gross',gross);byId('bigUi').setAttribute('aria-pressed',gross);
  }
  byId('bigUi').onclick=()=>{
    const an=byId('bigUi').getAttribute('aria-pressed')!=='true';
    try{localStorage.setItem(ansicht,JSON.stringify(Object.assign(lesen(ansicht),{gross:an})));zeigen();}
    catch{document.documentElement.classList.toggle('gross',an);byId('bigUi').setAttribute('aria-pressed',an);}
  };
  zeigen();
  addEventListener('storage',zeigen);
  addEventListener('pageshow',e=>{if(e.persisted)zeigen();});
})();
