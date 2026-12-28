(function(){
"use strict";
var box=document.getElementById("santo-do-dia-content");
if(!box)return;
var API="https://api-liturgia-diaria.vercel.app/santo-do-dia";
var SOURCE="https://santo.cancaonova.com/";
var SECTION_LABELS=["Origens","Ato dos Apóstolos","Discurso","Páscoa","Igreja de Saint-Étienne","Minha oração","Oração","Fonte"];
function todayKey(){
  var parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  var values={};parts.forEach(function(p){values[p.type]=p.value;});
  return values.year+"-"+values.month+"-"+values.day;
}
function escapeHTML(value){
  return String(value==null?"":value).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
function textOnly(value){
  return String(value==null?"":value)
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/p\s*>/gi,"\n\n")
    .replace(/<[^>]*>/g," ")
    .replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/[ \t]+/g," ").replace(/\n[ \t]+/g,"\n").trim();
}
function safeImage(value){
  try{
    var url=new URL(value,"https://santo.cancaonova.com/");
    if(url.protocol!=="https:"||! /\\.(?:jpe?g|png|webp|avif|gif)$/i.test(url.pathname))return "";
    if(/(?:icon-x-extwitter|twitter|x-logo|social)/i.test(url.pathname))return "";
    return url.href;
  }catch(error){return "";}
}
function sectionize(value){
  var source=textOnly(value),pattern=new RegExp("(^|\\n|\\s)(" + SECTION_LABELS.join("|") + ")\\s*:?\\s*","gi");
  var matches=[],m;
  while((m=pattern.exec(source))!==null){
    var label=m[2],start=m.index+m[0].length;
    matches.push({label:label,start:start,index:m.index});
  }
  if(!matches.length)return source.split(/\n{2,}/).map(function(x){return {label:"",text:x.trim()};}).filter(function(x){return x.text;});
  var out=[],first=source.slice(0,matches[0].index).trim();
  if(first)out.push({label:"",text:first});
  matches.forEach(function(item,i){
    var end=i+1<matches.length?matches[i+1].index:source.length;
    var body=source.slice(item.start,end).trim();
    if(body)out.push({label:item.label,text:body});
  });
  return out;
}
function paragraphMarkup(text){
  var safe=escapeHTML(text);
  if(/^["“‘]/.test(text))return '<blockquote class="santo-quote"><p>'+safe+'</p></blockquote>';
  return '<p>'+safe+'</p>';
}
function render(data,stale){
  var title=String(data.title||data.nome||"Santo do Dia").trim();
  var date=[data.day,data.month,data.year].filter(Boolean).join(" de ");
  var image=safeImage(data.image||data.imagem);
  var sections=sectionize(data.full_text||data.texto||data.description||"");
  var others=Array.isArray(data.outros_santos)?data.outros_santos.map(function(item){return typeof item==="string"?item:(item&& (item.name||item.nome||item.title))||"";}).filter(Boolean):[];
  if(!title||(!sections.length&&!image))throw new Error("A fonte retornou um conteúdo incompleto.");
  var body=sections.map(function(item){
    return item.label
      ? '<section class="santo-story-section"><h2>'+escapeHTML(item.label)+'</h2>'+paragraphMarkup(item.text)+'</section>'
      : '<div class="santo-story-section">'+paragraphMarkup(item.text)+'</div>';
  }).join("");
  box.innerHTML=
    '<article class="santo-editorial">'+
      '<header class="santo-editorial-head"><div class="santo-editorial-heading"><p class="eyebrow">Santoral · Celebração de hoje</p><h2>'+escapeHTML(title)+'</h2><p class="santo-date">'+escapeHTML(date||"Hoje")+'</p>'+(stale?'<p class="santo-stale-note">Exibindo a última informação salva para esta data.</p>':'')+'</div>'+
      (image?'<figure class="santo-portrait"><img class="santo-day-image" src="'+escapeHTML(image)+'" alt="Imagem de '+escapeHTML(title)+'" loading="eager"><figcaption>Memória litúrgica de hoje</figcaption></figure>':'')+'</header>'+
      '<div class="santo-story">'+body+'</div>'+
      (others.length?'<section class="santo-other"><p class="eyebrow">Também celebrados hoje</p><h2>Outros santos e beatos</h2><ul>'+others.map(function(name){return '<li>'+escapeHTML(name)+'</li>';}).join("")+'</ul></section>':'')+
    '</article>';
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
  if(!cached)box.innerHTML='<div class="santo-loading"><span class="santo-spinner" aria-hidden="true"></span><p>Preparando a celebração de hoje…</p></div>';
  try{
    var response=await fetch(API,{headers:{"Accept":"application/json"},cache:"no-cache"});
    if(!response.ok)throw new Error("A API respondeu com o status "+response.status+".");
    var payload=await response.json(),data=payload&&(payload.today||payload.data||payload.santo||(payload.title?payload:null));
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