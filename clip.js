'use strict';
/* Generate a 4:5 clipping directly from the lettering and ink drawing.
   The export contains no workout fields, as distinct from printing an issue. */
async function makeClipping({title,quote},variant){
  const board=document.createElement('canvas');
  board.width=1080;board.height=1350;
  const ctx=board.getContext('2d');
  const plate=new Image();
  plate.src=PLATES[variant];
  await Promise.all([plate.decode(),document.fonts.load('80px Letter'),document.fonts.load('100px Anton'),document.fonts.load('38px Fraunces'),document.fonts.load('24px Plex')]);
  const ink='#1c201c',paper='#f8f3e7',accent=['#ba3619','#244e66','#825715'][variant];
  function rect(x,y,w,h,color=ink){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function center(text,y,font,color=ink){ctx.fillStyle=color;ctx.font=font;ctx.textAlign='center';ctx.fillText(text,540,y,952);}
  rect(0,0,1080,1350,paper);
  rect(50,42,980,4);
  center('The Dumbbell Dispatch',137,'90px Letter');
  rect(50,161,980,7);
  center(['PRESS CONFERENCE','DEEP COVER','EXCLUSIVE INTERVIEW'][variant]+'   ✦   SPORTS SATIRE',209,'25px Plex',accent);
  rect(50,231,980,3);
  let lines,size=130;
  for (;size>=72;size-=2){
    ctx.font=size+'px Anton';lines=[''];
    for(const word of title.toUpperCase().split(' ')){
      const line=lines[lines.length-1];
      const next=(line+' '+word).trim();
      if(line&&ctx.measureText(next).width>962)lines.push(word);
      else lines[lines.length-1]=next;
    }
    if(lines.length*size*1.12<=380)break;
  }
  const offset=430-(lines.length-1)*size*.56+size*.38;
  lines.forEach((line,i)=>center(line,offset+i*size*1.12,size+'px Anton'));
  ctx.drawImage(plate,120,606,840,560);
  rect(50,1164,980,6);
  center(quote,1246,'550 44px Fraunces');
  rect(50,1289,980,3);rect(50,1297,980,3);
  return board.toDataURL('image/png');
}
