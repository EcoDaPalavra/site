(function(){
"use strict";
var box=document.getElementById("santo-do-dia-content");
if(!box)return;
var API="https://api-liturgia-diaria.vercel.app/santo-do-dia";
var SOURCE="https://santo.cancaonova.com/";
function todayKey(){
  var parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  var values={};parts.forEach(function(p){values[p.type]=p.value;});
  return values.year+"-"+values.month+"-"+values.day;
}
function escapeHTML(value){
  return String(value==null?"":value).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
function safeImage(value){
  try{var url=new URL(value,"https://santo.cancaonova.com/");return url.protocol==="https:"?url.href:"";}catch(error){return "";}
}
function render(data,stale){
  var title=String(data.title||"Santo do Dia").trim();
  var date=[data.day,data.month,data.year].filter(Boolean).join(" de ");
  var image=safeImage(data.image);
  var paragraphs=String(data.full_text||"").split(/\n{2,}/).map(function(p){return p.trim();}).filter(Boolean);
  var others=Array.isArray(data.outros_santos)?data.outros_santos.filter(Boolean):[];
  if(!title||(!paragraphs.length&&!image))throw new Error("A fonte retornou um conteúdo incompleto.");
  box.innerHTML='<div class="santo-day-header"><div><p class="eyebrow">Celebração de hoje</p><h2>'+escapeHTML(title)+'</h2><p class="santo-date">'+escapeHTML(date||"Hoje")+'</p>'+(stale?'<p class="santo-date">Exibindo a última informação salva para esta data.</p>':'')+'</div>'+(image?'<img class="santo-day-image" src="'+escapeHTML(image)+'" alt="Imagem de '+escapeHTML(title)+'" loading="eager">':'')+'</div><div class="santo-day-text">'+paragraphs.map(function(p){return '<p>'+escapeHTML(p)+'</p>';}).join("")+'</div>'+(others.length?'<section class="santo-other"><h3>Outros santos e beatos celebrados hoje</h3><ul>'+others.map(function(name){return '<li>'+escapeHTML(name)+'</li>';}).join("")+'</ul></section>':'');
  box.setAttribute("aria-busy","false");
}
function error(message){
  box.innerHTML='<div class="santo-error"><strong>Não foi possível carregar o Santo do Dia.</strong><p>'+escapeHTML(message||"Verifique sua conexão e tente novamente.")+'</p><button type="button" class="site-tool-button" id="santo-retry">Tentar novamente</button><p>Você também pode consultar diretamente a <a href="'+SOURCE+'" target="_blank" rel="noopener noreferrer">página da Canção Nova</a>.</p></div>';
  box.setAttribute("aria-busy","false");
  var retry=document.getElementById("santo-retry");if(retry)retry.addEventListener("click",load);
}
async function load(){
  var key=todayKey(),cacheKey="eco-santo-dia-"+key,cached=null;
  try{cached=JSON.parse(localStorage.getItem(cacheKey)||"null");}catch(error){}
  box.setAttribute("aria-busy","true");
  if(!cached)box.innerHTML='<div class="santo-loading"><span class="santo-spinner" aria-hidden="true"></span><p>Buscando o santo celebrado hoje…</p></div>';
  try{
    var response=await fetch(API,{headers:{"Accept":"application/json"},cache:"no-cache"});
    if(!response.ok)throw new Error("A API respondeu com o status "+response.status+".");
    var payload=await response.json(),data=payload&&payload.today;
    if(!data||data.error||typeof data!=="object")throw new Error("A API não retornou os dados esperados.");
    render(data,false);
    try{localStorage.setItem(cacheKey,JSON.stringify(data));}catch(error){}
  }catch(err){
    if(cached){try{render(cached,true);}catch(renderError){error(err.message);}}
    else error(err.message);
  }
}
load();
})();