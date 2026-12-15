// Gravura original para Entrequadros. Coordenadas em uma chapa de 860 × 400.
(() => {
  'use strict';
  let impression = 0;
  const palettes = {
    musgo: {
      name:'musgo', paper:'#f4efdf', grain:'#777458', sky:'#d8dfcd', mist:'#f0e8ce',
      far:'#b0b7a0', farInk:'#778c7d', mid:'#859775', crest:'#bdc4a3',
      shadow:'#586f5a', meadow:'#a6ae7f', field:'#788c62', bank:'#546f55',
      pine:'#304e40', leaf:'#48664c', cut:'#c2c59a', river:'#e2dbb2',
      sun:'#d9a151', light:'#f7e8b8', roof:'#b58660', wood:'#baaa8a', ledge:'#8b7756'
    },
    argila: {
      name:'argila', paper:'#f6e9db', grain:'#967459', sky:'#e5c9b5', mist:'#f6dfc3',
      far:'#c9aea5', farInk:'#a17d7c', mid:'#be947f', crest:'#dbc0a3',
      shadow:'#905f55', meadow:'#c2a480', field:'#b68a69', bank:'#9e6959',
      pine:'#643e39', leaf:'#875749', cut:'#d9b997', river:'#e8cdaa',
      sun:'#db8c4c', light:'#ffe2a9', roof:'#995a41', wood:'#c1a48b', ledge:'#8a6650'
    },
    ardosia: {
      name:'ardósia', paper:'#f0ece2', grain:'#747984', sky:'#c0d0d4', mist:'#ece9dc',
      far:'#a8b6b9', farInk:'#788996', mid:'#879ca5', crest:'#bac6c0',
      shadow:'#586f7c', meadow:'#a4aca4', field:'#7d9396', bank:'#586e73',
      pine:'#334e5a', leaf:'#506d76', cut:'#bbc5ba', river:'#dbd7c4',
      sun:'#d8a050', light:'#f5e4b6', roof:'#a1775b', wood:'#b2a797', ledge:'#80776a'
    }
  };
  const phases=[
    ['Tela em branco','O papel sem pintura aparece entre o arco e o peitoril da janela.'],
    ['Primeiras pinceladas','Linhas de tinta esboçam os cumes de uma serra e os primeiros bancos de nuvens.'],
    ['A forma aparece','Encostas gravadas se sobrepõem. Uma curva de água atravessa o campo claro no fundo do vale.'],
    ['Camadas de cor','Morros ganham massa, lavouras e sombras. Araucárias desenham sua copa sobre a encosta esquerda.'],
    ['Pintura completa','Surge o sol baixo sobre as serras. A luz risca o rio, aves passam no céu e folhas de samambaia entram pela direita.']
  ];
  const opening='M15 366V79C15 55 26 42 48 34C109 14 252 10 418 10C597 9 744 14 812 33Q845 42 845 77V366Z';
  const far='M-10 202C18 193 33 181 53 179S87 182 111 165Q129 151 144 155L161 160Q175 162 190 146C211 126 208 113 227 108C240 102 244 92 257 93Q267 93 278 104L297 118Q306 125 316 121C329 113 336 108 348 112Q359 116 369 129L384 139Q395 146 406 143L420 135Q432 127 445 138Q464 153 481 154Q501 155 523 142Q541 131 557 136L578 142Q591 148 606 139Q623 126 640 130L666 140Q688 148 707 143L734 135Q754 130 772 138L801 150Q830 159 870 137V405H-10Z';
  const mid='M-10 133C33 137 64 150 100 172C124 187 141 204 168 204C190 204 205 194 229 198Q246 201 260 211C278 224 287 231 309 232Q334 234 357 227C381 219 400 213 425 220Q450 229 472 231Q501 235 526 222C558 213 582 194 605 186C625 179 639 184 653 174Q673 156 693 154C717 153 736 133 759 127C788 115 819 119 868 101V404H-10Z';
  const field='M-9 260C50 243 98 239 148 249C197 260 248 264 304 248Q338 242 376 247C404 251 429 252 452 245C469 240 483 238 496 239Q524 240 544 233Q567 225 590 222C632 215 663 199 693 204C734 209 787 175 869 182V405H-10Z';
  const stream='M523 230Q509 236 515 239Q525 241 520 244Q511 248 492 251C470 255 464 260 478 263Q492 266 508 266Q541 267 542 273Q541 279 516 286C478 297 439 308 428 323C423 333 435 341 448 348C466 357 491 367 505 385H375Q368 363 388 342C415 315 424 304 455 293Q480 284 512 278Q528 275 525 273Q520 270 499 270Q464 269 463 263Q462 257 478 252Q490 249 506 246Q519 243 513 242Q507 240 508 238Q510 234 523 230Z';
  const leftBank='M-10 240C40 224 65 230 105 243C131 252 153 255 177 251Q209 247 238 267C269 285 281 287 302 294Q342 308 367 326Q394 342 408 366L426 402H-10Z';
  const rightBank='M515 401Q537 375 563 355C589 337 622 327 651 318Q681 306 700 288C733 261 754 244 790 237Q832 231 870 211V403Z';
  const front='M-8 293C45 269 89 270 137 289C163 300 186 302 210 315C244 335 260 335 300 346Q328 356 353 380L381 404H-8ZM579 402C620 367 646 363 673 348Q699 331 713 313Q733 291 756 288C783 282 799 263 817 256Q838 251 865 237V405Z';

  const path=(d,fill,attrs='')=>'<path d="'+d+'" fill="'+fill+'" '+attrs+'/>';
  const lines=(d,color,width=1,opacity=1)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" opacity="'+opacity+'" stroke-linecap="round" stroke-linejoin="round"/>';
  const group=(s,contents)=>'<g '+s+'>'+contents+'</g>';
  const shifted=(x,y,contents)=>group('transform="translate('+x+' '+y+')"',contents);
  const decimal=n=>Number(n.toFixed(1));
  // A small deterministic noise source moves individual cuts without changing the relief.
  function rand(seed) {
    let n=seed;
    return ()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};
  }
  function hatch(patches,color,seed) {
    const random=rand(seed), commands=[];
    for(const [x,y,n,dx,dy,vx,vy,bend] of patches) {
      for(let i=0;i<n;i++) {
        const t=n>1?i/(n-1):0;
        const length=(.62+.38*Math.sin(t*Math.PI))*(.81+.21*random());
        const xx=x+i*dx+(random()-.5)*2, yy=y+i*dy+(random()-.5)*2;
        commands.push('M'+decimal(xx)+' '+decimal(yy)+'q'+decimal(vx*.39*length+bend)+' '+decimal(vy*.52*length-bend)+' '+decimal(vx*length)+' '+decimal(vy*length));
      }
    }
    return lines(commands.join(''),color,1.05,.72);
  }
  function terraces(curve,count,step,color) {
    let result='';
    for(let i=0;i<count;i++) result+=shifted(i*.75,i*step,lines(curve,color,i%3===0?1.55:.85,i%3===0?.78:.57));
    return result;
  }
  function clouds(p,full) {
    const skyCuts=[
      'M52 86q17-2 37-2c13 0 23-2 29-5q11 2 31 1m7 0 19-1m-117 8 13-1',
      'M116 81q16-3 34-2m5 4 25-1m-76 7q17 1 33-1',
      'M344 73q18 0 27-2q11 1 17-1q10-7 18-4q7-4 16-4q8 0 16 4q11 0 18 3l29-1m6 0 13 1',
      'M364 77q21 1 38-2m4 0 21 0m7-3 20 0m10 2 14 0',
      'M659 80q16-2 28-1q8-3 16-2q9-5 13-5q9-2 20 1q14 1 20 5l24 1m9-1 13 0'
    ];
    return skyCuts.slice(0,full?5:3).map(d=>lines(d,p.farInk,.9,full?.65:.47)).join('');
  }
  function pine(p,x,y,scale,depth=1) {
    // Brazilian pine: a lifted crown of irregular fans, held by exposed bent limbs.
    const dark=depth===1?p.pine:p.shadow, green=depth===1?p.leaf:p.bank;
    const stem=path('M-2 1Q1-43-1-73Q-2-99 0-133L1-150L3-140Q1-97 3-81Q6-46 4 0Z',dark);
    const limbs='M1-85q-19-3-27-13l-7-9m35 11q15-1 25-10q6-6 9-14M1-103q-10-1-20-9l-12-13M1-115q15-2 28-17M1-125q-9-6-15-14M2-132q5-2 12-12';
    const fan=(a,b,s,flip)=>group('transform="translate('+a+' '+b+') scale('+(flip?-s:s)+' '+s+')"',
      path('M-22 0l3-2-1-2 4 0 1-3 4 1 1-3 3 1 2-3 4 2 2-2 4 2 2-1 5 3 2-1 2 2 2 0 2 3 4 3q-10 1-18 0q-12 0-23 0Z',dark)+
      path('M-17-3q11-5 19-3l10 3q-15-2-29 0Z',green)+lines('M-12-3l5-1m6-1 5 1',p.cut,.8,.72));
    return group('transform="translate('+x+' '+y+') scale('+scale+')"',stem+lines(limbs,dark,1.85)+
      fan(-32,-106,.9,false)+fan(32,-119,.9,true)+fan(-30,-124,1.04,false)+fan(30,-130,.93,true)+
      fan(-15,-136,.95,false)+fan(14,-142,.9,true)+fan(1,-148,.74,false)+lines('M1-24q2-22 0-37',p.cut,.95,.6));
  }
  function ridge(p,id,s) {
    const shade='M216 121Q228 119 236 110Q243 100 256 94Q246 108 240 118L222 138L194 158Z M260 100Q265 105 276 114L286 123L265 117L249 135L243 136ZM344 114L355 122L368 136Q354 128 344 125L323 139Z M423 136L436 134L450 145L440 143L426 145L409 153Z';
    return path(far,p.far)+group('clip-path="url(#'+id+'far)"',
      path(shade,p.farInk,'opacity=".56"')+
      hatch([[94,175,12,4,-.9,-13,10,-1],[192,150,12,4,-2.8,-16,15,1],[242,131,7,3.7,-1.4,-9,13,-.5],[306,143,12,4,-1.9,-13,15,0],[382,154,8,4,-.6,-13,11,1],[521,151,14,4,.25,-13,10,1],[615,143,9,4,.1,-13,10,1],[714,152,10,4,-1,-14,12,1]],p.farInk,274)+
      lines('M103 179q20-6 35-14l12-1m36-9 14-13m17-12 21-22m27-2 5 5m42 24 14-10m39 13 11 6m57-2 8 3m96-4 15 1m68-7 13 0',p.crest,.9,.96))+
      lines(far,p.farInk,s>=3?1.35:.95,.72);
  }
  // Folded flanks: draw individual cuts from each crest down towards its alluvial fan.
  function foldedFlanks(p,id,s) {
    const folds=[
      ['M256 97q-8 12-18 21q-9 6-15 16q-8 13-26 23m-5 2-11 6',5,2.2,1.4],
      ['M272 108q2 13-3 20q-1 8-11 16m-2 3q-5 8-13 14',4,2.5,1.1],
      ['M343 115q-5 9-13 17q-7 9-24 17m-6 4-9 4',5,2.4,1.7],
      ['M430 136q-4 7-13 15q-9 11-23 15',3,3,1.4],
      ['M551 139q-6 8-21 13q-12 6-18 13',3,2.5,1.6],
      ['M638 134q-8 6-16 16q-10 10-20 13',3,3,1.35]
    ];
    let plate='';
    for(const [d,n,dx,dy] of folds)
      for(let j=0;j<n;j++)plate+=shifted(j*dx,j*dy,lines(d,j===0?p.crest:p.farInk,j===0?1.4:.78,j===0?.87:.55));
    plate+=path('M197 166q19-5 33-16q13-9 22-13q-11 9-14 15q-13 9-41 14Z M294 165q28-6 50-23q-14 16-33 21ZM371 179q20-2 38-12q-9 9-23 11Z',p.farInk,'opacity=".38"');
    if(s===4)plate+=lines('M230 109q13-8 20-13m6-1q8 2 14 9m57 17q8-6 14-7m84 24 9-4m107 5 7-1m79-3 12-2',p.light,1.75,.8);
    return group('clip-path="url(#'+id+'far)"',plate);
  }
  function middle(p,id) {
    return path(mid,p.mid)+group('clip-path="url(#'+id+'mid)"',
      path('M-10 133Q41 146 63 161Q86 172 102 187Q160 236 194 230Q160 244 102 214Q58 187-6 170Z M144 206Q169 211 185 207Q209 199 226 200Q252 206 267 223Q232 208 200 218ZM676 168q29-10 48-24l43-17-24 19q-30 24-71 32Zm-102 41q25-22 58-26l-26 11-26 16Z',p.shadow,'opacity=".55"')+
      hatch([[6,153,26,4.2,2.1,29,24,2],[101,191,13,4.8,1.8,22,16,2],[179,211,18,4.3,-.2,20,13,1],[294,237,11,4.4,0,16,9,1],[386,225,13,4.6,.3,16,7,1],[551,222,22,4.9,-2.1,-27,20,-1],[671,171,18,4.6,-2,-24,17,-1],[741,145,24,5.1,-1.8,-31,23,-2]],p.shadow,503)+
      terraces('M586 207q35-12 64-17q35-8 51-20q17-11 36-16',4,3,p.crest)+
      lines('M45 156q24 11 45 28m68 24q17 3 33-2m203 17q15-4 33 0m184-31q16-7 31-8m114-47q14-6 31-7',p.crest,1.5))+
      lines(mid,p.shadow,1.45,.76);
  }
  function cultivated(p,id,s) {
    const fields=path(field,s>=3?p.meadow:p.crest)+group('clip-path="url(#'+id+'field)"',
      path('M61 250Q145 242 234 279L295 300Q151 261 55 272Z M198 247Q289 254 382 288L400 297Q293 271 207 269Z M536 255Q578 237 627 232L701 211L693 219Q649 241 613 247L557 267Z M566 283Q663 233 766 226L798 213Q731 237 657 250L572 291Z',p.field,'opacity=".7"')+
      terraces('M59 250q101-10 194 27q41 16 94 25',7,4.8,p.shadow)+
      terraces('M197 238q60-7 116 4q53 10 110 33',5,3.2,p.field)+
      terraces('M548 270q48-19 97-29q49-10 108-40q29-13 74-15',8,4.1,p.shadow)+
      hatch([[321,251,13,4,1.15,24,11,1],[546,262,14,4.8,-1.4,11,-7,-1],[671,223,15,4,-1.1,-12,9,1],[580,309,13,4.9,-2.2,18,-9,-1]],p.field,603));
    return fields+path(stream,s>=3?p.river:p.paper)+lines('M508 245q-13 5-23 7m-17 13q8 6 32 7m26 2q-4 5-20 8m-64 35q-21 15-12 21',p.field,1.05);
  }
  function nearer(p,id,s) {
    let engraved=path(leftBank,p.bank)+path(rightBank,p.bank)+
      group('clip-path="url(#'+id+'banks)"',
        terraces('M-9 247q55-17 97 1q40 15 74 15q42-7 76 9q24 20 50 24',7,4.7,p.cut)+
        terraces('M554 368q39-33 79-41q36-9 62-30q38-36 84-51q45-9 87-26',8,4.2,p.cut)+
        hatch([[14,236,16,5.6,.2,24,14,2],[160,260,16,4.8,.8,20,13,2],[284,299,13,4.1,1.8,20,13,1],[659,319,14,5.1,-3.6,-10,12,-1],[774,261,16,4.7,-1.8,-14,13,-1]],p.pine,1052));
    engraved+=pine(p,66,266,.41,.75)+pine(p,91,269,.55,.75)+pine(p,178,276,.53,.75);
    if(s===4)engraved+=pine(p,708,297,.3,.8)+pine(p,724,284,.4,.8);
    engraved+=pine(p,135,287,1.13);
    return engraved+path(front,p.pine)+group('clip-path="url(#'+id+'front)"',
      hatch([[13,286,35,4.8,.52,22,20,1],[81,312,25,5.4,1.55,19,18,2],[176,326,21,5.1,1.55,19,14,2],[248,351,15,4.4,.95,22,13,0],[628,365,24,4.5,-2.2,-13,17,1],[720,315,27,4.1,-2.4,-17,21,-1],[785,300,16,4,-2.2,-14,19,-1]],p.leaf,328)+
      lines('M16 295q25-10 49-8m-37 18q25-8 45-5m61-5q17 5 35 8m19 10q17 6 25 12m514-25q20-14 40-17m25-17 23-10',p.cut,1,.76));
  }
  function fern(p,x,y,angle,scale) {
    const body=lines('M0 0Q9-37 17-63Q27-91 42-113',p.pine,2.3);
    let leaves='';
    for(let i=0;i<12;i++) {
      const t=i/12, yy=-9-i*8.35,xx=2+11*t+23*t*t;
      const span=(Math.sin(Math.PI*(.12+.82*t))*.65+.3)*(38-t*23);
      const reach=decimal(span),tip=decimal(span*.58+4);
      const left='M0 0q-'+decimal(span*.6)+' -2 -'+reach+' -'+tip+'q'+decimal(span*.44)+' 1 '+decimal(span*.72)+' '+decimal(span*.24)+'L0 0Z';
      const right='M0 0q'+decimal(span*.32)+' -10 '+reach+' -'+decimal(span*.67)+'q-'+decimal(span*.17)+' '+decimal(span*.38)+' -'+decimal(span*.64)+' '+decimal(span*.55)+'Z';
      leaves+=shifted(decimal(xx),decimal(yy),path(left,i%4===0?p.leaf:p.pine))+shifted(decimal(xx+1),decimal(yy-2.4),path(right,i%3===0?p.leaf:p.pine));
    }
    return group('transform="translate('+x+' '+y+') rotate('+angle+') scale('+scale+')"',body+leaves);
  }
  function sun(p) {
    const cx=621,cy=98,r=23;
    let engrave='';
    for(let n=0;n<34;n++) {
      const a=n*Math.PI*2/34,inner=r+4+(n%3),outer=r+8+(n*5%9);
      engrave+='M'+decimal(cx+inner*Math.cos(a))+' '+decimal(cy+inner*Math.sin(a))+'L'+decimal(cx+outer*Math.cos(a))+' '+decimal(cy+outer*Math.sin(a));
    }
    return lines(engrave,p.sun,.62,.32)+
      lines('M588 99a33 33 0 0 1 38-34m5 1 7 3m13 17a34 34 0 0 1-4 28m-9 7-5 3',p.sun,.82,.57)+
      '<circle cx="621" cy="98" r="22.8" fill="'+p.sun+'"/>'+
      lines('M598 105q13 1 22 0m2 0 21-.4m-47 4.4q21 1 40-1m2 0h9m-47 4q11 .5 23-.2m2 0 11-.3m-32 4 18-.3',p.light,1.1,.87);
  }
  function cabin(p) {
    return group('transform="translate(584 227) scale(.78)"',
      path('M0 0l9-5 14 1 6 8-21 1Z',p.roof)+path('M2 1l7-4 3 5 15-1v7l-25 1Z',p.paper)+
      path('M5 4h3v4H5Zm12-1h3v3h-3Zm6 0h2v3h-2Z',p.pine)+
      lines('M-4 10l8-1m19-1 9-1',p.shadow,1.2));
  }
  function frame(p) {
    // The narrow stepped reveal is part of the depicted veranda. The app owns the outer frame.
    const dark=p.ledge,edge=p.wood;
    return lines('M8 370V80Q7 48 44 30Q130 3 421 4Q703 3 814 28Q852 41 852 78V370',dark,2)+
      lines('M11 369V78Q10 48 45 32Q139 7 419 7Q709 4 814 31Q849 42 849 78V369',p.paper,1.8)+
      lines(opening,dark,2.2)+lines('M15 365q188 1 416 0q284-1 414 0',p.paper,2)+
      path('M0 368L15 364H845L860 368V378H0Z',edge)+
      path('M0 375Q245 377 407 375T860 375V380H0Z',dark)+
      path('M0 380H860V400H0Z',edge)+
      lines('M0 372q183 1 314 0m35 0q180 0 292-1m29 0 149 1m-806 11q148 1 274-1m17 0q60-1 112 0m37 1 131 0m31 0q110 0 211 1M0 396q230-1 430-1t430 1',dark,.85,.9)+
      lines('M9 22q3 13 1 24q9-12 22-20q-14 2-23-4Zm7 7 8-1m810-7q-1 10 3 18q-9-9-21-12q10 1 18-6Z',dark,1.05,.9)+
      lines('M30 389q10-3 25 0q9 2 24 0m-37 0 12 0m715 0q10-2 22-1q17 3 37 0',dark,.85,.88);
  }
  function definitions(p,id) {
    const clip=(name,d)=>'<clipPath id="'+id+name+'">'+path(d,'black')+'</clipPath>';
    return '<defs>'+clip('view',opening)+clip('far',far)+clip('mid',mid)+clip('field',field)+clip('banks',leftBank+rightBank)+clip('front',front)+
      '<linearGradient id="'+id+'sky" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="'+p.sky+'"/><stop offset="1" stop-color="'+p.mist+'"/></linearGradient>'+
      '<pattern id="'+id+'grain" width="41" height="33" patternUnits="userSpaceOnUse">'+
      lines('M2 5l1.8-.4m9 3 .9.2m11-6 1.1-.3m11 8 2-.2M4 26l1.2-.3m11-10 2-.1m5 12 1.1.1m8-8 1.9-.5',p.grain,.72,.42)+
      lines('M7 16l1.5-.2m20-5 1.1.1m6 19 2-.2m-24 1 1.5-.1',p.paper,.85,.5)+'</pattern></defs>';
  }
  // Pintura personalizada: a mesma imagem atravessa as cinco fases por filtros determinísticos.
  // Nada é pedido de novo ao serviço; a fase continua vindo das pinceladas.
  const customPhases=[
    ['Tela em branco','O papel ainda está quase vazio; a pintura personalizada espera a primeira pincelada.'],
    ['Primeiras pinceladas','Um esboço em grafite marca as linhas principais da pintura personalizada.'],
    ['A forma aparece','As massas da pintura personalizada aparecem em tons apagados.'],
    ['Camadas de cor','A cor chega ao centro da pintura personalizada; as bordas ainda estão em meio-tom.'],
    ['Pintura completa','A pintura personalizada aparece inteira, com todas as cores.']
  ];
  const safeImage=v=>typeof v==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
  // Duotom: a luminância vira uma rampa entre a tinta e o papel da paleta escolhida para a janela.
  function duotone(dark,light) {
    const c=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
    const [d,l]=[c(dark),c(light)];
    return [0,1,2].map(i=>{const k=l[i]-d[i];return [.2126*k,.7152*k,.0722*k,0,d[i]].map(n=>+n.toFixed(4)).join(' ');}).join(' ')+' 0 0 0 1 0';
  }
  function customScene(p,id,s,href) {
    const box='x="15" y="10" width="830" height="356"';
    const img=(attrs='')=>'<image href="'+href+'" '+box+' preserveAspectRatio="xMidYMid slice" '+attrs+'/>';
    const region='filterUnits="userSpaceOnUse" '+box+' color-interpolation-filters="sRGB"';
    const defs='<defs><filter id="'+id+'sketch" '+region+'><feColorMatrix type="saturate" values="0"/>'+
      '<feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true"/>'+
      '<feComponentTransfer><feFuncR type="linear" slope="-5" intercept="1"/><feFuncG type="linear" slope="-5" intercept="1"/><feFuncB type="linear" slope="-5" intercept="1"/></feComponentTransfer>'+
      '<feColorMatrix type="matrix" values="'+duotone(p.shadow,p.paper)+'"/></filter>'+
      '<filter id="'+id+'mass" '+region+'><feColorMatrix type="saturate" values="0"/>'+
      '<feComponentTransfer><feFuncR type="discrete" tableValues=".12 .42 .68 .92"/><feFuncG type="discrete" tableValues=".12 .42 .68 .92"/><feFuncB type="discrete" tableValues=".12 .42 .68 .92"/></feComponentTransfer>'+
      '<feColorMatrix type="matrix" values="'+duotone(p.pine,p.mist)+'"/></filter>'+
      '<filter id="'+id+'ghost" '+region+'><feColorMatrix type="saturate" values="0"/></filter>'+
      '<radialGradient id="'+id+'reveal" cx="430" cy="200" r="330" gradientUnits="userSpaceOnUse"><stop offset=".42" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
      '<mask id="'+id+'center" maskUnits="userSpaceOnUse" x="0" y="0" width="860" height="400"><rect width="860" height="400" fill="url(#'+id+'reveal)"/></mask></defs>';
    let scene='<rect width="860" height="400" fill="'+p.paper+'"/>';
    if(s===0)scene+=img('filter="url(#'+id+'ghost)" opacity=".07"');
    if(s===1)scene+=img('filter="url(#'+id+'sketch)" opacity=".78" style="mix-blend-mode:multiply"');
    if(s===2)scene+=img('filter="url(#'+id+'mass)" opacity=".82"')+img('filter="url(#'+id+'sketch)" opacity=".38" style="mix-blend-mode:multiply"');
    if(s===3)scene+=img('filter="url(#'+id+'mass)" opacity=".9"')+'<g mask="url(#'+id+'center)">'+img()+'</g>';
    if(s===4)scene+=img();
    return defs+scene;
  }
  window.quadrinhoArt = function quadrinhoArt(stage=0,palette='musgo',image='') {
    const s=Number.isInteger(stage)?Math.min(4,Math.max(0,stage)):0;
    const p=Object.hasOwn(palettes,palette)?palettes[palette]:palettes.musgo;
    const id='eq-serra-'+(++impression)+'-';
    const href=safeImage(image);
    if(href){
      const [phase,description]=customPhases[s];
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 400" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="'+id+'t" aria-describedby="'+id+'d" focusable="false" lang="pt-BR" data-custom="true">'+
        '<title id="'+id+'t">Pintura personalizada na janela. '+phase+'.</title><desc id="'+id+'d">'+description+'</desc>'+
        definitions(p,id)+'<rect width="860" height="400" fill="'+p.wood+'"/>'+group('clip-path="url(#'+id+'view)"',customScene(p,id,s,href)+
        '<rect width="860" height="400" fill="url(#'+id+'grain)" opacity="'+(s===4?'.3':'.56')+'"/>')+frame(p)+'</svg>';
    }
    const [phase,description]=phases[s];
    let scene='<rect width="860" height="400" fill="'+p.paper+'"/>';
    if(s>=1) {
      if(s>=2)scene+='<rect width="860" height="211" fill="url(#'+id+'sky)"/>';
      if(s===4) scene+=sun(p);
      scene+=clouds(p,s>=3);
      if(s===1) {
        scene+=lines('M-3 197q27-8 51-17q15-5 32-2q17 2 35-12q17-15 29-12l16 5q16 4 31-14c20-19 18-31 36-38q12-5 20-13l10-2q9 0 20 11l16 12m8 5q10 5 19 0l13-8q14-8 26 3l22 22q14 15 25 12m9-6 11-7q13-8 26 3q27 28 56 13m8-3 17-8q19-10 38-1m10 4q17 7 31-1l19-10q15-6 33 2m13 5 18 5',p.farInk,2,.88)+
          lines('M186 151q23-19 31-34m22-10 9-8m20 0 12 12m58 7q10-2 16 4m68 15 12-2M52 183q11-4 19-2',p.farInk,1,.54)+
          hatch([[199,139,7,4,-3,-11,10,0],[242,111,4,4,-1,-10,11,0],[317,126,6,4,-1.6,-8,9,0]],p.farInk,173);
      } else {
        scene+=ridge(p,id,s)+foldedFlanks(p,id,s)+middle(p,id)+cultivated(p,id,s);
        if(s>=3)scene+=cabin(p)+nearer(p,id,s);
        if(s===4)scene+=lines('M505 272l11 .8m-47 15 11-2m-48 22 14-5m-31 20 9-3m-29 32q8-5 15-6m-15 11 24-7m5-1 6-1m-11 5 13-3',p.light,2.2,.96)+
          lines('M383 92q5-1 8 4q2-6 9-8m12 9q3 0 5 2q2-4 6-5m-22 9q2-1 4 1q2-3 4-3',p.pine,1.45)+
          fern(p,685,370,11,1.1)+fern(p,687,372,-32,.86)+fern(p,697,379,47,.8)+fern(p,79,375,-88,.48);
      }
    }
    scene+='<rect width="860" height="400" fill="url(#'+id+'grain)" opacity=".56"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 400" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="'+id+'t" aria-describedby="'+id+'d" focusable="false" lang="pt-BR">'+
      '<title id="'+id+'t">Uma janela para as serras. '+phase+'.</title><desc id="'+id+'d">'+description+' Paleta '+p.name+'.</desc>'+
      definitions(p,id)+'<rect width="860" height="400" fill="'+p.wood+'"/>'+group('clip-path="url(#'+id+'view)"',scene)+frame(p)+'</svg>';
  };
})();
