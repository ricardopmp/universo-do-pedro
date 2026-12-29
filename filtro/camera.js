'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const {W,H,pronta,ceu,desenhar}=Molduras;
  const video=$('video'), tela=$('foto'), m=$('moldura'), visor=$('visor');
  const ctx=tela.getContext('2d',{alpha:false}), zoom=$('zoom'), dlg=$('aviso');
  const nomes=['Pedro','Foguete','Estrelas'];
  const botoes=[...document.querySelectorAll('[data-opcao]')];
  const pontos=new Map();
  let modo='inicio', modelo=0, versao=0, frente=true, espelhada=true, fluxo, tempo, adiar=false;
  let fonte, origem, escala=1, proporcao=1, dx=0, dy=0, gesto;
  let arquivo, url, edicao=0, aguardaExportar;
  const habilitaShare=(()=>{
    try{return !!navigator.share && !!navigator.canShare?.({files:[new File([' '],'foto.jpg',{type:'image/jpeg'})]})}
    catch{return false}
  })();
  $('compartilha').hidden=!habilitaShare;
  $('stories').hidden=habilitaShare;

  function descartar() {
    clearTimeout(aguardaExportar);edicao++;arquivo=null;
    $('compartilha').disabled=$('salva').disabled=true;
    if(url) URL.revokeObjectURL(url);
    url=null;
    $('download').removeAttribute('href');$('resultado').removeAttribute('src');
  }
  function dialogo(titulo,mensagem,tipo='simples') {
    $('espera').hidden=true;
    $('titulo').textContent=titulo;
    $('mensagem').textContent=mensagem;
    $('alternativas').hidden=tipo!=='alternativas';
    $('recado').hidden=!['foto','ajuda'].includes(tipo);
    $('resultado').hidden=$('area-salvar').hidden=!['foto','moldura'].includes(tipo);
    if(!dlg.open) dlg.showModal();
  }
  function comoPostar() {
    dialogo('Como postar nos Stories','','ajuda');
    const lista=document.createElement('ol');
    ['Tire uma foto ou escolha uma da galeria.','Escolha a moldura e toque em “Salvar foto”. No iPhone, salve a imagem em Fotos.','Abra o Instagram, crie um Story e selecione a foto salva na galeria.'].forEach(txt=>{
      const item=document.createElement('li');item.textContent=txt;lista.append(item)
    });
    $('mensagem').append(lista);
  }
  $('fechar').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{
    const r=dlg.getBoundingClientRect();
    if(e.target===dlg && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dlg.close()
  });
  function ocupar(s) {
    dlg.close();$('status').textContent=s;$('espera').hidden=false;return ++versao;
  }
  function falhaArte() {
    sair();
    dialogo('Faltou carregar a arte','Confira sua conexão e recarregue a página para tentar de novo.');
  }
  function pararContagem() {
    clearInterval(tempo);tempo=null;$('contagem').textContent='';
    for(const id of ['captura','timer','inverter']) $(id).disabled=false;
  }
  function pararCamera() {
    pararContagem();
    if(fluxo) fluxo.getTracks().forEach(t=>t.stop());
    fluxo=null;video.srcObject=null;
  }
  function sair(){
    versao++;pararCamera();descartar();
    fonte=null;ctx.clearRect(0,0,W,H);pontos.clear();gesto=null;
    $('espera').hidden=true;dlg.close();mostrar('inicio');
  }
  function mostrar(proximo) {
    modo=proximo;document.body.dataset.modo=modo;
    $('capa').hidden=modo!=='inicio';$('estudio').hidden=modo==='inicio';
    $('espera').hidden=true;
    $('amostra').hidden=modo!=='amostra';video.hidden=modo!=='camera';tela.hidden=modo!=='edicao';
    for(const nome of ['camera','amostra','edicao']) $(nome+'-acoes').hidden=modo!==nome;
    if(modo!=='inicio') {
      $('etapa').textContent={amostra:'Escolha a moldura',camera:'Câmera da festa',edicao:'Arraste para ajustar'}[modo];
      $('etapa').focus({preventScroll:true});
    }
    window.scrollTo(0,0);
  }
  function selecionar(n) {
    modelo=n;desenhar(n);
    botoes.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
    m.setAttribute('aria-label','Moldura '+nomes[n]);
    if(modo==='edicao') prepararArquivo();
  }
  botoes.forEach((el,i)=>el.onclick=()=>selecionar(i));
  $('volta').onclick=$('cancela').onclick=sair;
  $('previa').onclick=async()=>{
    const id=ocupar('Abrindo as molduras…');
    try{await pronta;if(id!==versao)return;selecionar(modelo);mostrar('amostra')}
    catch{if(id===versao)falhaArte()}
  };
  function erroCamera(texto){
    sair();dialogo('Vamos usar outra opção?',texto,'alternativas')
  }
  async function abrirCamera() {
    const id=ocupar('Permita o uso da câmera no navegador.');
    pararCamera();descartar();fonte=null;
    if(!navigator.mediaDevices?.getUserMedia) {
      erroCamera('Abra o link no Safari ou Chrome. Você também pode tirar uma foto com o celular e aplicar a moldura depois.');return
    }
    try{await pronta}catch{if(id===versao)falhaArte();return}
    if(id!==versao)return;
    try{
      let stream;
      try{
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:frente?'user':'environment'},width:{ideal:1920},height:{ideal:1920}}})
      }catch(err){
        if(err.name!=='OverconstrainedError'||id!==versao)throw err;
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:true})
      }
      if(id!==versao||document.hidden){stream.getTracks().forEach(t=>t.stop());if(id===versao)sair();return}
      fluxo=stream;
      const trilha=stream.getVideoTracks()[0];
      const lado=trilha.getSettings?.().facingMode;
      espelhada=lado?lado==='user':frente;
      video.classList.toggle('selfie',espelhada);
      video.muted=true;video.srcObject=stream;
      trilha.onended=()=>{if(id===versao)erroCamera('A câmera foi interrompida. Tente outra vez ou escolha uma foto da galeria.')};
      selecionar(modelo);mostrar('camera');
      $('captura').disabled=true;
      await video.play();
      if(id!==versao)return;
      $('captura').disabled=false;
      if(lado && frente!==espelhada) {
        frente=espelhada;dialogo('Câmera disponível','O aparelho manteve a mesma câmera. Você pode usá-la ou escolher uma foto da galeria.');
      }
    }catch(e){
      if(id!==versao)return;
      erroCamera(e.name==='NotAllowedError'?'O navegador não liberou a câmera. Você pode permitir o acesso nas configurações ou escolher uma foto salva.':'Feche outros aplicativos que estejam usando a câmera ou abra o link no Safari ou Chrome.')
    }
  }
  $('inverter').onclick=()=>{frente=!frente;abrirCamera()};
  $('timer').onclick=()=>{
    adiar=!adiar;$('timer').setAttribute('aria-pressed',String(adiar));
  };
  $('captura').onclick=()=>{
    if(tempo || !fluxo)return;
    if(!adiar){capturar();return}
    let n=3;
    $('contagem').textContent=n;
    for(const id of ['captura','timer','inverter']) $(id).disabled=true;
    tempo=setInterval(()=>{
      if(--n>0){$('contagem').textContent=n;return}
      pararContagem();capturar();
    },1000)
  };
  function capturar(){
    if(!video.videoWidth || video.readyState<2){
      dialogo('Só um instante','Aguarde até a imagem da câmera aparecer e tente de novo.');return
    }
    try{
      const captura=document.createElement('canvas');
      captura.width=video.videoWidth;captura.height=video.videoHeight;
      const c=captura.getContext('2d');
      if(espelhada){c.translate(captura.width,0);c.scale(-1,1)}
      c.drawImage(video,0,0);
      pararCamera();editar(captura,'camera');
    }catch{erroCamera('Não foi possível capturar a foto. Tente usar a câmera do aparelho.')}
  }
  function escolher(nativa=false) {
    dlg.close();
    if(modo==='camera'){pararCamera();mostrar('amostra')}
    const input=$(nativa?'direta':'arquivo');input.value='';input.click()
  }
  async function abrirFoto(e) {
    const f=e.target.files[0];if(!f)return;
    e.target.value='';
    const id=ocupar('Preparando sua foto…');
    try{await pronta}catch{if(id===versao)falhaArte();return}
    if(id!==versao)return;
    const local=URL.createObjectURL(f);
    try{
      if(/svg|video/i.test(f.type))throw Error();
      const img=new Image();img.src=local;await img.decode();
      if(id!==versao)return;
      if(!img.naturalWidth||!img.naturalHeight)throw Error();
      const t=document.createElement('canvas'),max=Math.min(1,3600/Math.max(img.naturalWidth,img.naturalHeight));
      t.width=Math.max(1,Math.round(img.naturalWidth*max));t.height=Math.max(1,Math.round(img.naturalHeight*max));
      const c=t.getContext('2d');c.fillStyle='#101c41';c.fillRect(0,0,t.width,t.height);
      c.imageSmoothingQuality='high';c.drawImage(img,0,0,t.width,t.height);
      editar(t,'galeria');
    }catch{
      if(id===versao)dialogo('Não consegui abrir a foto','Tente uma imagem JPG, PNG ou WebP. Se ela estiver em HEIC, tente abrir no Safari ou escolher uma captura de tela.','alternativas');
    }finally{URL.revokeObjectURL(local)}
  }
  $('arquivo').onchange=$('direta').onchange=abrirFoto;
  $('nativa').onclick=()=>escolher(true);
  document.querySelectorAll('[data-acao]').forEach(btn=>{
    btn.onclick={camera:abrirCamera,galeria:()=>escolher(),ajuda:comoPostar}[btn.dataset.acao]
  });
  $('outra').onclick=()=>origem==='camera'?abrirCamera():escolher();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && fluxo)sair();
  });
  window.addEventListener('pagehide',()=>{if(fluxo||!$('espera').hidden)sair()});

  const limitar=(v,min,max)=>Math.max(min,Math.min(max,v));
  let preenchimento=1;
  function editar(img,deOnde) {
    origem=deOnde;fonte=img;pontos.clear();gesto=null;
    proporcao=Math.min(W/img.width,H/img.height);
    preenchimento=Math.max(W/img.width,H/img.height)/proporcao;
    zoom.max=String(Math.max(3,preenchimento*2.6));
    escala=origem==='galeria' && preenchimento>1.7 ? 1:preenchimento;
    dx=dy=0;mostrar('edicao');desenhar(modelo);renderizar();
  }
  function renderizar() {
    if(!fonte || modo!=='edicao')return;
    escala=limitar(escala,1,Number(zoom.max));zoom.value=escala;
    const w=fonte.width*proporcao*escala, h=fonte.height*proporcao*escala;
    const lx=Math.abs(w-W)/2, ly=Math.abs(h-H)/2;
    dx=limitar(dx,-lx,lx);dy=limitar(dy,-ly,ly);
    ctx.imageSmoothingQuality='high';
    if(escala<preenchimento+.00001) {
      const fator=H/ceu.height;
      ctx.drawImage(ceu,(W-ceu.width*fator)*.5,0,ceu.width*fator,H);
    }
    ctx.drawImage(fonte,(W-w)*.5+dx,(H-h)*.5+dy,w,h);
    $('encaixe').textContent=escala<1.002?'Preencher':'Encaixar';
    prepararArquivo()
  }
  $('encaixe').onclick=()=>{escala=escala<1.002?preenchimento:1;dx=dy=0;renderizar()};
  $('centraliza').onclick=()=>{dx=dy=0;renderizar()};
  zoom.oninput=()=>{escala=Number(zoom.value);renderizar()};
  function coordenadas(e){
    const rect=visor.getBoundingClientRect();
    return {x:W*((e.clientX-rect.left)/rect.width-.5),y:H*((e.clientY-rect.top)/rect.height-.5)}
  }
  function medir() {
    const [a,b]=pontos.values();
    if(!a)return null;
    if(!b)return {x:a.x,y:a.y,d:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  visor.onpointerdown=e=>{
    if(modo!=='edicao'||pontos.size>=2)return;
    visor.setPointerCapture(e.pointerId);
    pontos.set(e.pointerId,coordenadas(e));gesto=medir();
  };
  visor.onpointermove=e=>{
    if(!pontos.has(e.pointerId)||!gesto)return;
    pontos.set(e.pointerId,coordenadas(e));
    const p=medir(), s=gesto.d?limitar(escala*p.d/gesto.d,1,+zoom.max):escala;
    dx=p.x-(gesto.x-dx)*s/escala;dy=p.y-(gesto.y-dy)*s/escala;
    escala=s;gesto=p;renderizar();
  };
  visor.onlostpointercapture=visor.onpointercancel=visor.onpointerup=e=>{
    pontos.delete(e.pointerId);gesto=medir()
  };

  // A imagem nunca sai do navegador sem uma ação de quem tirou a foto.
  function prepararArquivo(){
    descartar();const id=edicao;
    aguardaExportar=setTimeout(()=>{
      if(id!==edicao||modo!=='edicao')return;
      const out=document.createElement('canvas');out.width=W;out.height=H;
      const c=out.getContext('2d',{alpha:false});c.drawImage(tela,0,0);c.drawImage(m,0,0);
      out.toBlob(blob=>{
        out.width=out.height=1;
        if(id!==edicao)return;
        if(!blob){dialogo('Não foi possível salvar','Tente escolher uma foto menor ou feche outras abas do navegador.');return}
        arquivo=new File([blob],'Universo-do-Pedro-'+Date.now()+'.jpg',{type:'image/jpeg'});
        $('salva').disabled=$('compartilha').disabled=false;
      },'image/jpeg',.96)
    },105);
  }
  function salvar(f,soMoldura=false) {
    if(!f)return;
    if(url)URL.revokeObjectURL(url);
    url=URL.createObjectURL(f);
    $('resultado').src=url;$('download').href=url;$('download').download=f.name;
    const ios=/iPhone|iPod|iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    $('dica').textContent=ios?'Mantenha o dedo sobre a imagem e escolha salvar em Fotos.':'Se a imagem não aparecer na galeria, procure na pasta Downloads ou mantenha o dedo sobre a foto para salvá-la.';
    dialogo(soMoldura?'Moldura em PNG':'Foto pronta!',
      soMoldura?'O centro é transparente para você colocar a moldura sobre outra foto.':'Abra os Stories do Instagram e escolha a foto salva na galeria.',
      soMoldura?'moldura':'foto');
    if(!ios)$('download').click()
  }
  $('salva').onclick=()=>salvar(arquivo);
  $('compartilha').onclick=async()=>{
    if(!arquivo)return;
    try{await navigator.share({files:[arquivo]})}
    catch(e){if(e.name!=='AbortError')salvar(arquivo)}
  };
  $('transparente').onclick=()=>{
    const n=modelo;
    m.toBlob(blob=>{
      if(modo!=='amostra'||n!==modelo)return;
      if(!blob){dialogo('Tente outra vez','Não foi possível gerar esta moldura.');return}
      salvar(new File([blob],'Moldura-'+nomes[n]+'.png',{type:'image/png'}),true);
    },'image/png');
  };
})();
