'use strict';
// Griffelauswahl einer Vorlage. Tasten und Schaltflächen rufen dieselbe Wahl auf.
// templateSizes nennt je Haltung die Vorlagengröße und beschränkt die Vorlage auf diese Haltungen.
// Griffelwinkel (#34): je Griffelkennung gemerkt, ohne Einstellung gilt der Grundwinkel, ganze Grad im Bereich.
function stylusSelection(types,templateSizes,{baseAngle=()=>11,range=()=>[6,60]}={}){
  const choices={};
  if(templateSizes)for(const [direction,id] of Object.entries(templateSizes))choices[direction]=[id];
  const largestFirst=Object.entries(types).sort(([,a],[,b])=>b.length-a.length);
  for(const [id,type] of largestFirst){
    if(templateSizes&&!Object.hasOwn(choices,type.key))continue;
    (choices[type.key]??=[]).push(id);
  }
  const memory={};
  let angles={},direction='a',engaged=false;
  const angleOf=key=>angles[key]??baseAngle(key);
  const has=pose=>Object.hasOwn(choices,pose);
  const selection={
    choices,
    has,
    get direction(){return direction;},
    get key(){return memory[direction];},
    get angle(){return angleOf(memory[direction]);},
    // Mausrad: Schritte in Grad, positiv = steiler. Am Ende des Bereichs bleibt der Winkel stehen.
    turn(steps){
      const key=memory[direction],[low,high]=range(key),old=angleOf(key);
      const next=Math.max(low,Math.min(high,old+steps));
      if(next===old)return false;
      if(next===baseAngle(key))delete angles[key];else angles[key]=next;
      return true;
    },
    // Erneutes Wählen der aktiven Haltung schaltet zur nächstkleineren Größe, nach der kleinsten zum Anfang.
    choose(pose){
      if(!has(pose))throw Error('Unbekannte Griffelhaltung: '+pose);
      const ids=choices[pose];
      if(engaged&&direction===pose)memory[pose]=ids[(ids.indexOf(memory[pose])+1)%ids.length];
      direction=pose;engaged=true;
    },
    // Gemerkte Größen aus dem Schreibverlauf laden. Der nächste Druck wählt nur die Haltung.
    restore(saved,active=direction,savedAngles){
      for(const [pose,ids] of Object.entries(choices))
        memory[pose]=ids.includes(saved?.[pose])?saved[pose]:ids[0];
      angles={};
      for(const ids of Object.values(choices))for(const key of ids){
        const value=savedAngles?.[key],[low,high]=range(key);
        if(Number.isInteger(value)&&value>=low&&value<=high&&value!==baseAngle(key))angles[key]=value;
      }
      direction=has(active)?active:'a';engaged=false;
    },
    variants(){return {...memory};},
    angles(){return {...angles};},
    describe(){
      const ids=choices[direction],key=memory[direction];
      return direction.toUpperCase()+' · '+(types[key]?.label??'Vorlagengröße')+' ('+(ids.indexOf(key)+1)+' von '+ids.length+') · '+angleOf(key)+'°';
    }
  };
  selection.restore();
  return selection;
}
