'use strict';
// Extend each depression's wall above the reference plane. This limits a
// neighbouring rim continuously as it approaches the lip, even at grazing light.
// A single stamp keeps every signed sample of the original height field.
function makeCeiling(profile, stamp) {
  const {width:w,height:h} = stamp, d=new Float32Array(profile.length);
  for(let i=0;i<d.length;i++)d[i]=profile[i]<0?0:Infinity;
  for(const sign of [1,-1]){
    for(let row=0;row<h;row++)for(let col=0;col<w;col++){
      const x=sign===1?col:w-1-col, y=sign===1?row:h-1-row, i=y*w+x;
      if(col)d[i]=Math.min(d[i],d[i-sign]+1);
      if(row){
        d[i]=Math.min(d[i],d[i-sign*w]+1);
        if(col)d[i]=Math.min(d[i],d[i-sign*w-sign]+Math.SQRT2);
        if(col+1<w)d[i]=Math.min(d[i],d[i-sign*w+sign]+Math.SQRT2);
      }
    }
  }
  return Int16Array.from(profile,(z,i)=>z<0?z:Math.min(32767,
    Math.max(z,Math.round(Math.max(0,d[i]-.5)*stamp.step/stamp.unit))));
}

// The reference dimensions are the visible length and head width of the base profiles in mm.
// stretch lengthens the stamp along the reed axis (stamp model for another reed angle, #34).
function prepareExercisePose(type, stretch=1) {
  const hook = type.key === 'd';
  const lengthScale = type.length / (sheepLesson.pxPerMm * (hook ? 1.225 : 4.325));
  const breadthScale = type.width / (sheepLesson.pxPerMm * (hook ? 1.6 : 1.55));
  return preparePose(hook ? winkelhaken : stempel, -type.angle, hook ? 0 : -1.85,
    stretch===1 ? lengthScale : lengthScale*stretch, breadthScale, breadthScale);
}

// Resample once around the reed tip. Placement and preview then use the same cells.
function preparePose(stamp, angle, tipX, lengthScale=1, breadthScale=1, depthScale=1) {
  const profile=new Int16Array(Uint8Array.from(atob(stamp.samples),c=>c.charCodeAt(0)).buffer);
  const cap=makeCeiling(profile,stamp), step=stamp.step;
  const radians=angle*Math.PI/180, cos=Math.cos(radians), sin=Math.sin(radians);
  const corners=[];
  for(const x of [stamp.x0-tipX,stamp.x0-tipX+(stamp.width-1)*step])
    for(const y of [stamp.y0,stamp.y0+(stamp.height-1)*step])
      corners.push([(x*lengthScale*cos-y*breadthScale*sin)/step,(x*lengthScale*sin+y*breadthScale*cos)/step]);
  const xs=corners.map(p=>p[0]), ys=corners.map(p=>p[1]);
  const left=Math.floor(Math.min(...xs)), bottom=Math.floor(Math.min(...ys));
  const w=Math.ceil(Math.max(...xs))-left+1,h=Math.ceil(Math.max(...ys))-bottom+1;
  const offsets=[], heights=[], ceilings=[], west=[],east=[];
  for(let row=0;row<h;row++){
    let lo=Infinity,hi=-Infinity;
    for(let col=0;col<w;col++){
      const dx=col+left,dy=row+bottom;
      const x=(dx*cos+dy*sin)/lengthScale+(tipX-stamp.x0)/step;
      const y=(-dx*sin+dy*cos)/breadthScale-stamp.y0/step;
      if(x<0||y<0||x>=stamp.width-1||y>=stamp.height-1)continue;
      const ix=Math.floor(x),iy=Math.floor(y),i=iy*stamp.width+ix,fx=x-ix,fy=y-iy;
      const sample=grid=>Math.round((1-fy)*((1-fx)*grid[i]+fx*grid[i+1])+
        fy*((1-fx)*grid[i+stamp.width]+fx*grid[i+stamp.width+1]));
      const z=Math.round(sample(profile)*depthScale), limit=z<0?z:Math.max(z,Math.round(sample(cap)*depthScale));
      // No rim in either approved profile rises 0.25 mm above the tablet.
      if(z===0 && limit*stamp.unit>=.25)continue;
      offsets.push(dx,dy);heights.push(z);ceilings.push(limit);
      if(z*stamp.unit<-.02*depthScale){lo=Math.min(lo,dx);hi=Math.max(hi,dx);}
    }
    if(lo<=hi){west.push([lo*step,-(row+bottom)*step]);east.push([hi*step,-(row+bottom)*step]);}
  }
  return {offsets:Int16Array.from(offsets),z:Int16Array.from(heights),cap:Int16Array.from(ceilings),
    path:'M'+west.concat(east.reverse()).map(v=>v.join(' ')).join(' L')+' Z',radians};
}
