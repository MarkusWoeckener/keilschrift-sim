'use strict';
// Helles oder dunkles Erscheinungsbild der Oberfläche (#23). Gilt für alle Seiten des Projekts.
// Die Wahl liegt im lokalen Speicher. Ohne gespeicherte Wahl folgt die Seite der Systemeinstellung.
// Ist der Speicher gesperrt, gilt die Wahl für die Sitzung dieser Seite.
// Nur die Oberfläche wechselt: Tontafel, 3D-Szene und gerenderte Bilder bleiben, wie sie sind.
// Früh im <head> laden, damit die Seite gleich im richtigen Modus erscheint.
(()=>{
  const key='erscheinungsbild-v1',themes=['hell','dunkel'];
  const system=matchMedia('(prefers-color-scheme: dark)');
  let sessionChoice=null;
  function stored(){
    try{const value=localStorage.getItem(key);return themes.includes(value)?value:null;}
    catch{return sessionChoice;}
  }
  const current=()=>sessionChoice??stored()??(system.matches?'dunkel':'hell');
  function apply(){
    const dark=current()==='dunkel',root=document.documentElement;
    root.dataset.theme=dark?'dark':'light';
    root.style.colorScheme=dark?'dark':'light';
    for(const button of document.querySelectorAll('[data-theme-toggle]'))button.setAttribute('aria-pressed',dark);
  }
  function choose(theme){
    sessionChoice=theme;
    try{localStorage.setItem(key,theme);}catch{}
    apply();
  }
  function bind(){
    for(const button of document.querySelectorAll('[data-theme-toggle]')){
      if(button.dataset.themeBound)continue;
      button.dataset.themeBound='1';button.type='button';
      button.addEventListener('click',()=>choose(current()==='dunkel'?'hell':'dunkel'));
    }
    apply();
  }
  // Sichtbarer Zustand des Schalters, unabhängig vom Stil der jeweiligen Seite.
  const style=document.createElement('style');
  style.textContent='[data-theme-toggle]::after{content:" · aus";font-weight:400}[data-theme-toggle][aria-pressed=true]::after{content:" · an"}';
  document.head?.prepend(style);
  apply();
  system.addEventListener('change',apply);
  // Andere offene Seiten übernehmen die Wahl sofort.
  addEventListener('storage',e=>{if(e.key===key||e.key===null){sessionChoice=null;apply();}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
  window.erscheinungsbild={get current(){return current();},choose};
})();
