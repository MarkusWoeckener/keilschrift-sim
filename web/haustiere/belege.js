'use strict';
// Measured in the 1300 × 2140 obverse crop. Each triangle records two head
// corners and the visible end. Dashed edge indices run 0→1, 1→2, 2→0.
// `covered` names overlaps seen on the photo: the wedge at index `by` runs over
// the wedges listed in `cuts`. On their `edges` the contour is dashed within
// ±`half` px of the covering wedge's axis (the x of its visible end).
const sheepLesson=(()=>{
  const cut=(type,x1,y1,x2,y2,x3,y3,dashed=[])=>({type,points:[[x1,y1],[x2,y2],[x3,y3]],dashed});
  const occurrences={
    u2:{sign:'udu',line:2,box:[132,242,275,216],cuts:[
      cut('aL',184,273,174,299,371,303,[2]),cut('aM',177,306,170,330,326,342,[1,2]),
      cut('aL',172,345,165,375,383,382),cut('sL',255,277,306,287,264,443,[1]),
      cut('sK',220,278,252,283,233,353,[0,1,2])],
      covered:[{by:3,cuts:[0,1,2],edges:[1,2],half:17}]},
    u3:{sign:'udu',line:3,box:[128,423,297,187],cuts:[
      cut('aL',179,442,159,466,381,481,[0,2]),cut('aM',165,481,158,505,324,514,[1,2]),
      cut('aL',158,507,153,537,374,549,[1]),cut('sL',252,443,301,449,269,592,[1]),
      cut('sK',220,448,250,451,234,518,[0,1,2])],
      covered:[{by:3,cuts:[0,1,2],edges:[1,2],half:17}]},
    u4:{sign:'udu',line:4,box:[127,570,296,212],cuts:[
      cut('aL',166,592,153,616,386,632,[2]),cut('aM',159,620,150,648,320,657,[1,2]),
      cut('aL',159,648,149,678,389,698,[1]),cut('sL',252,591,295,600,274,757,[1]),
      cut('sL',216,589,254,595,245,753,[1,2])],
      // Two long verticals: the right one (index 3, axis 274) crosses the horizontals, not index 4.
      covered:[{by:3,cuts:[0,1,2],edges:[1,2],half:17}]},
    ad:{sign:'ad₄',line:2,box:[913,262,240,185],cuts:[
      cut('fK',1019,275,943,332,1011,362,[1,2]),
      cut('fK',1066,299,1005,349,1103,412,[2]),
      cut('fK',1000,340,951,379,1031,422,[1,2])]},
    k1:{sign:'ku₅',line:3,box:[565,412,244,199],cuts:[
      cut('fK',628,426,585,476,635,506,[1,2]),
      cut('fL',659,464,617,501,785,597,[2]),
      cut('sK',600,544,656,549,614,591,[1,2])]},
    k2:{sign:'ku₅',line:3,box:[710,399,203,157],cuts:[
      cut('fK',786,412,739,467,791,486,[1,2]),
      cut('fM',799,461,775,491,883,536,[1,2]),
      cut('sK',762,512,784,519,763,549,[0,1,2])]},
    ra:{sign:'ra₂',line:3,box:[866,389,280,214],cuts:[
      cut('aM',920,401,894,466,1051,469,[2]),cut('aM',899,476,887,511,1051,521),
      cut('fK',913,530,889,552,995,575,[0,1,2]),
      cut('sL',1052,420,1125,434,1069,573)]},
    ri1:{sign:'ri',line:4,box:[493,573,259,204],cuts:[
      cut('aM',530,601,516,660,686,656),
      cut('sK',561,593,612,604,575,658,[1]),cut('sK',622,592,662,600,635,658,[1,2]),
      cut('dK',663,660,680,744,610,702),
      cut('sL',667,598,742,615,685,759)]},
    ri2:{sign:'ri',line:4,box:[751,578,197,194],cuts:[
      cut('aM',779,603,767,656,906,653),cut('sK',806,596,839,601,814,650,[1,2]),
      cut('sK',845,593,884,600,851,650,[1,2]),cut('dK',900,667,893,733,844,702,[0,1,2]),
      cut('sL',895,605,935,614,897,746,[1])]},
    ga:{sign:'ga',line:4,box:[833,548,282,228],cuts:[
      cut('sK',998,552,1062,567,1010,621,[1]),cut('sK',883,610,928,619,897,701,[1]),
      cut('dK',1059,586,1062,658,1024,625,[0]),
      cut('dK',1042,633,1080,673,1008,655,[0,1,2]),
      cut('sK',936,692,1005,709,938,761,[1]),
      cut('aK',907,725,909,743,1018,744,[1,2]),
      cut('eM',1004,737,1024,767,1064,695,[0,1,2])]}
  };
  const words=[
    {line:2,text:'udu ad₄',meaning:'Lahmes Schaf',box:[125,247,1025,210],ids:['u2','ad']},
    {line:3,text:'udu ku₅-ku₅-ra₂',meaning:'Schaf mit verkürzten Gliedmaßen',box:[125,391,1020,222],ids:['u3','k1','k2','ra']},
    {line:4,text:'udu ri-ri-ga',meaning:'Verendetes Schaf',box:[125,546,990,233],ids:['u4','ri1','ri2','ga']}
  ];
  const signs={'udu':['u2','u3','u4'],'ad₄':['ad'],'ku₅':['k1','k2'],'ra₂':['ra'],'ri':['ri1','ri2'],'ga':['ga']};
  // The on-screen row occupies about 12 of the tablet's 14 model millimetres.
  // Pixel dimensions describe the photograph, not an ancient physical scale.
  const pxPerMm=84;
  const types={
    aK:{key:'a',label:'kurz',length:106,width:22,angle:3},
    aM:{key:'a',label:'mittel',length:150,width:44,angle:3},
    aL:{key:'a',label:'lang',length:213,width:32,angle:3},
    sK:{key:'s',label:'kurz',length:65,width:40,angle:90},
    sL:{key:'s',label:'lang',length:150,width:60,angle:90},
    dK:{key:'d',label:'kompakt',length:54,width:73,angle:161},
    fK:{key:'f',label:'kurz',length:58,width:62,angle:34},
    fM:{key:'f',label:'mittel',length:115,width:45,angle:34},
    fL:{key:'f',label:'lang',length:178,width:56,angle:34},
    eM:{key:'e',label:'mittel',length:79,width:38,angle:-32}
  };
  // Splits each edge of a wedge into solid and dashed runs, as fractions 0…1 along the edge.
  function outline(id,index){
    const {cuts,covered=[]}=occurrences[id],cut=cuts[index];
    return [0,1,2].map(edge=>{
      const dashed=cut.dashed.includes(edge),a=cut.points[edge],b=cut.points[(edge+1)%3];
      const bands=covered.filter(c=>c.cuts.includes(index)&&c.edges.includes(edge)).map(c=>{
        const t=(cuts[c.by].points[2][0]-a[0])/(b[0]-a[0]),w=c.half/Math.abs(b[0]-a[0]);
        return [Math.max(0,t-w),Math.min(1,t+w)];
      }).filter(([start,end])=>start<end).sort((p,q)=>p[0]-q[0]);
      const segments=[];let at=0;
      for(const [start,end] of bands){
        const last=segments.at(-1);
        if(last?.dashed&&start<=at){if(end>at)last.end=at=end;continue;}// Overlapping bands merge.
        if(start>at)segments.push({start:at,end:start,dashed});
        segments.push({start,end,dashed:true});at=end;
      }
      if(at<1)segments.push({start:at,end:1,dashed});
      return segments;
    });
  }
  return {occurrences,words,signs,types,pxPerMm,outline};
})();
