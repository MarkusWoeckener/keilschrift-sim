'use strict';
// Griffelauswahl einer Vorlage. Tasten und Schaltflächen rufen dieselbe Wahl auf.
// templateSizes nennt je Haltung die Vorlagengröße und beschränkt die Vorlage auf diese Haltungen.
function stylusSelection(types,templateSizes){
  const choices={};
  if(templateSizes)for(const [direction,id] of Object.entries(templateSizes))choices[direction]=[id];
  const largestFirst=Object.entries(types).sort(([,a],[,b])=>b.length-a.length);
  for(const [id,type] of largestFirst){
    if(templateSizes&&!Object.hasOwn(choices,type.key))continue;
    (choices[type.key]??=[]).push(id);
  }
  const memory={};
  let direction='a',engaged=false;
  const has=pose=>Object.hasOwn(choices,pose);
  const selection={
    choices,
    has,
    get direction(){return direction;},
    get key(){return memory[direction];},
    // Erneutes Wählen der aktiven Haltung schaltet zur nächstkleineren Größe, nach der kleinsten zum Anfang.
    choose(pose){
      if(!has(pose))throw Error('Unbekannte Griffelhaltung: '+pose);
      const ids=choices[pose];
      if(engaged&&direction===pose)memory[pose]=ids[(ids.indexOf(memory[pose])+1)%ids.length];
      direction=pose;engaged=true;
    },
    // Gemerkte Größen aus dem Schreibverlauf laden. Der nächste Druck wählt nur die Haltung.
    restore(saved,active=direction){
      for(const [pose,ids] of Object.entries(choices))
        memory[pose]=ids.includes(saved?.[pose])?saved[pose]:ids[0];
      direction=has(active)?active:'a';engaged=false;
    },
    variants(){return {...memory};},
    describe(){
      const ids=choices[direction],key=memory[direction];
      return direction.toUpperCase()+' · '+(types[key]?.label??'Vorlagengröße')+' ('+(ids.indexOf(key)+1)+' von '+ids.length+')';
    }
  };
  selection.restore();
  return selection;
}
