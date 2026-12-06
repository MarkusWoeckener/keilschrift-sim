'use strict';
// Vorlagenbild einer Vorlage: Originalfoto oder Umzeichnung.
// Die Fotos werden lokal eingerichtet. Fehlt das Foto, bleibt nur die Umzeichnung wählbar.
const pictureViews=['original','drawing'];
function pictureChoice(){
  let chosen='original',missing=false;
  return {
    get view(){return missing?'drawing':chosen;},
    get photoMissing(){return missing;},
    choose(view){
      if(!pictureViews.includes(view))throw Error('Unbekannte Vorlagenansicht: '+view);
      if(!(missing&&view==='original'))chosen=view;
    },
    markPhotoMissing(){missing=true;}
  };
}
// Schaltflächen „Originalfoto“ und „Umzeichnung“ samt Einrichtungshinweis einer Vorlage verbinden.
// show(view) zeigt die gewählte Ansicht. Ein fehlendes Foto schaltet auf die Umzeichnung um.
function bindPictureChoice(reference,photoFile,show){
  const el=id=>reference.querySelector('#'+id),picture=pictureChoice();
  function render(){
    for(const view of pictureViews)el(view).setAttribute('aria-pressed',picture.view===view);
    el('original').disabled=picture.photoMissing;
    el('photoHint').hidden=!picture.photoMissing;
    show(picture.view);
  }
  const choose=view=>{picture.choose(view);render();};
  el('original').setAttribute('aria-describedby','photoHint');
  for(const view of pictureViews)el(view).onclick=()=>choose(view);
  render();
  const probe=new Image();
  probe.onerror=()=>{picture.markPhotoMissing();render();};
  probe.src=photoFile;
  return {get view(){return picture.view;},choose};
}
