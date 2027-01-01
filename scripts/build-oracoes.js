const fs = require("node:fs");
const path = require("node:path");
const OUT = path.resolve("dist");
const SITE = "https://ecodapalavra.com.br";
const BASE = String(process.env.BASE_PATH || "/site/").replace(/^\/?/, "/").replace(/\/?$/, "/");
const PRAYERS = [
  ["oracao-eucaristica-i","Oração Eucarística I — Cânon Romano","Oração Eucarística I ou Cânon Romano."],
  ["oracao-eucaristica-ii","Oração Eucarística II","Oração Eucarística II."],
  ["oracao-eucaristica-iii","Oração Eucarística III","Oração Eucarística III."],
  ["oracao-eucaristica-iv","Oração Eucarística IV","Oração Eucarística IV."],
  ["oracao-eucaristica-v","Oração Eucarística V","Oração Eucarística V."],
  ["oracao-eucaristica-reconciliacao-i","Oração Eucarística sobre a Reconciliação I","Oração Eucarística sobre a Reconciliação I."],
  ["oracao-eucaristica-reconciliacao-ii","Oração Eucarística sobre a Reconciliação II","Oração Eucarística sobre a Reconciliação II."],
  ["oracao-eucaristica-diversas-circunstancias-i","Oração Eucarística para diversas circunstâncias I","A Igreja a caminho da unidade."],
  ["oracao-eucaristica-diversas-circunstancias-ii","Oração Eucarística para diversas circunstâncias II","Deus conduz sua Igreja no caminho da salvação."],
  ["oracao-eucaristica-diversas-circunstancias-iii","Oração Eucarística para diversas circunstâncias III","Jesus, caminho para o Pai."],
  ["oracao-eucaristica-diversas-circunstancias-iv","Oração Eucarística para diversas circunstâncias IV","Jesus que passa fazendo o bem."],
  ["oracao-eucaristica-criancas-i","Oração Eucarística para Missa com as crianças I","Oração Eucarística para Missa com as crianças I."],
  ["oracao-eucaristica-criancas-ii","Oração Eucarística para Missa com as crianças II","Oração Eucarística para Missa com as crianças II."],
  ["oracao-eucaristica-criancas-iii","Oração Eucarística para Missa com as crianças III","Oração Eucarística para Missa com as crianças III."]
];
function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data,"utf8");}
function esc(v){return String(v||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function extract(html,start,end){const a=html.indexOf(start);if(a<0)throw Error("Layout não encontrado: "+start);const b=html.indexOf(end,a);if(b<0)throw Error("Fechamento não encontrado: "+end);return html.slice(a,b+end.length);}
function main(){
 const home=fs.readFileSync(path.join(OUT,"index.html"),"utf8");
 const header=extract(home,'<div class="topline">','</header>');
 const footer=extract(home,'<footer class="site-footer">','</footer>');
 const sidebar=extract(home,'<aside class="site-sidebar"','</aside>');
 const css='.oracoes-intro{max-width:850px;margin:38px auto 28px}.oracoes-intro h1{font:400 clamp(32px,5vw,46px)/1.15 Georgia,serif;margin:0 0 12px}.oracoes-intro p{color:var(--muted);font-size:16px;line-height:1.8}.oracoes-breadcrumb{margin:24px 0;color:var(--muted);font:12px/1.5 var(--sans)}.oracoes-breadcrumb ol{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0}.oracoes-breadcrumb a{color:var(--blue)}.oracoes-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:16px}.oracoes-grid>.oracao-card{box-sizing:border-box;width:100%;max-width:none;min-width:0;height:100%;margin:0;display:flex;flex-direction:column;align-items:flex-start}.oracoes-grid>.oracao-card .oracao-link{margin-top:auto;padding-top:18px}.oracao-card,.oracao-detail{padding:clamp(18px,3vw,28px);background:var(--white);border:1px solid var(--line);border-radius:8px;min-width:0}.oracao-card h2,.oracao-detail h1{font:400 clamp(25px,4vw,38px)/1.2 var(--serif);margin:8px 0}.oracao-card h2 a{text-decoration:none}.oracao-card p,.oracao-detail p{color:var(--muted);font-size:calc(15px * var(--site-font-scale,1));font-family:var(--sans);line-height:1.8}.oracao-number{color:var(--gold-dark)!important;font:700 10px var(--sans)!important;letter-spacing:1px}.oracao-link{display:inline-flex;gap:8px;margin-top:8px;color:var(--blue);font:700 12px var(--sans);text-decoration:none}.oracao-texto{max-width:820px;margin:28px auto;font-family:var(--serif);font-size:calc(18px * var(--site-font-scale,1));line-height:1.9;color:var(--text)}.oracao-paragrafo{margin:0 0 1.1em!important;color:inherit!important;font:inherit!important;line-height:inherit!important}.oracao-interlocutor{font-family:var(--sans);font-size:.82em;letter-spacing:.02em;color:#a5232b!important;font-weight:700}.oracao-vermelho{color:#a5232b!important}.oracao-cruz{font-weight:700}.oracao-paragrafo.oracao-resposta{font-weight:700!important}.oracao-resposta .oracao-interlocutor{font-weight:700!important}.oracao-rubrica{display:flex;flex-direction:column;gap:7px;margin:1.6em 0;text-align:center;font-family:var(--sans);font-size:calc(13px * var(--site-font-scale,1));line-height:1.55;color:var(--muted)}.oracao-rubrica p{margin:0!important;color:inherit!important;font:inherit!important}.oracao-rubrica__linha{display:block;width:100%;height:1px;background:var(--gold);opacity:.8}.oracao-silenciosa{margin:0 0 1.2em;padding:12px 16px;border-left:2px solid var(--line);background:var(--paper);color:var(--muted);font-family:var(--sans);font-size:.88em;line-height:1.7}.oracao-silenciosa p{margin:0!important;color:inherit!important;font:inherit!important}.oracao-silenciosa__label{display:block;margin-bottom:5px;color:var(--muted);font-size:.76em;font-weight:700;letter-spacing:.04em;text-transform:uppercase}.oracao-em-preparacao{padding:18px;border-left:3px solid var(--gold);background:var(--paper)}.oracao-credit{margin-top:28px;padding-top:16px;border-top:1px solid var(--line);font-size:13px!important}.oracoes-main a:focus-visible{outline:3px solid #b77a16;outline-offset:4px}@media(max-width:650px){.oracoes-grid{grid-template-columns:1fr}.oracoes-intro{margin:28px auto 20px}}@media print{.site-header,.site-footer,.site-sidebar,.reading-assistant{display:none!important}}html[data-theme=dark] .oracao-card,html[data-theme=dark] .oracao-detail{background:#232832!important;color:#e8e6e1!important;border-color:#414854!important}html[data-theme=dark] .oracao-card p,html[data-theme=dark] .oracao-detail p{color:#e8e6e1!important}html[data-theme=dark] .oracao-source{background:#1d222b!important}';
 write(path.join(OUT,"assets/oracoes.css"),css);
 const read='<section class="reading-assistant" aria-label="Leitura em voz alta"><div class="reading-assistant__title">Ouvir oração</div><div class="reading-assistant__controls"><button type="button" data-speech="play">Ouvir</button><button type="button" data-speech="pause" disabled>Pausar</button><button type="button" data-speech="stop" disabled>Parar</button><label>Velocidade <select data-speech="rate"><option value="0.8">0,8×</option><option value="1" selected>1×</option><option value="1.2">1,2×</option><option value="1.5">1,5×</option></select></label></div><p class="reading-assistant__status" data-speech="status" aria-live="polite">A leitura usa a voz disponível no dispositivo.</p></section>';
 function page(title,desc,url,body,type,extra){
  const schema=Object.assign({"@context":"https://schema.org","@type":type||"WebPage","name":title,"description":desc,"url":url,"inLanguage":"pt-BR","isPartOf":{"@type":"WebSite","name":"Eco da Palavra","url":SITE+"/"}},extra||{});
  const head='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#5369ba"><meta name="robots" content="index,follow,max-image-preview:large"><title>'+esc(title)+' | Eco da Palavra</title><meta name="description" content="'+esc(desc.slice(0,160))+'"><link rel="canonical" href="'+url+'"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Eco da Palavra"><meta property="og:title" content="'+esc(title)+' | Eco da Palavra"><meta property="og:description" content="'+esc(desc.slice(0,160))+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/655a8-logo-eco-da-palavra-para-shared.png"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="'+BASE+'assets/style.css"><link rel="stylesheet" href="'+BASE+'assets/accessibility.css"><link rel="stylesheet" href="'+BASE+'assets/oracoes.css"><script src="'+BASE+'assets/accessibility.js" defer></script><script src="'+BASE+'assets/songs.js" defer></script><script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,"\\u003c")+'</script>';
  const nav='<script>(function(){var b=document.querySelector(".nav-toggle"),n=document.getElementById("main-nav");if(b&&n)b.addEventListener("click",function(){var o=b.getAttribute("aria-expanded")==="true";b.setAttribute("aria-expanded",String(!o));n.classList.toggle("is-open",!o);});})();</script>';
  return '<!doctype html><html lang="pt-BR"><head>'+head+'</head><body><a class="skip-link" href="#main-content">Pular para o conteúdo</a>'+header+'<div class="site-layout"><main class="container" id="main-content" tabindex="-1">'+body+'</main>'+sidebar+'</div>'+footer+nav+'</body></html>';
 }
 const crumb='<nav class="oracoes-breadcrumb" aria-label="Você está em"><ol><li><a href="'+BASE+'">Início</a></li><li aria-hidden="true">/</li><li><a href="'+BASE+'oracoes/">Orações</a></li>';
 const rootDesc="Orações católicas para a vida de fé, a oração pessoal e a participação na liturgia.";
 const rootBody=crumb.replace('<li><a href="'+BASE+'oracoes/">Orações</a></li>','<li><span aria-current="page">Orações</span></li>')+'</ol></nav><header class="oracoes-intro"><p class="eyebrow">Vida de oração</p><h1>Orações</h1><p>Um espaço dedicado às orações da Igreja e à espiritualidade cristã. Novas categorias poderão ser acrescentadas futuramente.</p></header><section class="oracao-card"><p class="oracao-number">LITURGIA</p><h2><a href="'+BASE+'oracoes/oracao-eucaristica/">Oração Eucarística</a></h2><p>Referências das Orações Eucarísticas do Missal Romano.</p><a class="oracao-link" href="'+BASE+'oracoes/oracao-eucaristica/">Acessar Orações Eucarísticas →</a></section>';
 write(path.join(OUT,"oracoes/index.html"),page("Orações",rootDesc,SITE+"/oracoes/",rootBody,"CollectionPage",{"mainEntity":{"@type":"ItemList","itemListElement":[{"@type":"ListItem","position":1,"name":"Oração Eucarística","url":SITE+"/oracoes/oracao-eucaristica/"}]}}));
 const catDesc="As 14 Orações Eucarísticas do Missal Romano: I a V, Reconciliação, diversas circunstâncias e Missas com crianças.";
 const cards=PRAYERS.map((p,i)=>'<article class="oracao-card"><p class="oracao-number">MISSAL ROMANO · '+String(i+1).padStart(2,"0")+'</p><h2><a href="'+BASE+'oracoes/oracao-eucaristica/'+p[0]+'/">'+p[1]+'</a></h2><p>'+p[2]+'</p><a class="oracao-link" href="'+BASE+'oracoes/oracao-eucaristica/'+p[0]+'/">Consultar referência →</a></article>').join("");
 const catBody=crumb+'<li aria-hidden="true">/</li><li><span aria-current="page">Oração Eucarística</span></li></ol></nav><header class="oracoes-intro"><p class="eyebrow">Missal Romano</p><h1>Oração Eucarística</h1><p>As Orações Eucarísticas estão no centro da Liturgia Eucarística. Cada texto será apresentado em sequência contínua, com as rubricas delimitadas por linhas próprias.</p></header><div class="oracoes-grid">'+cards+'</div>';
 write(path.join(OUT,"oracoes/oracao-eucaristica/index.html"),page("Oração Eucarística — Missal Romano",catDesc,SITE+"/oracoes/oracao-eucaristica/",catBody,"CollectionPage",{"mainEntity":{"@type":"ItemList","itemListElement":PRAYERS.map((p,i)=>({"@type":"ListItem","position":i+1,"name":p[1],"url":SITE+"/oracoes/oracao-eucaristica/"+p[0]+"/"}))}}));
 function renderInline(text){
  const pattern=/(\([^()]*\)|†|\bOu:|\bN\.)/g;
  return String(text||"").split(pattern).map((part)=>{
   if(!part)return "";
   if(/^\([^()]*\)$/.test(part))return '<span class="oracao-vermelho">'+esc(part)+'</span>';
   if(part==="†")return '<span class="oracao-vermelho oracao-cruz" aria-label="sinal da cruz">†</span>';
   if(part==="Ou:")return '<span class="oracao-vermelho">Ou:</span>';
   if(part==="N.")return '<span class="oracao-vermelho">N.</span>';
   return esc(part);
  }).join("");
 }
 function renderSegments(segments){
  if(!Array.isArray(segments)||!segments.length)return '<p class="oracao-em-preparacao">O texto desta oração está sendo preparado para publicação. A versão final manterá a sequência integral do Missal e identificará as rubricas em linhas próprias.</p>';
  return '<div class="oracao-texto">'+segments.map((segment)=>{
   if(segment.type==="rubrica"){
    const label=segment.label||"Rubrica";
    return '<div class="oracao-rubrica" role="note" aria-label="Rubrica litúrgica"><span class="oracao-rubrica__linha" aria-hidden="true"></span><p><strong class="oracao-vermelho">'+esc(label)+'</strong>'+(segment.text?' — <span class="oracao-vermelho">'+renderInline(segment.text)+'</span>':'')+'</p><span class="oracao-rubrica__linha" aria-hidden="true"></span></div>';
   }
   if(segment.type!=="texto")return "";
   if(segment.variant==="silenciosa")return '<div class="oracao-silenciosa" role="note"><span class="oracao-silenciosa__label">Oração do sacerdote em silêncio</span><p>'+renderInline(segment.text||"")+"</p></div>";
   const response=segment.who==="T" || segment.who==="T.";
   return '<p class="oracao-paragrafo'+(response?' oracao-resposta':'')+'">'+(segment.who?'<strong class="oracao-interlocutor">'+esc(segment.who)+':</strong> ':'')+renderInline(segment.text||"")+'</p>';
  }).join("")+'</div>';
 }
 const communionPath=path.join(__dirname,"..","data","rito-comunhao.json");
 const communionData=fs.existsSync(communionPath)?JSON.parse(fs.readFileSync(communionPath,"utf8")):{segments:[]};
 for(const p of PRAYERS){
  const url=SITE+"/oracoes/oracao-eucaristica/"+p[0]+"/";
  const dataPath=path.join(__dirname,"..","data","oracoes-eucaristicas",p[0]+".json");
  let prayerData={segments:[]};
  if(fs.existsSync(dataPath))prayerData=JSON.parse(fs.readFileSync(dataPath,"utf8"));
  const body=crumb+'<li aria-hidden="true">/</li><li><a href="'+BASE+'oracoes/oracao-eucaristica/">Oração Eucarística</a></li><li aria-hidden="true">/</li><li><span aria-current="page">'+p[1]+'</span></li></ol></nav><article class="oracao-detail"><p class="eyebrow">Missal Romano · Liturgia Eucarística</p><h1>'+p[1]+'</h1>'+read+renderSegments(prayerData.segments)+'<section class="oracao-comunhao" aria-labelledby="rito-comunhao-titulo"><h2 id="rito-comunhao-titulo">Ritos da Comunhão</h2>'+renderSegments(communionData.segments)+'</section><p class="oracao-credit">Texto organizado para acompanhamento litúrgico. As rubricas são apresentadas separadamente do texto rezado, sem interromper sua ordem.</p><p><a href="'+BASE+'oracoes/oracao-eucaristica/">← Voltar às Orações Eucarísticas</a></p></article>';
  write(path.join(OUT,"oracoes/oracao-eucaristica",p[0],"index.html"),page(p[1]+" — Missal Romano",p[2],url,body,"WebPage",{"isPartOf":{"@type":"CollectionPage","name":"Oração Eucarística","url":SITE+"/oracoes/oracao-eucaristica/"}}));
 }
 const routes=["/oracoes/","/oracoes/oracao-eucaristica/"].concat(PRAYERS.map(p=>"/oracoes/oracao-eucaristica/"+p[0]+"/"));
 const stamp=new Date().toISOString();
 const sitemap=path.join(OUT,"page-sitemap.xml");
 let xml=fs.readFileSync(sitemap,"utf8");
 for(const route of routes){const url=SITE+route;if(!xml.includes("<loc>"+url+"</loc>"))xml=xml.replace("</urlset>",'<url><loc>'+url+'</loc><lastmod>'+stamp+'</lastmod></url></urlset>');}
 write(sitemap,xml);
 const index=fs.readFileSync(path.join(OUT,"sitemap_index.xml"),"utf8");
 if(!index.includes(SITE+"/page-sitemap.xml"))throw Error("Sitemap index sem page-sitemap.xml.");
 console.log("Seção Orações gerada: "+routes.length+" páginas estáticas, incluídas no page-sitemap.xml.");
}
main();
