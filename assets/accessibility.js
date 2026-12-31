(function(){
"use strict";
var synth=window.speechSynthesis,supported=!!(synth&&window.SpeechSynthesisUtterance),activeStop=null,activePanel=null;
var initialized=new WeakSet();
function textLines(root,panel){
  if(!root)return[];
  var clone=root.cloneNode(true);
  clone.querySelectorAll("script,style,nav,button,input,select,textarea,form,.sidebar,.calendar-panel,.mobile-calendar,.tools-row,.reading-assistant,.bible-chapter-nav,.bible-search,.post-related,.post-tags,.song-tools,.print,.video").forEach(function(n){n.remove();});
  return(clone.innerText||clone.textContent||"").split(/\n+/).map(function(s){return s.replace(/\s+/g," ").trim();}).filter(function(s){return s.length>1;});
}
function initPanel(panel){
  if(initialized.has(panel))return;
  initialized.add(panel);
  var play=panel.querySelector('[data-speech="play"]'),pause=panel.querySelector('[data-speech="pause"]'),stop=panel.querySelector('[data-speech="stop"]'),rate=panel.querySelector('[data-speech="rate"]'),status=panel.querySelector('[data-speech="status"]');
  if(!play||!pause||!stop||!rate||!status)return;
  var root=panel.closest(".celebration")||panel.closest(".post-content")||panel.closest(".bible-reading")||panel.closest(".bible-chapters")||panel.closest(".oracao-detail");
  var chunks=[],index=0,active=false,paused=false,runId=0;
  function update(){play.disabled=active&&!paused;pause.disabled=!active||paused;stop.disabled=!active;pause.textContent=paused?"Continuar":"Pausar";}
  function cancel(message){
    runId++;if(supported)synth.cancel();active=false;paused=false;chunks=[];index=0;
    if(message)status.textContent=message;
    update();
    if(activeStop===cancel){activeStop=null;activePanel=null;}
  }
  function finish(id){
    if(id!==runId)return;
    active=false;paused=false;chunks=[];index=0;status.textContent="Leitura concluída.";update();
    if(activeStop===cancel){activeStop=null;activePanel=null;}
  }
  function speakNext(id){
    if(id!==runId||paused||!active)return;
    if(index>=chunks.length){finish(id);return;}
    var utterance=new SpeechSynthesisUtterance(chunks[index++]);utterance.lang="pt-BR";utterance.rate=Number(rate.value)||1;
    var voices=synth.getVoices(),voice=voices.find(function(v){return/^pt-BR$/i.test(v.lang);})||voices.find(function(v){return/^pt/i.test(v.lang);});
    if(voice)utterance.voice=voice;
    utterance.onend=function(){speakNext(id);};
    utterance.onerror=function(event){if(id!==runId)return;if(event.error!=="canceled"&&event.error!=="interrupted"){status.textContent="Não foi possível continuar a leitura.";finish(id);}};
    synth.speak(utterance);status.textContent="Lendo trecho "+index+" de "+chunks.length+".";
  }
  if(!supported){status.textContent="A leitura em voz alta não está disponível neste navegador.";play.disabled=pause.disabled=stop.disabled=true;return;}
  play.addEventListener("click",function(){
    if(active&&paused){paused=false;synth.resume();update();status.textContent="Leitura retomada.";return;}
    if(activeStop)activeStop("Leitura interrompida para iniciar outra.");
    chunks=textLines(root,panel);
    if(!chunks.length){status.textContent="Não encontrei texto disponível nesta seção.";return;}
    runId++;var id=runId;synth.cancel();index=0;active=true;paused=false;activeStop=cancel;activePanel=panel;update();status.textContent="Preparando leitura…";speakNext(id);
  });
  pause.addEventListener("click",function(){if(!active)return;if(paused){paused=false;synth.resume();status.textContent="Leitura retomada.";}else{paused=true;synth.pause();status.textContent="Leitura pausada.";}update();});
  stop.addEventListener("click",function(){cancel("Leitura interrompida.");});
  rate.addEventListener("change",function(){if(active&&!paused)status.textContent="A nova velocidade será aplicada ao próximo trecho.";});
  window.addEventListener("pagehide",function(){cancel();});
  update();
}
function scan(root){
  if(!root)return;
  if(root.matches&&root.matches(".reading-assistant"))initPanel(root);
  if(root.querySelectorAll)root.querySelectorAll(".reading-assistant").forEach(initPanel);
}

function initSitePreferences(){
  var html=document.documentElement,themeButton=document.querySelector("[data-site-theme]"),fontButtons=document.querySelectorAll("[data-site-font]");
  var scale=1;
  try{var savedTheme=localStorage.getItem("eco-site-theme");if(savedTheme==="dark"||savedTheme==="light")html.setAttribute("data-theme",savedTheme);var savedScale=Number(localStorage.getItem("eco-site-font-scale"));if(savedScale>=0.85&&savedScale<=1.3)scale=savedScale;}catch(error){}
  function applyTheme(){
    var dark=html.getAttribute("data-theme")==="dark";
    if(themeButton){themeButton.setAttribute("aria-pressed",String(dark));themeButton.textContent=dark?"Tema claro":"Tema escuro";themeButton.setAttribute("aria-label",dark?"Ativar tema claro":"Ativar tema escuro");}
    var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",dark?"#202329":"#5369ba");
  }
  function applyScale(){html.style.setProperty("--site-font-scale",String(scale));}
  if(themeButton)themeButton.addEventListener("click",function(){var next=html.getAttribute("data-theme")==="dark"?"light":"dark";html.setAttribute("data-theme",next);try{localStorage.setItem("eco-site-theme",next);}catch(error){}applyTheme();});
  fontButtons.forEach(function(button){button.addEventListener("click",function(){var step=Number(button.getAttribute("data-site-font"))||0;scale=Math.max(.85,Math.min(1.3,Math.round((scale+step*.05)*100)/100));applyScale();try{localStorage.setItem("eco-site-font-scale",String(scale));}catch(error){}});});
  var nav=document.querySelector(".main-nav"),toggle=document.querySelector(".nav-toggle");
  if(nav)nav.addEventListener("click",function(event){if(event.target.closest("[data-site-theme],[data-site-font]")){nav.classList.remove("is-open");if(toggle){toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Abrir menu");}}});
  applyTheme();applyScale();
}
initSitePreferences();
scan(document);
var liturgy=document.getElementById("liturgiaContent");
if(liturgy)new MutationObserver(function(records){if(activePanel&&!document.documentElement.contains(activePanel)&&activeStop)activeStop("A celebração foi alterada.");records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1)scan(node);});});}).observe(liturgy,{childList:true,subtree:true});
})();