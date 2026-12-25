'use strict';
// Griffelauswahl (#43). Tasten und Schaltflächen rufen dieselbe Wahl auf. Alle Vorlagen nutzen denselben Griffel
// (web/griffelform.js): fünf Stellungen mit je einigen Eindrucktiefen.
// Griffelwinkel (#34): je Stellung gemerkt, ohne Einstellung gilt der Grundwinkel, ganze Grad im Bereich.
// anfang: Nummer der Tiefe ohne gespeicherte Wahl. Die App beginnt mit „mittel“, so groß wie die meisten Vorlagenkeile.
function stylusSelection(griffel,{anfang=0}={}){
  const choices={};
  for(const [key,pose] of Object.entries(griffel.posen))(choices[pose.stellung]??=[]).push(key);
  const memory={};
  let angles={},direction='a',engaged=false;
  const baseAngle=pose=>griffel.stellungen[pose].winkel;
  const angleOf=pose=>angles[pose]??baseAngle(pose);
  const has=pose=>Object.hasOwn(choices,pose);
  const millimetres=value=>String(value).replace('.',',')+' mm';
  const selection={
    choices,
    has,
    get direction(){return direction;},
    get key(){return memory[direction];},
    get angle(){return angleOf(direction);},
    // Mausrad: Schritte in Grad, positiv = steiler. Am Ende des Bereichs bleibt der Winkel stehen.
    turn(steps){
      const [low,high]=griffel.bereich,old=angleOf(direction);
      const next=Math.max(low,Math.min(high,old+steps));
      if(next===old)return false;
      if(next===baseAngle(direction))delete angles[direction];else angles[direction]=next;
      return true;
    },
    // Erneutes Wählen der aktiven Stellung schaltet zur nächsten Tiefe, nach der tiefsten zur flachsten.
    choose(pose){
      if(!has(pose))throw Error('Unbekannte Griffelstellung: '+pose);
      const ids=choices[pose];
      if(engaged&&direction===pose)memory[pose]=ids[(ids.indexOf(memory[pose])+1)%ids.length];
      direction=pose;engaged=true;
    },
    // Gemerkte Tiefen und Winkel aus dem Schreibverlauf laden. Der nächste Druck wählt nur die Stellung.
    // Frühere Fassungen merkten Größen-Kennungen, sie zeigen auf die nächstliegende Tiefe.
    restore(saved,active=direction,savedAngles){
      for(const [pose,ids] of Object.entries(choices)){
        const value=saved?.[pose],key=griffel.frueher[value]?.[0]??value;
        memory[pose]=ids.includes(key)?key:ids[Math.min(anfang,ids.length-1)];
      }
      angles={};
      const [low,high]=griffel.bereich;
      for(const pose of Object.keys(choices)){
        // Frühere Fassungen merkten den Winkel je Größe: dann gilt der Winkel der gemerkten Größe.
        const value=savedAngles?.[pose]??(griffel.frueher[saved?.[pose]]?savedAngles?.[saved[pose]]:undefined);
        if(Number.isInteger(value)&&value>=low&&value<=high&&value!==baseAngle(pose))angles[pose]=value;
      }
      direction=has(active)?active:'a';engaged=false;
    },
    variants(){return {...memory};},
    angles(){return {...angles};},
    describe(){
      const ids=choices[direction],key=memory[direction],pose=griffel.posen[key];
      return direction.toUpperCase()+' · '+pose.name+' '+millimetres(pose.tiefe)+' ('+(ids.indexOf(key)+1)+' von '+ids.length+') · '+angleOf(direction)+'°';
    }
  };
  selection.restore();
  return selection;
}
