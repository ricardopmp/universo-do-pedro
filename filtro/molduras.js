// A mesma camada é usada na câmera, no editor e no arquivo final.
'use strict';
const Molduras = (() => {
  const W = 1080, H = 1920, ouro = '#ffda84', azul = '#102557';
  const imagem = (nome) => {
    const img = new Image();
    img.src = './assets/' + nome + '.webp';
    return img;
  };
  const pedro = document.getElementById('mascote');
  const astros = imagem('astros'), ceu = imagem('galaxia');
  const pronta = Promise.all([
    pedro.decode(), astros.decode(), ceu.decode(),
    document.fonts.load('700 120px Fredoka'), document.fonts.load('600 50px Fredoka'),
    document.fonts.load('700 30px Nunito')
  ]);
  pronta.catch(() => {});
  const c = document.getElementById('moldura').getContext('2d');
  const obj = {planeta:[0,0,769,724],foguete:[775,0,687,724],estrela:[1462,0,710,724]};
  function astro(nome,x,y,l,angulo=0) {
    const [sx,sy,sw,sh] = obj[nome], a = l * sh/sw;
    c.save();c.translate(x,y);c.rotate(angulo);c.shadowColor='#18205060';c.shadowBlur=l*.055;
    c.shadowOffsetY=l*.025;
    c.drawImage(astros,sx,sy,sw,sh,-l/2,-a/2,l,a);c.restore();
  }
  function brilho(x,y,t,cor='#fff',rot=0) {
    c.save();c.translate(x,y);c.rotate(rot);c.scale(t,t);c.fillStyle=cor;
    c.beginPath();c.moveTo(0,-1);
    c.bezierCurveTo(.1,-.19,.14,-.12,.8,0);c.bezierCurveTo(.14,.12,.1,.19,0,1);
    c.bezierCurveTo(-.1,.19,-.14,.12,-.8,0);c.bezierCurveTo(-.14,-.12,-.1,-.19,0,-1);
    c.fill();c.restore();
  }
  function campo(count,tom,seed) {
    let state=seed;
    const r=()=>{state=state*16807%2147483647;return state/2147483647};
    for(let k=0;k<count;k++) {
      const s=r(), x=r()*W, y=k%2?H-s*s*362:s*s*266;
      c.fillStyle=k%4===1?ouro:tom;
      c.globalAlpha=.3+.7*r();
      if(k%10===0) brilho(x,y,6+r()*13,c.fillStyle);
      else {c.beginPath();c.arc(x,y,r()*2.7+.5,0,Math.PI*2); c.fill()}
    }
    c.globalAlpha=1;
  }
  // As faixas do céu só ocupam as extremidades do retrato.
  function galaxia(acima,abaixo) {
    c.save();
    c.drawImage(ceu,0,0,W,W*ceu.height/ceu.width);
    c.drawImage(ceu,0,H-W*ceu.height/ceu.width,W,W*ceu.height/ceu.width);
    c.globalCompositeOperation='destination-in';
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#fff');g.addColorStop(acima*.42/H,'#ffffffbf');
    g.addColorStop(acima/H,'#ffffff00');g.addColorStop(1-abaixo/H,'#ffffff00');
    g.addColorStop(1-abaixo*.38/H,'#ffffffd9');g.addColorStop(1,'#fff');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    c.restore();
  }
  function linha(cor,grossura,dados) {
    c.strokeStyle=cor;c.lineWidth=grossura;c.stroke(new Path2D(dados));
  }
  function marca(x,y,tam,rot=-.08,dourada=false) {
    c.save();c.translate(x,y);c.rotate(rot);c.scale(tam/350,tam/350);
    c.textAlign='center';c.lineJoin='round';c.lineCap='round';c.miterLimit=1;
    c.shadowBlur=17;c.shadowColor='#060f3bcc';c.shadowOffsetY=5;
    function letra(txt,f,y,cor,borda) {
      c.font=f;c.strokeStyle=azul;c.lineWidth=borda;c.strokeText(txt,0,y);
      c.save();c.shadowColor='transparent';
      c.fillStyle='#253d7a';c.fillText(txt,0,y+2.4);c.fillStyle=cor;c.fillText(txt,0,y);c.restore();
    }
    letra('O Universo do','600 37px Fredoka',-46,'#fff',5);
    let tinta=c.createLinearGradient(0,-27,0,58);
    tinta.addColorStop(0,dourada?'#fff2bd':'#fff');tinta.addColorStop(.75,dourada?'#ffd06b':'#f1f6ff');tinta.addColorStop(1,dourada?'#ffb252':'#cbddff');
    letra('Pedro','700 110px Fredoka',44,tinta,7);
    c.shadowBlur=5;
    c.fillStyle=ouro;c.fill(new Path2D('M-132 30 C-231 121 135 73 164 -5 C116 71 -184 91 -132 30Z'));
    brilho(163,-5,22,ouro);brilho(-149,-25,13,ouro);brilho(120,57,9);
    letra('1 aninho','600 31px Fredoka',108,'#fff',4);
    brilho(-77,98,6.5,ouro);brilho(77,98,6.5,ouro);
    c.restore();
  }
  function classica(){
    galaxia(311,508);
    campo(152,'#e8f4ff',48);
    c.save();
    linha('#ffe5aab8',2.5,'M-80 400 Q45 315 127 179 Q190 58 453 -29');
    linha('#e5c6fb8c',1.8,'M-74 444 Q138 129 489 -20');
    astro('planeta',137,207,320,.15);
    brilho(279,71,18,ouro);brilho(328,193,27);brilho(98,376,29,ouro);
    brilho(40,453,13);brilho(843,194,15,ouro);brilho(1024,383,26);
    astro('estrela',950,201,143,.23);
    astro('estrela',875,318,59,-.16);
    brilho(966,290,18,ouro);brilho(73,1042,24);brilho(1006,738,24,ouro);
    brilho(1032,699,11);brilho(38,1095,12,ouro);
    linha('#e5d9ffa1',2,'M-95 1845 C126 2059 986 1892 1125 1531');
    linha('#ffcf7f97',3,'M-39 1885 C299 2021 1065 1720 1150 1510');
    brilho(100,1360,26,ouro);brilho(394,1540,22);brilho(984,1442,15);
    brilho(1010,1414,31,ouro);brilho(813,1819,22);brilho(902,1776,13,ouro);
    c.shadowColor='#080e3370';c.shadowBlur=25;c.shadowOffsetY=8;
    c.drawImage(pedro,35,1260,343,343*pedro.naturalHeight/pedro.naturalWidth);
    c.restore();
    marca(700,1504,584,-.082);
  }
  function viagem(){
    galaxia(470,456);
    campo(175,'#cfdeff',501);
    marca(535,297,536,-.07,true);
    brilho(130,246,29,ouro);brilho(168,294,14);brilho(915,140,29,ouro);
    brilho(960,351,37);brilho(82,550,20);brilho(54,514,9,ouro);
    brilho(999,1107,26,ouro);brilho(1041,1059,11);
    c.save();c.lineCap='round';
    const pista='M-58 1678 C216 1536 571 1919 591 1680 C603 1542 368 1612 489 1735 C562 1814 671 1763 834 1513';
    c.setLineDash([17,22]);linha('#fff7d9',5,pista);c.setLineDash([]);
    c.shadowBlur=26;c.shadowColor=ouro;linha(ouro,5,'M608 1771 Q690 1734 828 1531');
    c.restore();
    astro('planeta',121,1700,401,.02);astro('foguete',888,1464,358,-.125);
    brilho(358,1580,25);brilho(622,1483,15,ouro);brilho(919,1711,23,ouro);
    brilho(370,1805,17,ouro);brilho(740,1807,17);brilho(817,1823,34,ouro);
  }
  function luz(){
    const cor='#ffe2a1';
    c.save();
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#090e32a6');g.addColorStop(.21,'#090e3200');g.addColorStop(.71,'#090e3200');g.addColorStop(1,'#090e32b0');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    campo(96,'#fff4d8',996);
    c.shadowColor='#1a163f9e';c.shadowBlur=8;
    for(const [x,y,t,a] of [[88,312,127,-.15],[234,171,92,.14],[884,213,151,.21],[998,377,76,-.24]]) {
      linha(cor,2.8,'M'+x+' -4 V'+(y-t*.34));
      astro('estrela',x,y,t,a);
    }
    for(const [i,x,y,t] of [[0,200,435,24],[1,66,761,13],[2,368,199,21],[3,706,103,26],[4,924,548,23],[5,1003,935,16],[6,65,1320,29],[7,128,1250,14],[8,945,1352,25],[9,878,1282,11]]) {
      brilho(x,y,t,i%3===0?'#fff':cor);
    }
    c.translate(540,1544);c.rotate(-.19);
    c.strokeStyle=cor;c.lineWidth=2.5;
    c.beginPath();c.ellipse(0,0,479,189,0,0,Math.PI*2);c.stroke();
    c.rotate(.08);c.lineWidth=1.5;c.beginPath();c.ellipse(0,0,469,199,0,0,Math.PI*2);c.stroke();
    c.restore();
    astro('estrela',115,1613,123,-.26);astro('estrela',971,1470,104,.16);
    brilho(245,1401,25,cor);brilho(767,1686,29,cor);brilho(800,1722,12);
    marca(540,1510,578,-.07,true);
  }
  function desenhar(idx){
    c.clearRect(0,0,W,H);c.save();c.imageSmoothingQuality='high';
    [classica,viagem,luz][idx]();c.restore();
  }
  return {W,H,pronta,ceu,desenhar};
})();
