'use strict';
// Einstellungen der Umzeichnung, die halbtransparent über der Tontafel liegt (#26).
// Je Vorlage gemerkt: ein/aus, Deckkraft, Größe und Verschiebung der Mitte in Prozent eines Blatts von 14 × 10 mm.
// Das Blatt ist auf jeder Tafel gleich groß, so bleibt die Umzeichnung beim Wechsel der Tafelgröße über den Keilen.
// Ist der lokale Speicher gesperrt, gelten die Einstellungen nur für die Sitzung.
const overlayStorageKey='vorlage-auf-tafel-v2';
// v1 begann mit 45 % Deckkraft, der Umriss war damit auf dem Ton zu blass. Wer dort 45 % stehen hat, bekommt den neuen Wert.
const overlayStorageOld='vorlage-auf-tafel-v1';
const overlayDefaults=Object.freeze({on:false,opacity:70,size:100,x:0,y:0});
const overlayLimits=Object.freeze({opacity:[10,90],size:[10,400],x:[-190,190],y:[-460,460]});
const overlaySheet=Object.freeze({breite:14,hoehe:10});
function overlaySettings(storage){
  let all={};
  try{
    const stored=storage.getItem(overlayStorageKey),data=JSON.parse(stored??storage.getItem(overlayStorageOld));
    if(data&&typeof data==='object'&&!Array.isArray(data))all=data;
    if(stored===null)for(const value of Object.values(all))if(value?.opacity===45)value.opacity=overlayDefaults.opacity;
  }catch{}
  function clean(value,base=overlayDefaults){
    const result={...base};
    if(value&&typeof value==='object'){
      if(typeof value.on==='boolean')result.on=value.on;
      for(const [name,[low,high]] of Object.entries(overlayLimits))
        if(Number.isFinite(value[name]))result[name]=Math.min(high,Math.max(low,value[name]));
    }
    return result;
  }
  function save(){try{storage.setItem(overlayStorageKey,JSON.stringify(all));}catch{}}
  return {
    get(template){return clean(all[template]);},
    set(template,changes){all[template]=clean(changes,clean(all[template]));save();return all[template];},
    // Zurück auf die Ausgangslage. Ein/aus bleibt, wie es ist.
    reset(template){return this.set(template,{...overlayDefaults,on:this.get(template).on});}
  };
}
