const fs = require("node:fs");
const path = require("node:path");

const API = "https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com";
const SITE_URL = "https://ecodapalavra.com.br";
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH || "/site/");
const OUT = path.join(process.cwd(), "dist");
const SITEMAP_CHUNK_SIZE = 1000;
const LOGOS = {
  header: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/62837-eco-removebg-preview.png",
  shared: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/655a8-logo-eco-da-palavra-para-shared.png",
  faviconDark: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/24dac-logo_favicon_escura__112x112.png",
  horizontal: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/34221-logo-horizontal.png",
  reduced: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/7acdc-logo-reduzida.png",
  faviconWhite: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/52dbb-logo-favicon-branca.png",
  faviconCropped: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/41eb3-cropped-logo-favicon-escura.png",
  favicon: "https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/9d042-logo-favicon-escura.png"
};

function normalizeBasePath(value) {
  let p = String(value || "/").trim();
  if (!p.startsWith("/")) p = "/" + p;
  if (!p.endsWith("/")) p += "/";
  return p;
}
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function xml(v) {
  return String(v == null ? "" : v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function plain(h) {
  const named = {nbsp:" ",amp:"&",quot:'"' ,apos:"\'",lt:"<",gt:">",ndash:"–",mdash:"—",lsquo:"‘",rsquo:"’",ldquo:"“",rdquo:"”",hellip:"…",copy:"©",reg:"®",trade:"™",bull:"•"};
  const stripped = String(h || "").replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>/gi,"\n").replace(/<[^>]*>/g,"");
  return stripped.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,key)=>{
    if(key[0]==="#"){const hex=key[1].toLowerCase()==="x";const n=parseInt(key.slice(hex?2:1),hex?16:10);return Number.isFinite(n)&&n>0&&n<=0x10ffff?String.fromCodePoint(n):all;}
    return Object.prototype.hasOwnProperty.call(named,key)?named[key]:all;
  }).replace(/\s+/g," ").trim();
}
function write(file, data) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data,"utf8");
}
function urlPath(p) {
  return BASE_PATH + String(p || "").replace(/^\/+|\/+$/g,"") + (p ? "/" : "");
}
function absoluteUrl(p) {
  return SITE_URL + "/" + String(p || "").replace(/^\/+/,"");
}
function datePart(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) throw Error("Data inválida recebida do WordPress: " + value);
  return m;
}
function postPath(p) {
  const d = datePart(p.date);
  return "/" + d[1] + "/" + d[2] + "/" + d[3] + "/" + p.slug + "/";
}
function modified(p) {
  const value = p.modified_gmt || p.modified || p.date_gmt || p.date;
  if (!value) return "";
  const normalized = String(value).replace(/Z$/,"");
  return /[+-]\d\d:\d\d$/.test(normalized) ? normalized : normalized + "+00:00";
}
async function fetchAll(type) {
  const out = [];
  for (let page = 1; page <= 1000; page++) {
    const response = await fetch(API + "/" + type + "?per_page=100&page=" + page + "&_embed=1");
    if (response.status === 400 && page > 1) break;
    if (!response.ok) throw Error(type + " HTTP " + response.status + " na página " + page);
    const batch = await response.json();
    if (!Array.isArray(batch) || !batch.length) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}
function featuredImages(p) {
  const embedded = p._embedded && p._embedded["wp:featuredmedia"] && p._embedded["wp:featuredmedia"][0];
  const url = (embedded && (embedded.source_url || embedded.media_details && embedded.media_details.sizes && embedded.media_details.sizes.full && embedded.media_details.sizes.full.source_url)) || p.jetpack_featured_media_url || "";
  return url ? [url] : [];
}
function socialLinks() {
  return '<div class="footer-social" aria-label="Redes sociais">' +
    '<a href="https://www.facebook.com/josue.santos.9231" target="_blank" rel="noopener noreferrer nofollow" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.2H7.3V13h2.8v8h3.4z"/></svg></a>' +
    '<a href="https://www.instagram.com/artjosumarq/" target="_blank" rel="noopener noreferrer nofollow" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.8" r="1.2"/></svg></a>' +
    '<a href="https://www.linkedin.com/in/js-josu%C3%A9-santos/" target="_blank" rel="noopener noreferrer nofollow" aria-label="LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 8.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM3.7 10h3v10h-3zM9 10h2.9v1.4h.1c.4-.8 1.4-1.7 2.9-1.7 3.1 0 3.7 2 3.7 4.6V20h-3v-5.1c0-1.2 0-2.7-1.7-2.7s-2 1.3-2 2.6V20H9z"/></svg></a>' +
    '<a href="https://github.com/JosueSantos" target="_blank" rel="noopener noreferrer nofollow" aria-label="GitHub" title="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.3.8-.6v-2.1c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 .1.7 2.3 3.4 1.7.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.2-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.7 1.1 2.9 0 4.3-2.6 5.2-5.1 5.5.4.3.8 1 .8 2v3c0 .3.2.7.8.6A11.1 11.1 0 0 0 12 .9z"/></svg></a>' +
    '<a href="https://josuesantos.github.io/" target="_blank" rel="noopener noreferrer nofollow" aria-label="Site pessoal de Josué Santos" title="Site pessoal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3z"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6v2H5v12h12v-6h2z"/></svg></a></div>';
}
function siteHeader() {
  return '<div class="topline"></div><header class="site-header"><div class="header-inner"><a class="brand" href="' + urlPath("") + '"><img class="brand-logo" src="' + LOGOS.header + '" alt="Eco da Palavra"></a><button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Abrir menu"><span></span><span></span><span></span></button><nav class="main-nav" id="main-nav" aria-label="Navegação principal"><div class="main-nav-links"><a href="' + urlPath("") + '">Início</a><a href="' + urlPath("publicacoes") + '">Publicações</a><a href="' + urlPath("liturgia-diaria") + '">Liturgia Diária</a><a href="' + urlPath("biblia") + '">Bíblia</a><a href="' + urlPath("santo-do-dia") + '">Santo do Dia</a><a href="' + urlPath("oracoes") + '">Orações</a><a href="' + urlPath("angelus") + '">Angelus do Papa</a><a href="' + urlPath("category/musica") + '">Músicas</a><a href="' + urlPath("tags") + '">Temas</a><a href="' + urlPath("sobre-mim") + '">Sobre</a></div><div class="site-tools" role="group" aria-label="Preferências de leitura"><button type="button" class="site-tool-button theme-toggle" data-site-theme aria-pressed="false" aria-label="Ativar tema escuro">Tema escuro</button><div class="font-tools" role="group" aria-label="Tamanho do texto"><span>Texto</span><button type="button" data-site-font="-1" aria-label="Diminuir fonte">A−</button><button type="button" data-site-font="1" aria-label="Aumentar fonte">A+</button></div></div></nav></div></header>';
}

function siteSidebar() {
  const avatar="https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/efa27-whatsapp-image-2025-04-01-at-08.07.22.jpeg";
  return '<aside class="site-sidebar" aria-label="Explore o Eco da Palavra"><section class="site-sidebar-card"><p class="eyebrow">Explore</p><h2>Alimente sua fé</h2><nav class="site-sidebar-nav" aria-label="Atalhos do site"><a href="'+urlPath("liturgia-diaria")+'"><span>†</span> Liturgia Diária</a><a href="'+urlPath("biblia")+'"><span>✦</span> Bíblia</a><a href="'+urlPath("santo-do-dia")+'"><span>☼</span> Santo do Dia</a><a href="'+urlPath("oracoes")+'"><span>✧</span> Orações</a><a href="'+urlPath("angelus")+'"><span>✶</span> Angelus do Papa</a><a href="'+urlPath("category/musica")+'"><span>♫</span> Músicas e cifras</a><a href="'+urlPath("tags")+'"><span>⌕</span> Temas e reflexões</a></nav></section><section class="site-sidebar-card site-sidebar-note"><p class="eyebrow">Nossa missão</p><h2>A Palavra que encontra morada</h2><p>Reflexões, liturgia e música para aprofundar a vivência da fé no cotidiano.</p><a class="site-sidebar-link" href="'+urlPath("sobre-mim")+'">Conheça o Eco da Palavra →</a></section><section class="site-sidebar-card site-sidebar-note angelus-sidebar-feature"><p class="eyebrow">Palavras do Santo Padre</p><h2>Angelus do Papa</h2><p>Uma reflexão do Papa para iluminar a fé e a vida cotidiana.</p><a class="site-sidebar-link" href="'+urlPath("angelus")+'">Acompanhe as mensagens →</a></section><section class="site-sidebar-card site-sidebar-social"><p class="eyebrow">Continue essa conexão</p><h2>O Eco também está no Instagram</h2><p>Mensagens e novos conteúdos para acompanhar no dia a dia.</p><a class="instagram-follow" href="https://instagram.com/artjosumarq" target="_blank" rel="noopener noreferrer">◎ Seguir @artjosumarq</a><div class="site-sidebar-author"><img src="'+avatar+'" alt=""><span><strong>Josué Marques</strong><small>Autor do Eco da Palavra</small></span></div></section></aside>';
}
function santoDoDiaMarkup() {
  return '<header class="archive-intro santo-intro"><p class="eyebrow">Santoral</p><h1>Santo do Dia</h1><p>Conheça a história e o testemunho dos santos celebrados hoje.</p></header><section class="santo-day-card" id="santo-do-dia-content" aria-live="polite" aria-busy="true"><div class="santo-loading"><span class="santo-spinner" aria-hidden="true"></span><p>Buscando o santo celebrado hoje…</p></div></section><p class="santo-source">Conteúdo consultado na <a href="https://santo.cancaonova.com/" target="_blank" rel="noopener noreferrer">Canção Nova</a>.</p>';
}
function readingAssistantMarkup(label) {
  return '<section class="reading-assistant" aria-label="Leitura em voz alta"><div class="reading-assistant__title">' + esc(label || "Ouvir conteúdo") + '</div><div class="reading-assistant__controls"><button type="button" data-speech="play">Ouvir</button><button type="button" data-speech="pause" disabled>Pausar</button><button type="button" data-speech="stop" disabled>Parar</button><label>Velocidade <select data-speech="rate"><option value="0.8">0,8×</option><option value="1" selected>1×</option><option value="1.2">1,2×</option><option value="1.5">1,5×</option></select></label></div><p class="reading-assistant__status" data-speech="status" aria-live="polite">A leitura usa a voz disponível no seu dispositivo.</p></section>';
}
function stripLegacyBlogger(html) {
  return String(html || "").replace(/Eco da Palavra(?:&#39;|&#x27;|')s avatar[\s\S]*?Carregar mais/gi, "");
}
function shell(title, body, description, canonical) {
  const canonicalUrl = canonical || SITE_URL + urlPath("");
  const desc = esc(plain(description || title).slice(0, 160));
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#5369ba"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700&display=swap" rel="stylesheet"><title>' +
    esc(title) + ' | Eco da Palavra</title><meta name="description" content="' + desc +
    '"><link rel="canonical" href="' + esc(canonicalUrl) +
    '"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Eco da Palavra"><meta property="og:title" content="' + esc(title) +
    '"><meta property="og:description" content="' + desc +
    '"><meta property="og:url" content="' + esc(canonicalUrl) +
    '"><meta property="og:image" content="' + LOGOS.shared +
    '"><meta property="og:image:alt" content="Eco da Palavra"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) +
    '"><meta name="twitter:description" content="' + desc +
    '"><meta name="twitter:image" content="' + LOGOS.shared +
    '"><link rel="icon" type="image/png" sizes="32x32" href="' + LOGOS.favicon +
    '"><link rel="apple-touch-icon" href="' + LOGOS.favicon +
    '"><link rel="preconnect" href="https://i0.wp.com"><link rel="stylesheet" href="' + BASE_PATH + "assets/style.css" +
    '"><link rel="stylesheet" href="' + BASE_PATH + "assets/accessibility.css" +
    '"><script src="' + BASE_PATH + "assets/accessibility.js" +
    '" defer></script><script src="' + BASE_PATH + "assets/songs.js" + '" defer></script><script src="' + BASE_PATH + "assets/santo-do-dia.js" + '" defer></script></head><body><a class="skip-link" href="#main-content">Pular para o conteúdo</a>' + siteHeader() + '<div class="site-layout"><main class="container" id="main-content" tabindex="-1">' + body +
    '</main>' + siteSidebar() + '</div><footer class="site-footer"><div class="footer-inner"><a class="brand brand-footer" href="' + urlPath("") + '"><img class="brand-logo-footer" src="' + LOGOS.horizontal + '" alt="Eco da Palavra"></a><p>Que a Palavra encontre morada no coração e ecoe em nossas vidas.</p>' + socialLinks() + '<span>© Eco da Palavra</span></div></footer><script>(function(){var button=document.querySelector(".nav-toggle");var nav=document.getElementById("main-nav");if(!button||!nav)return;function close(){button.setAttribute("aria-expanded","false");button.setAttribute("aria-label","Abrir menu");nav.classList.remove("is-open");}button.addEventListener("click",function(){var open=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",String(!open));button.setAttribute("aria-label",open?"Abrir menu":"Fechar menu");nav.classList.toggle("is-open",!open);});nav.addEventListener("click",function(event){if(event.target.closest("a"))close();});document.addEventListener("keydown",function(event){if(event.key==="Escape")close();});window.addEventListener("resize",function(){if(window.innerWidth>850)close();});})();</script></body></html>';
}
function chordLine(line) {
  const re=/\[([^\]]+)\]/g; let m,cursor=0,out="";
  while((m=re.exec(line))!==null){
    const before=line.slice(cursor,m.index);
    if(before) out+='<span class="pair"><b>&nbsp;</b><span>'+esc(before)+'</span></span>';
    const after=(line.slice(re.lastIndex).match(/^[^\[]*/) || [""])[0];
    out+='<span class="pair"><b>'+esc(m[1])+'</b><span>'+esc(after)+'</span></span>';
    cursor=re.lastIndex+after.length; re.lastIndex=cursor;
  }
  if(cursor<line.length) out+='<span class="pair"><b>&nbsp;</b><span>'+esc(line.slice(cursor))+'</span></span>';
  return '<div class="line">'+out+'</div>';
}
function chordPress(raw) {
  const source=String(raw||"")
    .replace(/<br\s*\/?\s*>/gi,"\n")
    .replace(/<\/(?:p|div|li|section)>/gi,"\n")
    .replace(/<[^>]*>/g,"")
    .replace(/&nbsp;/gi," ")
    .replace(/&amp;/gi,"&")
    .replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'")
    .replace(/&lt;/gi,"<")
    .replace(/&gt;/gi,">");
  const lines=source.split(/\r?\n/).map(x=>x.trim()).filter(Boolean), out=[];
  for(const line of lines){
    let m;
    if((m=line.match(/^\{title:\s*(.*?)\}$/i))){out.push('<h2 class="song-title">'+esc(m[1])+'</h2>');continue;}
    if((m=line.match(/^\{composer:\s*(.*?)\}$/i))){out.push('<p class="song-composer">Música: '+esc(m[1])+'</p>');continue;}
    if((m=line.match(/^\{comment:\s*(.*?)\}$/i))){out.push('<h3 class="song-comment">'+esc(m[1])+'</h3>');continue;}
    if(/^\{start_of_chorus\}$/i.test(line)){out.push('<section class="chorus">');continue;}
    if(/^\{end_of_chorus\}$/i.test(line)){out.push('</section>');continue;}
    if(/^\{start_of_verse\}$/i.test(line)){out.push('<section class="verse">');continue;}
    if(/^\{end_of_verse\}$/i.test(line)){out.push('</section>');continue;}
    if(/^\{/.test(line)) continue;
    out.push(chordLine(line));
  }
  return '<div class="song">'+out.join("\n")+'</div>';
}
function renderPost(p, allPosts, allTags) {
  const title=plain(p.title && p.title.rendered || "Sem título");
  const raw=p.content && p.content.rendered || "";
  const chord=raw.match(/\[chordpress\b[^\]]*\]([\s\S]*?)\[\/chordpress\]/i);
  const image=featuredImages(p)[0] || "";
  let content=raw;
  if(chord){
    const before=raw.slice(0,chord.index);
    const video=before.match(/youtube\.com\/embed\/([A-Za-z0-9_-]+)/);
    const intro=plain(before);
    content=(intro?'<p class="post-intro">'+esc(intro)+'</p>':"")+
      (video?'<div class="video"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/'+video[1]+'" title="'+esc(title)+'" allowfullscreen></iframe></div>':"")+
      '<div class="song-tools" role="group" aria-label="Ferramentas da cifra"><div class="song-tool-group" aria-label="Tamanho da letra"><span class="song-tools-label">Letra</span><button type="button" data-font="-1" aria-label="Diminuir tamanho da letra">−</button><button type="button" data-font="1" aria-label="Aumentar tamanho da letra">+</button></div><div class="song-tool-group" aria-label="Tom"><span class="song-tools-label">Tom</span><button type="button" data-transpose="-1" aria-label="Diminuir um semitom">−</button><output class="song-key" aria-live="polite">Original</output><button type="button" data-transpose="1" aria-label="Aumentar um semitom">+</button></div><button type="button" class="lyrics-toggle" aria-pressed="false">Somente letra</button></div>'+
      chordPress(chord[1])+'<p class="print"><button onclick="window.print()">Imprimir</button></p>';
  }
  const route=postPath(p), canonical=SITE_URL+route, d=new Date(p.date);
  const dateLabel=Number.isNaN(d.getTime())?"":d.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"});
  const tags=(allTags||[]).filter(t=>(p.tags||[]).includes(t.id));
  const tagHtml=tags.length?'<nav class="post-tags" aria-label="Assuntos deste artigo">'+tags.map(t=>'<a href="'+urlPath("tag/"+t.slug)+'">'+esc(plain(t.name))+'</a>').join("")+'</nav>':"";
  const sorted=(allPosts||[]).slice().sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const index=sorted.findIndex(x=>x.id===p.id), newer=index>0?sorted[index-1]:null, older=index>=0?sorted[index+1]:null;
  function neighbor(item,label){return item?'<a class="post-neighbor" data-label="'+label+'" href="'+urlPath(postPath(item))+'"><small>'+label+'</small><strong>'+esc(plain(item.title&&item.title.rendered||"Sem título"))+'</strong></a>':'<span class="post-neighbor is-empty"><small>'+label+'</small><strong>Não há outra publicação</strong></span>';}
  const related=tags.flatMap(t=>(allPosts||[]).filter(x=>x.id!==p.id&&(x.tags||[]).includes(t.id))).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).sort((x,y)=>String(y.date).localeCompare(String(x.date))).slice(0,4);
  const recommendations=related.length?related:sorted.filter(x=>x.id!==p.id).slice(0,4);
  const relatedHtml=recommendations.length?'<section class="post-related"><h2>Veja também</h2><div class="related-post-grid">'+recommendations.map(x=>'<a href="'+urlPath(postPath(x))+'">'+(featuredImages(x)[0]?'<img src="'+esc(featuredImages(x)[0])+'" alt="" loading="lazy">':'')+'<span>'+esc(plain(x.title&&x.title.rendered||"Sem título"))+'</span></a>').join("")+'</div></section>':"";
  const avatar="https://ecodapalavra8.wordpress.com/wp-content/uploads/2026/12/efa27-whatsapp-image-2025-04-01-at-08.07.22.jpeg";
  const author='<section class="author-card"><img src="'+avatar+'" alt="Josué Marques" loading="lazy"><div><strong>Josué Marques</strong><p>Autor e escritor do Eco da Palavra</p><a href="https://instagram.com/artjosumarq" target="_blank" rel="noopener noreferrer">Acompanhe no Instagram</a></div></section>';
  const instagram='<section class="instagram-card"><p class="eyebrow">Continue essa conexão</p><h2>O Eco também está no Instagram</h2><p>Reflexões, mensagens e novos conteúdos para acompanhar no dia a dia.</p><a class="instagram-follow" href="https://instagram.com/artjosumarq" target="_blank" rel="noopener noreferrer">◎ Seguir @artjosumarq</a></section>';
  const share='<nav class="share-links" aria-label="Compartilhar artigo"><span>Compartilhe:</span><a target="_blank" rel="noopener noreferrer nofollow" href="https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(canonical)+'">Facebook</a><a target="_blank" rel="noopener noreferrer nofollow" href="https://api.whatsapp.com/send?text='+encodeURIComponent(title+" "+canonical)+'">WhatsApp</a><a target="_blank" rel="noopener noreferrer nofollow" href="https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(canonical)+'">LinkedIn</a><button type="button" class="copy-link" data-copy-url="'+esc(canonical)+'">Copiar link</button></nav>';
  const article='<article class="post-article" id="post-'+p.id+'" data-post-url="'+esc(route)+'"><header class="post-header"><p class="post-meta">Publicado em <time datetime="'+esc(p.date)+'">'+esc(dateLabel)+'</time></p><h1>'+esc(title)+'</h1>'+tagHtml+'</header>'+(image?'<figure class="post-featured"><img src="'+esc(image)+'" alt="'+esc(title)+'" fetchpriority="high"><figcaption>'+esc(title)+'</figcaption></figure>':"")+'<div class="post-content">'+readingAssistantMarkup("Ouvir artigo")+content+'</div>'+share+author+relatedHtml+'</article>';
  const body='<div class="post-layout">'+article+'</div><nav class="chronological-nav" aria-label="Navegação cronológica">'+neighbor(newer,"Publicação mais recente")+neighbor(older,"Publicação anterior")+'</nav><div id="infinite-post-sentinel" aria-live="polite"></div><p class="infinite-fallback"><a href="'+urlPath("publicacoes")+'">Ver todas as publicações</a></p>';
  let page=shell(title,body,plain(p.excerpt&&p.excerpt.rendered||raw||title).slice(0,160),canonical);
  page=page.replace('<meta property="og:type" content="website">','<meta property="og:type" content="article"><meta property="article:published_time" content="'+esc(p.date)+'"><meta property="article:modified_time" content="'+esc(p.modified||p.date)+'">');
  if(image){page=page.replace('<meta property="og:image" content="'+LOGOS.shared+'">','<meta property="og:image" content="'+esc(image)+'">');page=page.replace('<meta name="twitter:image" content="'+LOGOS.shared+'">','<meta name="twitter:image" content="'+esc(image)+'">');page=page.replace('<meta property="og:image:alt" content="Eco da Palavra">','<meta property="og:image:alt" content="'+esc(title)+'">');}
  const jsonLd='<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@type":"BlogPosting","headline":title,"datePublished":p.date,"dateModified":p.modified||p.date,"mainEntityOfPage":canonical,"image":image?[image]:undefined,"author":{"@type":"Person","name":"Josué Marques","image":avatar},"publisher":{"@type":"Organization","name":"Eco da Palavra","logo":{"@type":"ImageObject","url":LOGOS.shared}}})+'</script>';
  page=page.replace("</head>",jsonLd+"</head>");
  const extra='<script>(function(){var b=document.querySelector(".copy-link");if(b)b.addEventListener("click",function(){var u=b.getAttribute("data-copy-url");if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(function(){b.textContent="Link copiado";});else window.prompt("Copie o link:",u);});var box=document.getElementById("infinite-post-sentinel"),next="'+(older?urlPath(postPath(older)):"")+'",busy=false,done=!next;if(!box||done||!("IntersectionObserver"in window))return;var io=new IntersectionObserver(function(es){if(!es.some(function(e){return e.isIntersecting})||busy||done)return;busy=true;var msg=document.createElement("p");msg.className="infinite-loading";msg.textContent="Carregando a próxima publicação…";box.appendChild(msg);fetch(next).then(function(r){if(!r.ok)throw Error();return r.text();}).then(function(t){var doc=new DOMParser().parseFromString(t,"text/html"),art=doc.querySelector(".post-article");if(!art)throw Error();var clone=art.cloneNode(true);clone.classList.add("infinite-loaded-post");var label=document.createElement("h2");label.className="infinite-separator";label.textContent="Próxima publicação";clone.insertBefore(label,clone.firstChild);box.appendChild(clone);msg.remove();var olderLink=doc.querySelector(".chronological-nav .post-neighbor[data-label=\"Publicação anterior\"][href]");next=olderLink?olderLink.getAttribute("href"):"";done=!next;if(done)io.disconnect();}).catch(function(){msg.textContent="Não foi possível carregar automaticamente. Use os links de navegação cronológica."}).finally(function(){busy=false;});},{rootMargin:"700px 0px"});io.observe(box);})();</script>';
  page=page.replace("</body>",extra+"</body>");
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),page);
}
function pagePath(p, byId) {
  if (p.parent && byId.has(p.parent)) return pagePath(byId.get(p.parent),byId) + p.slug + "/";
  return "/" + p.slug + "/";
}
function aboutPageMarkup() {
  const paragraphs = [
    '<p>Sou <strong>Josué Santos</strong>, missionário digital católico e criador do <em>Eco da Palavra</em>. Este projeto nasceu do desejo sincero de ajudar outras pessoas a mergulharem mais fundo na riqueza da <strong>Liturgia da Palavra</strong>. Em cada celebração, a Igreja nos oferece uma verdadeira preciosidade, com leituras cuidadosamente escolhidas que dialogam entre si e nos revelam os mistérios do Reino.</p>',
    '<p>No entanto, é comum que, em meio à rotina ou mesmo durante a homilia, muitos detalhes preciosos dessas leituras acabem passando despercebidos. Às vezes, uma simples expressão, uma imagem ou um gesto no texto bíblico pode carregar uma profundidade espiritual capaz de transformar nossa maneira de viver a fé. É nesse olhar atento e orante que o <em>Eco da Palavra</em> se fundamenta.</p>',
    '<p>Acredito com convicção que <strong>cada versículo das Escrituras tem um valor eterno</strong>. Nada está ali por acaso. A Palavra de Deus é viva, eficaz, e fala com frescor novo a cada domingo. O Espírito Santo continua soprando através dela — e a missão deste projeto é justamente <strong>escutar esse sopro e fazer com que ele ecoe</strong>, alcançando corações sedentos de sentido, fé e intimidade com Deus.</p>',
    '<p>Aqui no <em>Eco da Palavra</em>, a proposta é simples e profunda: <strong>refletir sobre as leituras com atenção aos detalhes</strong>, destacando pequenas grandes revelações que possam passar despercebidas nas homilias, mas que iluminam o nosso caminho espiritual.</p>',
    '<p>Este espaço não substitui a homilia, nem pretende ser um estudo bíblico exaustivo. Pelo contrário: trata-se de um <strong>complemento orante</strong>, um convite à escuta mais sensível da Palavra proclamada. Minha inspiração vem do desejo de partilhar o que ressoa no meu coração ao meditar essas leituras com calma e espírito de oração.</p>',
    '<p>Você também pode me encontrar no <strong>Instagram</strong>, onde compartilho trechos das reflexões do <em>Eco da Palavra</em>, conteúdos visuais inspiradores e atualizações sobre esse trabalho de evangelização digital:</p><div class="about-actions"><a class="about-button about-button--primary" href="https://www.instagram.com/artjosumarq" target="_blank" rel="noopener noreferrer">◎ Instagram · @artjosumarq</a></div>',
    '<p>Além deste projeto, mantenho também um <strong>site pessoal</strong>, que reúne meu <strong>currículo profissional</strong> e outros projetos nos quais atuo. Ele não é voltado para reflexões espirituais, mas pode ser um ponto de contato para quem deseja conhecer um pouco mais da minha trajetória e das frentes em que trabalho:</p><div class="about-actions"><a class="about-button about-button--secondary" href="https://josuesantos.github.io/" target="_blank" rel="noopener noreferrer">↗ Conheça meu site pessoal</a></div>',
    '<p>A internet, quando bem usada, pode ser uma verdadeira terra de missão. Por isso, desejo que este espaço seja <strong>um santuário virtual da Palavra</strong>, onde cada visitante possa parar, escutar, refletir e deixar-se tocar por Deus. Que a Palavra proclamada na Igreja também <strong>encontre eco na sua vida cotidiana</strong> — nas suas escolhas, nos seus relacionamentos, nos seus momentos de dor e de esperança.</p>',
    '<p>Se você chegou até aqui, sinta-se acolhido(a). Este é um espaço de espiritualidade, aberto a todos que desejam <strong>mergulhar na beleza das Escrituras</strong> com profundidade e simplicidade.</p>',
    '<p>Que o <em>Eco da Palavra</em> te ajude a escutar mais de perto a voz de Deus e a viver a liturgia com um coração mais desperto e apaixonado.</p>',
    '<p class="about-blessing"><strong>Seja bem-vindo(a) ao Eco da Palavra. Que a Palavra proclamada no altar também ressoe em cada canto da sua vida.</strong></p>'
  ];
  return '<style>' +
    '.about-page{max-width:900px;margin:38px auto 80px;padding:clamp(24px,5vw,58px);background:var(--white);border:1px solid var(--line);box-shadow:0 18px 55px rgba(53,45,30,.055)}' +
    '.about-page__eyebrow{margin:0 0 10px;color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:2.4px;text-transform:uppercase}' +
    '.about-page h1{margin:0 0 8px;font:400 clamp(38px,6vw,58px)/1.08 var(--serif);letter-spacing:-1.5px;color:var(--ink)}' +
    '.about-page__lead{margin:0 0 34px;padding-bottom:25px;border-bottom:1px solid var(--line);color:var(--gold-dark);font:italic 400 clamp(19px,2.5vw,24px)/1.45 var(--serif)}' +
    '.about-page__body{max-width:710px;margin:auto}.about-page__body p{margin:0 0 23px;font:400 17px/1.95 var(--serif);color:#454237}.about-page__body strong{color:#28271f;font-weight:700}.about-page__body em{color:#65543a}' +
    '.about-actions{display:flex;flex-wrap:wrap;gap:12px;margin:-7px 0 28px}.about-button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:11px 20px;border-radius:3px;text-decoration:none;font:700 11px/1.4 var(--sans);letter-spacing:.45px;transition:transform .2s,box-shadow .2s,background .2s}.about-button:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(45,42,35,.12)}.about-button--primary{background:linear-gradient(110deg,var(--blue),var(--blue-bright));color:white}.about-button--secondary{background:#f0ebe1;border:1px solid #ded3c0;color:#51432e}.about-blessing{margin-top:36px!important;padding:24px 25px;border-left:3px solid var(--gold);background:#f7f3eb;color:#51432e!important;font-size:18px!important;line-height:1.75!important}' +
    '@media(max-width:600px){.about-page{margin:22px auto 50px;padding:25px 20px}.about-page__lead{margin-bottom:25px}.about-page__body p{font-size:16px;line-height:1.85}.about-button{width:100%}.about-blessing{padding:19px!important}}' +
    '</style><article class="about-page"><p class="about-page__eyebrow">Nossa missão</p><h1>Sobre</h1><p class="about-page__lead"><strong>Bem-vindo ao Eco da Palavra</strong></p><div class="about-page__body">' + paragraphs.join('') + '</div></article>';
}
function renderPage(p, byId, allPosts) {
  const title=p.title && p.title.rendered || "Página";
  const route=pagePath(p,byId);
  const isAbout=p.slug==="sobre-mim" || p.slug==="sobre";
  const body=isAbout?aboutPageMarkup():'<article><h1>'+esc(title)+'</h1>'+stripLegacyBlogger(p.content && p.content.rendered || "")+'</article>';
  const description=isAbout?"Conheça a missão do Eco da Palavra e o propósito deste espaço de espiritualidade.":plain(p.excerpt && p.excerpt.rendered || p.content && p.content.rendered || title).slice(0,160);
  const pageImage=featuredImages(p)[0] || "";
  let page=shell(isAbout?"Sobre":title,body,description,SITE_URL+route);
  if(pageImage){page=page.replace('<meta property="og:image" content="'+LOGOS.shared+'">','<meta property="og:image" content="'+esc(pageImage)+'">');page=page.replace('<meta name="twitter:image" content="'+LOGOS.shared+'">','<meta name="twitter:image" content="'+esc(pageImage)+'">');page=page.replace('<meta property="og:image:alt" content="Eco da Palavra">','<meta property="og:image:alt" content="'+esc(title)+'">');}
  const pageSchema='<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@type":"WebPage","name":plain(title),"description":description,"url":SITE_URL+route,"inLanguage":"pt-BR","isPartOf":{"@type":"WebSite","name":"Eco da Palavra","url":SITE_URL+"/"},"primaryImageOfPage":pageImage||undefined})+'</script>';
  page=page.replace("</head>",pageSchema+"</head>");
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),page);
}
function renderArchive(title, items, kind, slug) {
  const route="/" + kind + "/" + slug + "/";
  const cards=items.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(p=>{
    const label=plain(p.title && p.title.rendered || "Sem título");
    const image=featuredImages(p)[0];
    const date=p.date ? new Date(p.date).toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"}) : "";
    const desc=plain(p.excerpt && p.excerpt.rendered || p.content && p.content.rendered || "").slice(0,160);
    const href=postPath(p);
    return '<article class="post-card"><a class="post-card-image" href="'+urlPath(href)+'">'+(image?'<img src="'+esc(image)+'" alt="'+esc(label)+'" loading="lazy">':'<span class="post-card-placeholder">Eco da Palavra</span>')+'</a><div class="post-card-content"><p class="post-meta">'+esc(date)+'</p><h2><a href="'+urlPath(href)+'">'+esc(label)+'</a></h2><p>'+esc(desc)+'</p><a class="text-link" href="'+urlPath(href)+'">Leia mais →</a></div></article>';
  }).join("");
  const body='<header class="archive-intro"><p class="eyebrow">Explore o conteúdo</p><h1>'+esc(title)+'</h1><p>Publicações relacionadas a este tema.</p></header><div class="post-grid">'+cards+'</div>';
  write(path.join(OUT,route.replace(/^\/|\/$/g,""),"index.html"),shell(title,body,"Conteúdos: "+title,SITE_URL+route));
}
function sitemapUrl(loc, lastmod, images) {
  let out="<url><loc>"+xml(loc)+"</loc>";
  if(lastmod) out+="<lastmod>"+xml(lastmod)+"</lastmod>";
  for(const img of images || []) out+='<image:image><image:loc>'+xml(img)+'</image:loc></image:image>';
  return out+"</url>";
}
function writeUrlset(filename, entries) {
  const header='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/xsl" href="'+SITE_URL+'/main-sitemap.xsl"?>\n';
  const body=entries.map(e=>sitemapUrl(e.loc,e.lastmod,e.images)).join("\n");
  write(path.join(OUT,filename),header+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+body+'</urlset>');
}
function writeSitemapIndex(files, lastmod) {
  const header='<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/xsl" href="'+SITE_URL+'/main-sitemap.xsl"?>\n';
  const body=files.map(f=>'<sitemap><loc>'+xml(SITE_URL+"/"+f)+'</loc><lastmod>'+xml(lastmod)+'</lastmod></sitemap>').join("");
  write(path.join(OUT,"sitemap_index.xml"),header+'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+body+'</sitemapindex>');
}
function css() {
  return `:root{--ink:#292820;--muted:#777368;--blue:#5369ba;--blue-bright:#0693e3;--purple:#9b51e0;--gold:#a47b3d;--gold-dark:#80602f;--paper:#f8f6f1;--white:#fffefa;--line:#e9e3d8;--soft:#f1ede4;--serif:Georgia,"Times New Roman",serif;--sans:"Open Sans",system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.7 var(--serif)}a{color:inherit}img{max-width:100%;height:auto}.topline{height:4px;background:linear-gradient(90deg,var(--blue),var(--blue-bright),var(--purple))}
.site-header{position:relative;background:var(--white);border-bottom:1px solid var(--line)}.header-inner{width:min(1180px,92%);min-height:94px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:24px}.brand{display:inline-flex;align-items:center;color:var(--ink);text-decoration:none;flex-shrink:0}.brand-logo{display:block;width:min(250px,30vw);max-height:68px;object-fit:contain;object-position:left center}.brand-logo-footer{display:block;width:min(250px,75vw);max-height:72px;object-fit:contain;object-position:left center}
.main-nav{display:flex;align-items:center;justify-content:center;gap:clamp(12px,1.65vw,24px);flex-wrap:wrap;padding:11px 18px;border-radius:8px;background:linear-gradient(110deg,var(--blue) 0%,var(--blue-bright) 100%);box-shadow:0 5px 14px rgba(83,105,186,.16)}.main-nav a{position:relative;padding:7px 0;color:#fff;text-decoration:none;font:600 12px/1.4 var(--sans);letter-spacing:.15px;white-space:nowrap}.main-nav a:hover,.main-nav a:focus-visible{color:#fff;text-decoration:underline;text-underline-offset:5px}.main-nav a:focus-visible,.nav-toggle:focus-visible,.footer-social a:focus-visible{outline:3px solid #f4c96b;outline-offset:4px}.nav-toggle{display:none}.nav-toggle span{display:block;width:21px;height:2px;background:currentColor;border-radius:2px}
.container{width:min(1180px,92%);margin:0 auto 76px}.home-intro{padding:34px 0 26px;text-align:center}.eyebrow{margin:0 0 8px;color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:2px;text-transform:uppercase}.home-intro h1{margin:0 0 10px;font:400 clamp(27px,3.7vw,39px)/1.15 var(--serif);letter-spacing:-1px}.home-intro p{max-width:720px;margin:0 auto;color:var(--muted);font-size:16px;line-height:1.8}
.home-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);min-height:390px;background:#eee8dc;border:1px solid var(--line);overflow:hidden}.hero-image{position:relative;min-height:390px;background:#e2d9c9}.hero-image img{position:absolute;width:100%;height:100%;inset:0;object-fit:cover}.hero-image.no-image{background:linear-gradient(135deg,#e9e0d0,#d4c5a9)}.hero-copy{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(26px,5vw,58px);background:var(--white)}.hero-copy h2{margin:10px 0 14px;font:400 clamp(28px,3.4vw,40px)/1.18 var(--serif);letter-spacing:-.7px}.hero-copy p{margin:0 0 24px;color:var(--muted);font-size:15px;line-height:1.8}.text-link{display:inline-flex;align-items:center;gap:10px;color:var(--gold-dark);font:700 11px/1.4 var(--sans);letter-spacing:1px;text-decoration:none;text-transform:uppercase;border-bottom:1px solid #c7ad82;padding-bottom:6px}.text-link:hover{color:var(--ink);border-color:var(--ink)}
.home-section{padding:54px 0 0}.section-heading{display:flex;align-items:end;justify-content:space-between;gap:18px;margin-bottom:22px;border-bottom:1px solid var(--line);padding-bottom:13px}.section-heading h2{margin:0;font:400 29px/1.2 var(--serif)}.section-heading p{margin:0;color:var(--muted);font:11px/1.4 var(--sans);letter-spacing:1px;text-transform:uppercase}.section-heading a{color:var(--gold-dark);font:700 10px/1.4 var(--sans);letter-spacing:.8px;text-decoration:none;text-transform:uppercase}
.quick-links{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.quick-link{display:flex;align-items:center;gap:13px;min-height:82px;padding:16px;background:var(--white);border:1px solid var(--line);text-decoration:none;transition:border-color .2s,transform .2s}.quick-link:hover{border-color:#c4a875;transform:translateY(-2px)}.quick-icon{display:grid;place-items:center;width:40px;height:40px;flex:0 0 40px;border:1px solid #d8c7a8;border-radius:50%;color:var(--gold-dark);font:20px var(--serif)}.quick-link strong{display:block;font:600 13px/1.3 var(--sans)}.quick-link small{display:block;margin-top:4px;color:var(--muted);font:11px/1.4 var(--sans)}
.post-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.post-card{min-width:0;background:var(--white);border:1px solid var(--line)}.post-card-image{display:block;aspect-ratio:16/10;overflow:hidden;background:var(--soft)}.post-card-image img{width:100%;height:100%;object-fit:cover;transition:transform .35s}.post-card:hover .post-card-image img{transform:scale(1.035)}.post-card-content{padding:19px 20px 22px}.post-meta{margin:0 0 8px;color:var(--gold-dark);font:700 11px/1.4 var(--sans);letter-spacing:1px;text-transform:uppercase}.post-card h2,.post-card h3{margin:0 0 9px;font:400 22px/1.28 var(--serif)}.post-card h2 a,.post-card h3 a{text-decoration:none}.post-card h2 a:hover,.post-card h3 a:hover{color:var(--gold-dark)}.post-card p{margin:0;color:var(--muted);font-size:14px;line-height:1.65}.post-card .text-link{margin-top:16px}
.featured-strip{display:grid;grid-template-columns:1fr 1fr;gap:18px}.featured-mini{display:flex;gap:17px;padding:16px;background:var(--white);border:1px solid var(--line)}.featured-mini img{width:112px;height:112px;flex:0 0 112px;object-fit:cover}.featured-mini h3{margin:4px 0 7px;font:400 20px/1.25 var(--serif)}.featured-mini h3 a{text-decoration:none}.featured-mini p{margin:0;color:var(--muted);font-size:13px;line-height:1.55}
.empty-image{display:grid;place-items:center;color:#a18b67;font:italic 34px var(--serif)}
.tag-cloud{display:flex;flex-wrap:wrap;gap:10px}.tag-cloud a{display:inline-flex;padding:8px 13px;background:var(--white);border:1px solid var(--line);color:var(--gold-dark);font:600 12px/1.3 var(--sans);text-decoration:none}.tag-cloud a:hover{border-color:var(--gold)}
.archive-intro{margin:42px auto 26px;max-width:800px}.archive-intro h1{margin:0 0 8px;font:400 clamp(28px,3.7vw,38px)/1.2 var(--serif)}.archive-intro p:last-child{color:var(--muted)}
.tag-tree{display:block}.tag-directory{display:grid;gap:38px}.directory-title{margin:0 0 18px;font:400 clamp(25px,3vw,32px)/1.2 var(--serif);color:var(--ink)}.tag-liturgical-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.tag-alphabetical-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.tag-group{min-width:0;padding:17px;background:var(--white);border:1px solid var(--line)}.tag-group h2{margin:0 0 10px;padding-bottom:9px;border-bottom:1px solid var(--line);color:var(--gold-dark);font:400 23px/1.25 var(--serif)}.tag-group ul{list-style:none;margin:0;padding:0}.tag-group li{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #f0ece5;font:13px/1.45 var(--sans)}.tag-group li:last-child{border:0}.tag-group li a{min-width:0;text-decoration:none;overflow-wrap:anywhere}.tag-group li a:hover{color:var(--gold-dark)}.tag-group li span{flex:0 0 auto;color:var(--muted);font-size:10px}.post-card-placeholder{display:grid;place-items:center;width:100%;height:100%;min-height:140px;background:linear-gradient(135deg,#eee8dc,#d8cbb5);color:var(--gold-dark);font:italic 25px var(--serif)}.post-card-image img{display:block}.about-latest{margin-top:18px}
.site-footer{background:#292820;color:#e9e3d8}.footer-inner{width:min(1180px,92%);margin:auto;padding:38px 0;display:flex;align-items:center;justify-content:space-between;gap:25px;flex-wrap:wrap}.brand-footer{color:#fff}.brand-logo-footer{filter:brightness(0) invert(1)}.footer-inner p{max-width:330px;margin:0;color:#c9c1b4;font-size:13px}.footer-inner>span{flex-basis:100%;padding-top:15px;border-top:1px solid #4b4941;color:#bcb5a8;font:11px var(--sans)}.footer-social{display:flex;align-items:center;gap:12px}.footer-social a{display:grid;place-items:center;width:40px;height:40px;border:1px solid rgba(255,255,255,.3);border-radius:50%;color:#fff;transition:background .2s,border-color .2s,transform .2s}.footer-social a:hover{background:var(--blue);border-color:var(--blue);transform:translateY(-2px)}.footer-social svg{width:19px;height:19px;fill:currentColor}.footer-social svg rect,.footer-social svg circle:not(:last-child){fill:none}
article{max-width:820px;margin:50px auto}.container>h1,.container article>h1{font:400 clamp(28px,3.7vw,40px)/1.2 var(--serif)}article .cover{display:block;width:min(100%,760px);margin:25px auto;border-radius:2px}article p{line-height:1.85}.video{position:relative;aspect-ratio:16/9;margin:28px 0}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.song{margin:28px 0;padding:clamp(16px,4vw,30px);background:var(--white);border:1px solid var(--line);overflow-x:auto}.song-title{text-align:center;color:var(--gold-dark)}.song-composer{text-align:center;color:var(--muted)}.song-comment{margin:28px 0 10px;color:var(--gold-dark);font-size:1rem}.song section{margin:18px 0;padding:12px 16px;border-left:3px solid var(--line)}.song .chorus{background:#f5f0e7;border-color:var(--gold);border-radius:0 8px 8px 0}.line{display:flex;min-width:max-content;white-space:pre;font:16px/1.8 var(--sans)}.pair{display:inline-flex;flex-direction:column;align-items:flex-start}.pair b{min-height:1.2em;color:#946b2e;font-size:.82em;line-height:1.25}.pair span{white-space:pre}.intro{color:var(--muted)}.print{text-align:center}.print button{padding:9px 18px;border:1px solid var(--gold);border-radius:22px;background:var(--white)}.card{padding:18px;margin:16px 0;background:var(--white);border:1px solid var(--line);border-radius:2px}.card a{color:var(--ink)}
@media(max-width:850px){.header-inner{min-height:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:15px 0;gap:14px}.brand-logo{width:min(190px,52vw)}.nav-toggle{display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--white);color:var(--blue);cursor:pointer}.main-nav{display:none;flex:1 0 100%;width:100%;justify-content:flex-start;gap:8px 20px;padding:15px 18px;border-radius:8px}.main-nav.is-open{display:flex}.main-nav a{padding:9px 2px;font-size:13px}.home-hero{grid-template-columns:1fr 1fr}.quick-links{grid-template-columns:repeat(2,1fr)}.post-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.tag-alphabetical-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.footer-inner{flex-wrap:wrap}}
@media(max-width:600px){body{font-size:15px}.header-inner{width:90%}.brand-name{font-size:23px}.main-nav{gap:8px 17px}.main-nav a{font-size:11px}.container{width:90%;margin-bottom:48px}.home-intro{padding:28px 0 22px}.home-intro p{font-size:14px}.home-hero{grid-template-columns:1fr}.hero-image{min-height:225px;aspect-ratio:16/9}.hero-copy{padding:25px 23px 29px}.hero-copy h2{font-size:30px}.home-section{padding-top:38px}.section-heading h2{font-size:25px}.section-heading p{display:none}.quick-links{gap:9px}.quick-link{min-height:76px;padding:11px;gap:9px}.quick-icon{width:34px;height:34px;flex-basis:34px;font-size:17px}.quick-link strong{font-size:12px}.quick-link small{font-size:10px}.post-grid{grid-template-columns:1fr;gap:16px}.post-card{display:flex;flex-direction:column;min-width:0}.post-card-image{display:block;width:100%;height:auto;min-height:0;aspect-ratio:16/9}.post-card-image img{display:block;width:100%;height:100%;object-fit:cover}.post-card-content{padding:14px 15px 16px}.post-card h2,.post-card h3{font-size:20px;line-height:1.3}.post-card p{font-size:13px}.post-card .text-link{margin-top:10px;font-size:10px}.featured-strip{grid-template-columns:1fr}.tag-liturgical-grid,.tag-alphabetical-grid{grid-template-columns:1fr}.tag-directory{gap:30px}.tag-group{padding:15px}.tag-group li{font-size:13px}.featured-mini{gap:12px;padding:12px}.featured-mini img{width:88px;height:88px;flex-basis:88px}.featured-mini h3{font-size:18px}.footer-inner{align-items:flex-start;flex-direction:column;padding:30px 0;gap:18px}.footer-social{gap:10px}.footer-social a{width:42px;height:42px}.footer-inner>span{padding-top:14px}.container article{margin:30px auto}.song{padding:12px}.line{font-size:15px}.song-tools{gap:8px;padding:10px}.song-tools button{padding:8px 10px;font-size:12px}.song-tools-label{font-size:10px}.song-key{min-width:64px}.song-tools .lyrics-toggle{margin-left:0}.song.lyrics-only .pair b{display:none}.song.lyrics-only .pair span{padding-top:0}.song.lyrics-only .pair{margin-right:0}}
@media print{.site-header,.site-footer,.print,.song-tools{display:none!important}.container{width:100%;margin:0}.song{border:0}.song.lyrics-only .pair b{display:none}}
/* Layout editorial das publicações */
.pagination{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:8px;margin:34px 0 12px}.pagination a,.pagination-current{display:inline-flex;align-items:center;justify-content:center;min-width:40px;min-height:40px;padding:8px 12px;border:1px solid var(--line);background:var(--white);color:var(--blue);font:600 12px/1.3 var(--sans);text-decoration:none}.pagination a:hover,.pagination-current{background:var(--blue);border-color:var(--blue);color:#fff}.post-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:34px;align-items:start;margin:42px auto 0}.post-article{min-width:0;max-width:none;margin:0;background:var(--white);border:1px solid var(--line);padding:clamp(20px,4vw,46px)}.container .post-article{margin:0;max-width:none}.post-header{margin-bottom:24px}.post-header h1{font:400 clamp(29px,3.7vw,42px)/1.16 var(--serif);letter-spacing:-.8px;margin:8px 0 18px}.post-header .post-meta{color:var(--muted);font:11px/1.5 var(--sans);letter-spacing:0;text-transform:none}.post-tags{display:flex;flex-wrap:wrap;gap:8px}.post-tags a{display:inline-flex;padding:6px 10px;border-radius:20px;background:#edf1ff;color:var(--blue);font:600 11px/1.3 var(--sans);text-decoration:none}.post-tags a:hover{background:var(--blue);color:#fff}.post-featured{margin:0 0 28px}.post-featured img{display:block;width:100%;max-height:560px;object-fit:cover}.post-featured figcaption{font:11px/1.5 var(--sans);color:var(--muted);margin-top:7px}.post-content{font:17px/1.85 Georgia,"Times New Roman",serif;overflow-wrap:anywhere}.post-content p{margin:0 0 1.2em}.post-content h2,.post-content h3{line-height:1.3;margin:1.6em 0 .65em}.post-content img{height:auto;max-width:100%}.post-content iframe{max-width:100%}.song-tools{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:10px;margin:0 0 14px;padding:12px;background:var(--soft);border:1px solid var(--line);border-radius:7px;font-family:var(--sans)}.song-tool-group{display:inline-flex;align-items:center;gap:6px}.song-tool-group .song-tools-label{margin-right:3px}.song-tools-label{font:700 11px var(--sans);color:var(--muted);text-transform:uppercase;letter-spacing:.7px}.song-tools button{border:1px solid #d7cfbf;border-radius:5px;background:var(--white);color:var(--blue);padding:8px 13px;font:700 13px var(--sans);cursor:pointer}.song-tools button:hover{border-color:var(--blue)}.song-key{min-width:86px;text-align:center;color:var(--muted);font:600 11px var(--sans)}.song-tools .lyrics-toggle{margin-left:auto}.song.lyrics-only .pair b{display:none}.song.lyrics-only .pair span{padding-top:0}.song.lyrics-only .pair{margin-right:0}.post-intro{font-size:19px;color:var(--muted);font-style:italic}.post-sidebar{display:grid;gap:16px;position:sticky;top:20px}.instagram-card,.post-navigation,.author-card{background:var(--white);border:1px solid var(--line);padding:20px}.instagram-card h2,.post-navigation h2{font:400 22px/1.25 var(--serif);margin:0 0 10px}.instagram-card p:not(.eyebrow){font:13px/1.6 var(--sans);color:var(--muted)}.instagram-follow{display:flex;justify-content:center;align-items:center;padding:12px 15px;border-radius:7px;background:linear-gradient(110deg,#5369ba,#0693e3);color:#fff;text-decoration:none;font:700 12px var(--sans)}.post-neighbor{display:block;padding:13px 0;border-top:1px solid var(--line);text-decoration:none}.post-neighbor small{display:block;color:var(--muted);font:10px/1.4 var(--sans);text-transform:uppercase;letter-spacing:.6px}.post-neighbor strong{display:block;margin-top:5px;font:600 13px/1.4 var(--sans);color:var(--blue)}.post-neighbor.is-empty strong{color:var(--muted);font-weight:400}.author-card{display:flex;align-items:center;gap:13px}.author-card img{width:64px;height:64px;flex:0 0 64px;border-radius:50%;object-fit:cover}.author-card strong{font:700 13px var(--sans)}.author-card p{margin:4px 0;color:var(--muted);font:11px/1.4 var(--sans)}.author-card a{font:600 11px var(--sans);color:var(--blue)}.share-links{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:18px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:30px 0}.share-links span{font:700 11px var(--sans);color:var(--muted)}.share-links a,.share-links button{border:1px solid var(--line);border-radius:5px;padding:7px 10px;background:transparent;color:var(--blue);font:600 11px var(--sans);text-decoration:none;cursor:pointer}.post-related{margin-top:34px}.post-related h2{font:400 25px var(--serif)}.related-post-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.related-post-grid a{display:flex;gap:10px;align-items:center;background:var(--paper);border:1px solid var(--line);padding:9px;text-decoration:none;font:600 12px/1.4 var(--sans)}.related-post-grid img{width:76px;height:60px;object-fit:cover;flex:0 0 76px}.chronological-nav{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:20px 0}.chronological-nav .post-neighbor{background:var(--white);border:1px solid var(--line);padding:15px}.infinite-fallback{text-align:center;font:12px var(--sans)}.infinite-fallback a{color:var(--blue)}.infinite-loading{padding:18px;text-align:center;color:var(--muted);font:12px var(--sans)}.infinite-separator{padding:20px 0;border-top:3px solid var(--blue);font:600 13px var(--sans);color:var(--blue)}.infinite-loaded-post{margin-top:28px;padding-top:28px;border-top:1px solid var(--line)}
@media(max-width:900px){.post-layout{grid-template-columns:1fr}.post-sidebar{position:static;grid-template-columns:repeat(2,minmax(0,1fr))}.post-sidebar .author-card{grid-column:1/-1}}
@media(max-width:600px){.post-layout{margin-top:22px;gap:16px}.post-article{padding:19px 16px}.post-content{font-size:16px;line-height:1.8}.post-sidebar{grid-template-columns:1fr}.post-sidebar .author-card{grid-column:auto}.related-post-grid{grid-template-columns:1fr}.chronological-nav{grid-template-columns:1fr}.post-header h1{font-size:31px}.share-links{gap:6px}.share-links span{width:100%}}
/* Revisão UX: identidade azul consistente e imagens quadradas */
.site-header{background:linear-gradient(112deg,#4057a7 0%,#5369ba 56%,#087fca 100%);border-bottom:0;box-shadow:0 5px 20px rgba(36,58,125,.16)}
.site-header .brand{color:#fff}.site-header .brand-logo{filter:brightness(0) invert(1)}
.site-header .main-nav{background:transparent;box-shadow:none;padding:8px 0}
.site-header .main-nav a{color:#fff}.site-header .main-nav a:hover,.site-header .main-nav a:focus-visible{color:#fff}
.site-header .nav-toggle{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.45);color:#fff}.site-header .nav-toggle span{background:#fff}
.topline{height:4px;background:linear-gradient(90deg,#d9b66f,#f0dcae,#d9b66f)}
.home-hero{grid-template-columns:minmax(0,1fr) minmax(0,.92fr);min-height:0;align-items:stretch}
.hero-image{min-height:0;aspect-ratio:1/1}.hero-image img{object-fit:cover}
.post-card-image{aspect-ratio:1/1}.post-card-image img{display:block;width:100%;height:100%;object-fit:cover}
.post-featured{width:min(100%,680px);aspect-ratio:1/1;margin:0 auto 28px;overflow:hidden;background:var(--soft)}
.post-featured img{display:block;width:100%;height:100%;max-height:none;object-fit:cover}
.related-post-grid img{width:76px;height:76px;aspect-ratio:1/1;flex:0 0 76px;object-fit:cover}
.featured-mini img{width:112px;height:112px;aspect-ratio:1/1;flex:0 0 112px;object-fit:cover}
.post-card-placeholder{aspect-ratio:1/1;min-height:0}
@media(max-width:850px){.site-header .main-nav{background:rgba(13,28,83,.18);padding:12px 16px}.site-header .brand-logo{width:min(190px,52vw)}}
@media(max-width:600px){
 .home-hero{grid-template-columns:1fr}.hero-image{aspect-ratio:1/1;min-height:0}
 .post-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 .post-card{display:flex;flex-direction:column;min-width:0}
 .post-card-image{width:100%;height:auto;min-height:0;aspect-ratio:1/1}
 .post-card-content{padding:12px 12px 14px}
 .post-card h2,.post-card h3{font-size:17px;line-height:1.28}
 .post-card p{font-size:12px;line-height:1.55}
 .post-card .text-link{font-size:9px;letter-spacing:.5px}
 .featured-mini img{width:88px;height:88px;flex-basis:88px}
 .post-featured{width:min(100%,520px);margin-bottom:22px}
 .related-post-grid img{width:68px;height:68px;flex-basis:68px}
}
@media(max-width:360px){.post-grid{grid-template-columns:1fr}}

/* Cifras: controles funcionais, leitura confortável e rolagem horizontal apenas quando necessária */
.post-card-image{aspect-ratio:1/1}
@media(max-width:600px){.post-card-image{aspect-ratio:1/1}}
.song{width:100%;max-width:100%;min-width:0;overflow-x:auto;overscroll-behavior-inline:contain;-webkit-overflow-scrolling:touch}
.song .line{font-size:var(--song-font-size,16px)}
.song-tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:18px 0 12px;padding:12px;background:var(--white);border:1px solid var(--line);border-radius:10px}
.song-tool-group{display:inline-flex;align-items:center;gap:6px;min-height:40px}
.song-tools-label{font:700 11px/1.3 var(--sans);color:var(--muted);margin-right:2px}
.song-tools button{display:inline-flex;align-items:center;justify-content:center;min-width:40px;min-height:40px;padding:7px 11px;border:1px solid #d7d0c4;border-radius:8px;background:#fff;color:var(--blue);font:700 15px/1 var(--sans);cursor:pointer;touch-action:manipulation}
.song-tools button:hover,.song-tools button:focus-visible{background:var(--blue);border-color:var(--blue);color:#fff}
.song-tools button:focus-visible{outline:3px solid #d9b66f;outline-offset:2px}
.song-key{min-width:84px;text-align:center;color:var(--ink);font:600 12px/1.3 var(--sans)}
.song-tools .lyrics-toggle{font-size:12px;min-width:120px}
.song.lyrics-only .pair b{visibility:hidden}
.song .pair b{user-select:none}
.post-content,.post-article,.post-layout{min-width:0}
@media(max-width:600px){
 .song-tools{align-items:stretch;gap:8px;padding:10px}
 .song-tool-group{flex:1 1 135px;justify-content:center}
 .song-tools .lyrics-toggle{flex:1 1 100%;width:100%;min-height:42px}
 .song{margin:18px 0;padding:12px}
 .song section{margin:14px 0;padding:10px}
 .song .line{line-height:1.9}
 .post-featured{width:100%}
 .post-sidebar,.post-article,.post-content{min-width:0}
}
@media(max-width:380px){
 .song-tool-group{flex-basis:100%;justify-content:flex-start}
 .song-tools .lyrics-toggle{flex-basis:100%}
 .post-article{padding:16px 12px}
}

.site-header .main-nav{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0;background:transparent;box-shadow:none}.site-header .main-nav-links{display:flex;align-items:center;justify-content:center;gap:clamp(12px,1.65vw,24px);flex-wrap:wrap;padding:11px 18px;border-radius:8px;background:inherit;box-shadow:none}.site-header .main-nav-links a{color:var(--ink)}.site-header .main-nav-links a:hover,.site-header .main-nav-links a:focus-visible{color:var(--gold-dark)}
.site-header .main-nav .site-tools{flex:1 0 100%;display:flex;justify-content:flex-end;align-items:center;gap:8px;margin:0;padding:5px 2px 0;border-top:1px solid rgba(255,255,255,.18);background:transparent;box-shadow:none}
.site-header .site-tools .site-tool-button,.site-header .site-tools .font-tools button{min-height:29px;padding:4px 9px;border:1px solid rgba(255,255,255,.32);border-radius:6px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.88);font:500 10px/1.2 var(--sans)}
.site-header .site-tools .font-tools{gap:4px;color:rgba(255,255,255,.68);font:500 10px var(--sans)}
.site-header .site-tools .font-tools button{min-width:30px;font-weight:700}
.site-layout{width:min(1440px,96%);margin:0 auto 76px;display:grid;grid-template-columns:minmax(0,1fr) 258px;gap:28px;align-items:start}
.site-layout>.container,.site-layout>.bible-main{width:100%;max-width:1180px;margin:0;min-width:0}
.site-sidebar{display:grid;gap:13px;position:sticky;top:18px;margin:28px 0 0;min-width:0}
.site-sidebar-card{padding:17px;background:var(--white);border:1px solid var(--line);border-radius:8px;min-width:0}
.site-sidebar-card h2{margin:0 0 10px;font:400 21px/1.25 var(--serif);color:var(--ink)}
.site-sidebar-card p:not(.eyebrow){margin:0 0 12px;color:var(--muted);font:12px/1.65 var(--sans)}
.site-sidebar-nav{display:grid;gap:2px}
.site-sidebar-nav a{display:flex;align-items:center;gap:10px;padding:9px 3px;border-top:1px solid var(--line);color:var(--blue);font:600 12px/1.4 var(--sans);text-decoration:none}
.site-sidebar-nav a span{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:var(--soft);font-size:14px}
.site-sidebar-nav a:hover,.site-sidebar-link:hover{text-decoration:underline;text-underline-offset:3px}
.site-sidebar-link{font:700 10px var(--sans);color:var(--blue);text-decoration:none}
.site-sidebar-social .instagram-follow{margin:10px 0 0}
.site-sidebar-author{display:flex;align-items:center;gap:9px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}
.site-sidebar-author img{width:36px;height:36px;flex:0 0 36px;border-radius:50%;object-fit:cover}
.site-sidebar-author strong,.site-sidebar-author small{display:block;font-family:var(--sans)}
.site-sidebar-author strong{font-size:11px}.site-sidebar-author small{margin-top:2px;color:var(--muted);font-size:10px}
.post-layout{display:block}
.santo-intro{margin:32px auto 20px}
.santo-day-card{max-width:900px;margin:0 auto;padding:clamp(18px,4vw,34px);background:var(--white);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 28px rgba(40,35,25,.05);min-height:220px}
.santo-loading{display:grid;place-items:center;min-height:180px;color:var(--muted);font:13px var(--sans)}
.santo-spinner{width:25px;height:25px;border:2px solid var(--line);border-top-color:var(--blue);border-radius:50%;animation:eco-spin .8s linear infinite}
@keyframes eco-spin{to{transform:rotate(360deg)}}
.santo-day-header{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,.62fr);gap:24px;align-items:center;margin-bottom:24px}
.santo-day-header h2{margin:5px 0 8px;font:400 clamp(25px,3vw,36px)/1.2 var(--serif);color:var(--ink)}
.santo-date{color:var(--muted);font:11px var(--sans)}
.santo-day-image{display:block;width:100%;max-height:300px;aspect-ratio:4/3;object-fit:contain;background:var(--soft);border-radius:8px}
.santo-day-text{font:16px/1.85 var(--serif);color:var(--ink);white-space:pre-line}
.santo-day-text p{margin:0 0 16px}
.santo-other{margin-top:26px;padding-top:18px;border-top:1px solid var(--line)}
.santo-other h3{font:400 21px var(--serif);margin:0 0 12px}
.santo-other ul{margin:0;padding-left:20px;color:var(--muted);font:13px/1.7 var(--sans)}
.santo-source{text-align:center;color:var(--muted);font:11px var(--sans);margin:16px 0 30px}
@media(max-width:1100px){.site-layout{width:92%;grid-template-columns:minmax(0,1fr) 230px;gap:18px}.site-sidebar{top:12px}}
@media(max-width:850px){.site-layout{display:flex;flex-direction:column;width:90%;gap:22px}.site-layout>.container,.site-layout>.bible-main{width:100%}.site-sidebar{position:static;width:100%;margin:0;grid-template-columns:repeat(2,minmax(0,1fr))}.site-sidebar-card{padding:15px}.site-header .main-nav{display:none;flex:1 0 100%;width:100%;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:0;padding:0;background:transparent;box-shadow:none}.site-header .main-nav.is-open{display:flex}.site-header .main-nav-links{display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:12px 15px;border-radius:8px;background:rgba(13,28,83,.18);box-shadow:none}.site-header .main-nav a{padding:10px 2px;border-bottom:1px solid rgba(255,255,255,.13)}.site-header .main-nav .site-tools{flex:0 0 auto;width:100%;justify-content:flex-start;margin-top:9px;padding:12px 0 2px;border-top:1px solid rgba(255,255,255,.2)}.site-header .site-tools .site-tool-button,.site-header .site-tools .font-tools button{min-height:38px;padding:7px 11px;font-size:12px}.site-header .site-tools .font-tools{font-size:12px}.site-header .site-tools .font-tools button{min-width:38px}}
@media(max-width:520px){.site-sidebar{grid-template-columns:1fr}.santo-day-header{grid-template-columns:1fr}.santo-day-image{max-height:250px;aspect-ratio:16/9}.santo-day-card{padding:16px}.santo-day-text{font-size:15px}}
html[data-theme="dark"] .site-sidebar-card,html[data-theme="dark"] .santo-day-card{background:#232832!important;color:#e8e6e1!important;border-color:#414854!important}
html[data-theme="dark"] .site-sidebar-card h2,html[data-theme="dark"] .santo-day-header h2,html[data-theme="dark"] .santo-day-text{color:#e8e6e1!important}
html[data-theme="dark"] .site-sidebar-nav a{color:#b9c6ff}
html[data-theme="dark"] .site-sidebar-nav a span{background:#303744}
html[data-theme="dark"] .santo-day-image{background:#303744}
@media print{.site-sidebar{display:none!important}}

/* Acabamento global: conteúdo e navegação lateral em todas as rotas */
.site-layout{width:min(1440px,96%);margin:0 auto 72px;grid-template-columns:minmax(0,1fr) 258px;gap:28px}
.site-layout>main{min-width:0}
.site-layout>.container,.site-layout>.bible-main{max-width:none;width:100%;min-width:0}
.site-sidebar{align-self:start}
.site-sidebar-card{box-shadow:0 8px 24px rgba(40,35,25,.045)}
.site-sidebar-card .eyebrow{margin:0 0 7px}
.site-sidebar-nav a{transition:background .18s ease,color .18s ease;padding:10px 7px;border-radius:6px;border-top:0}
.site-sidebar-nav a:hover{background:var(--soft);text-decoration:none}
.site-sidebar-link{display:inline-flex;margin-top:10px}
@media(max-width:1100px){.site-layout{width:92%;grid-template-columns:minmax(0,1fr) 230px;gap:18px}}
@media(max-width:850px){.site-layout{width:90%;display:flex;flex-direction:column;gap:24px}.site-layout>main{width:100%}.site-sidebar{width:100%;position:static;margin:0;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){.site-sidebar{grid-template-columns:1fr}.site-sidebar-card{padding:16px}}

/* Santo do Dia: leitura editorial, com destaque para imagem e seções */
.santo-intro{max-width:960px;margin:38px auto 22px}
.santo-intro h1{font-size:clamp(34px,5vw,48px);letter-spacing:-1.2px}
.santo-intro>p:last-child{max-width:620px;font-size:15px;line-height:1.7}
.santo-day-card{max-width:960px;min-height:260px;margin:0 auto;padding:0;overflow:hidden;border-radius:12px;box-shadow:0 14px 38px rgba(40,35,25,.075)}
.santo-editorial-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,.62fr);gap:clamp(22px,4vw,44px);align-items:center;padding:clamp(22px,4vw,42px);background:linear-gradient(135deg,#f5f1e8 0%,#fffefa 70%)}
.santo-editorial-heading h2{max-width:620px;margin:8px 0 12px;font:400 clamp(30px,4vw,44px)/1.12 var(--serif);letter-spacing:-.8px;color:var(--ink)}
.santo-date{display:inline-flex;align-items:center;gap:7px;margin:0;padding:8px 12px;border:1px solid var(--line);border-radius:30px;background:rgba(255,255,255,.72);font:600 11px/1.3 var(--sans);color:var(--muted)}
.santo-stale-note{margin:12px 0 0;color:var(--muted);font:11px/1.5 var(--sans)}
.santo-portrait{margin:0;min-width:0}
.santo-portrait img{display:block;width:100%;max-height:340px;aspect-ratio:4/3;object-fit:cover;border-radius:9px;box-shadow:0 12px 28px rgba(35,30,20,.14)}
.santo-portrait figcaption{margin:7px 0 0;text-align:right;color:var(--muted);font:10px/1.4 var(--sans)}
.santo-story{max-width:780px;margin:0 auto;padding:clamp(24px,4vw,44px)}
.santo-story-section{margin:0 0 28px}
.santo-story-section:last-child{margin-bottom:0}
.santo-story-section h2{margin:0 0 10px;color:var(--gold-dark);font:700 11px/1.4 var(--sans);letter-spacing:1.2px;text-transform:uppercase}
.santo-story-section p{margin:0;color:#454237;font:17px/1.9 var(--serif);white-space:pre-line}
.santo-story-section .santo-quote{margin:16px 0;padding:17px 21px;border-left:3px solid var(--gold);background:var(--paper);color:var(--ink)}
.santo-story-section .santo-quote p{font-style:italic}
.santo-other{margin:0;padding:24px clamp(22px,4vw,42px) 30px;border-top:1px solid var(--line);background:var(--paper)}
.santo-other h2{margin:4px 0 16px;font:400 25px/1.25 var(--serif);color:var(--ink)}
.santo-other ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 24px;margin:0;padding:0;list-style:none}
.santo-other li{position:relative;padding:9px 10px 9px 25px;border-bottom:1px solid var(--line);font:13px/1.5 var(--sans);color:var(--muted)}
.santo-other li:before{content:"✦";position:absolute;left:4px;color:var(--gold)}
.santo-error{max-width:620px;margin:auto;padding:30px;text-align:center;font:14px/1.7 var(--sans)}
.santo-error strong{display:block;margin-bottom:8px;font:600 18px var(--serif)}
.santo-error button{margin:12px auto}
.santo-source{margin:15px auto 38px}
html[data-theme="dark"] .santo-editorial-head{background:linear-gradient(135deg,#252b35,#20252e)}
html[data-theme="dark"] .santo-story-section p{color:#e8e6e1}
html[data-theme="dark"] .santo-story-section h2,html[data-theme="dark"] .santo-other h2{color:#e2bd80}
html[data-theme="dark"] .santo-story-section .santo-quote,html[data-theme="dark"] .santo-other{background:#1d222b}
html[data-theme="dark"] .santo-date{background:#303744;color:#e8e6e1;border-color:#4b5565}
html[data-theme="dark"] .santo-other li{border-color:#414854;color:#d1d4da}
@media(max-width:700px){.santo-editorial-head{grid-template-columns:1fr;padding:22px}.santo-portrait{max-width:460px;width:100%;margin:0 auto}.santo-portrait img{max-height:280px;aspect-ratio:16/10}.santo-story{padding:24px 21px}.santo-story-section p{font-size:16px;line-height:1.85}.santo-other ul{grid-template-columns:1fr}.santo-other{padding:22px 21px}}
@media print{.santo-day-card{box-shadow:none;border:0}.santo-editorial-head{background:#fff}.santo-portrait img{box-shadow:none}}

/* UX responsivo: navegação, cards e destaque editorial */
.site-header .main-nav-links{
  background:#263653;
  color:#fff;
  box-shadow:0 5px 14px rgba(24,38,63,.14);
}
.site-header .main-nav-links a,
.site-header .main-nav-links a:hover,
.site-header .main-nav-links a:focus-visible{
  color:#fff;
}
.site-header .main-nav-links a:hover,
.site-header .main-nav-links a:focus-visible{
  text-decoration:underline;
  text-decoration-thickness:2px;
  text-underline-offset:5px;
}
.site-header .main-nav .site-tools{
  border-top:0;
  padding-top:8px;
}
.site-header .site-tools .site-tool-button,
.site-header .site-tools .font-tools button{
  border-color:rgba(38,54,83,.22);
  background:rgba(38,54,83,.06);
  color:#263653;
}
.site-header .site-tools .font-tools{color:#536078}
.home-hero{
  grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr);
  min-width:0;
}
.home-hero>*{min-width:0}
.hero-image{min-width:0;min-height:360px}
.hero-image img{object-fit:cover}
.hero-copy{min-width:0;overflow-wrap:anywhere}
.hero-copy h2{font-size:clamp(25px,2.8vw,36px);overflow-wrap:anywhere}
.post-grid{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}
.post-card{display:flex;flex-direction:column;min-width:0;overflow:hidden}
.post-card-image{width:100%;aspect-ratio:16/10;min-width:0}
.post-card-image img{display:block;width:100%;height:100%;object-fit:cover}
.post-card-content{display:flex;flex:1;flex-direction:column;align-items:flex-start;min-width:0}
.post-card h2,.post-card h3{width:100%;overflow-wrap:anywhere}
.post-card-content>p:not(.post-meta){overflow-wrap:anywhere}
.post-card .text-link{margin-top:auto;padding-top:16px}
.post-layout,.post-article,.post-sidebar{min-width:0}
.post-content{overflow-wrap:anywhere}
.post-content img,.post-content video,.post-content iframe{max-width:100%}
@media(max-width:1100px){
  .home-hero{grid-template-columns:minmax(0,1fr)}
  .hero-image{min-height:0;aspect-ratio:16/9;max-height:390px}
  .hero-copy{padding:clamp(24px,4vw,38px)}
  .post-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
  .featured-strip{grid-template-columns:1fr}
  .post-layout{grid-template-columns:minmax(0,1fr) 260px;gap:20px}
}
@media(max-width:850px){
  .site-header .main-nav-links{width:100%;background:#263653}
  .site-header .main-nav .site-tools{border-top:0;margin-top:4px;padding:8px 0 0}
  .home-hero{grid-template-columns:minmax(0,1fr)}
  .hero-image{aspect-ratio:16/9;max-height:340px}
  .post-layout{display:block}
}
@media(max-width:640px){
  .post-grid{grid-template-columns:minmax(0,1fr);gap:16px}
  .post-card{display:grid;grid-template-columns:minmax(112px,38%) minmax(0,1fr);align-items:stretch}
  .post-card-image{height:100%;min-height:150px;aspect-ratio:auto}
  .post-card-content{padding:14px 13px}
  .post-card h2,.post-card h3{font-size:19px;line-height:1.25}
  .post-card-content>p:not(.post-meta){font-size:13px;line-height:1.5}
  .post-card .post-meta{font-size:10px;letter-spacing:.5px}
  .post-card .text-link{padding-top:12px;font-size:10px}
  .home-hero{grid-template-columns:minmax(0,1fr)}
  .hero-image{aspect-ratio:16/10;max-height:260px}
  .hero-copy{padding:22px 20px 25px}
  .hero-copy h2{font-size:clamp(25px,7vw,31px)}
  .hero-copy p{font-size:14px;line-height:1.7}
  .site-header .main-nav-links{gap:0;padding:8px 13px}
  .site-header .main-nav-links a{padding:10px 2px;font-size:13px}
}
@media(max-width:390px){
  .post-card{grid-template-columns:1fr}
  .post-card-image{height:auto;aspect-ratio:16/9;min-height:0}
  .post-card-content{padding:15px}
}

/* Ajustes finais de navegação, tipografia e proporção das imagens */
.site-header .main-nav-links{background:transparent;box-shadow:none}
.site-header .main-nav .site-tools{
  align-self:stretch;justify-content:flex-end;padding:8px 2px 0;
  border:0;border-radius:0;background:transparent;color:#fff;
}
.site-header .site-tools .font-tools{color:rgba(255,255,255,.78)}
.site-header .site-tools .site-tool-button,
.site-header .site-tools .font-tools button{
  border-color:rgba(255,255,255,.32);background:rgba(255,255,255,.08);color:#fff;
}
.site-header .site-tools .site-tool-button:hover,
.site-header .site-tools .font-tools button:hover{
  border-color:rgba(255,255,255,.7);background:rgba(255,255,255,.18);color:#fff;
}
.post-card p{font-size:11px}
.hero-copy p,.post-card-content>p:not(.post-meta){
  font-size:calc(12px * var(--site-font-scale, 1))!important;
}
.post-card-image,.post-featured,.hero-image{aspect-ratio:1/1}
.post-card-image img,.post-featured img,.hero-image img{
  width:100%;height:100%;object-fit:cover;
}
.post-featured img{object-fit:contain;background:var(--soft)}
.post-content img{
  display:block;max-width:100%;height:auto;aspect-ratio:auto;object-fit:contain;
}
@media(min-width:851px) and (max-width:1355px){
  .home-hero{grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);align-items:stretch}
  .hero-image{min-height:0;aspect-ratio:1/1;max-height:none}
  .hero-copy{min-width:0;padding:clamp(22px,3vw,38px)}
  .hero-copy h2{font-size:clamp(23px,2.6vw,34px)}
}
@media(max-width:850px){
  .site-header .main-nav-links{background:transparent;box-shadow:none}
  .site-header .main-nav .site-tools{
    width:100%;justify-content:flex-start;padding:10px 2px 0;background:transparent;
  }
}
@media(max-width:640px){
  .post-card-image{aspect-ratio:1/1}
  .post-featured{width:min(100%,520px);aspect-ratio:1/1}
  .hero-image{aspect-ratio:1/1;max-height:none}
  .hero-copy p,.post-card-content>p:not(.post-meta){
    font-size:calc(12px * var(--site-font-scale, 1))!important;
  }
}


/* Destaque centralizado em telas intermediárias */
@media(min-width:641px) and (max-width:1300px){
  .home-hero{grid-template-columns:minmax(0,1fr)}
  .home-hero .hero-image{
    display:block;width:min(100%,680px);justify-self:center;
    min-height:0;max-height:none;aspect-ratio:1/1;margin-inline:auto;
  }
  .home-hero .hero-copy{width:100%;min-width:0}
}
.site-header .main-nav .site-tools{padding:8px 2px 5px}
@media(max-width:850px){
  .site-header .main-nav .site-tools{padding:8px 2px 5px}
}


`;}
function sitemapStylesheet() {
  return '<?xml version="1.0" encoding="UTF-8"?>'+
    '<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    '<xsl:output method="html" encoding="UTF-8"/><xsl:template match="/"><html lang="pt-BR"><head><meta charset="utf-8"/><title>Sitemaps - Eco da Palavra</title><style>body{font:16px Arial;margin:40px;color:#29251f}table{border-collapse:collapse;width:100%}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}a{color:#8a642d}</style></head><body><h1>Sitemap - Eco da Palavra</h1><table><tr><th>Endereço</th><th>Última modificação</th></tr><xsl:for-each select="s:urlset/s:url"><tr><td><a><xsl:attribute name="href"><xsl:value-of select="s:loc"/></xsl:attribute><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="s:lastmod"/></td></tr></xsl:for-each><xsl:for-each select="s:sitemapindex/s:sitemap"><tr><td><a><xsl:attribute name="href"><xsl:value-of select="s:loc"/></xsl:attribute><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="s:lastmod"/></td></tr></xsl:for-each></table></body></html></xsl:template></xsl:stylesheet>';
}
async function main() {
  fs.rmSync(OUT,{recursive:true,force:true});
  const results=await Promise.all([fetchAll("posts"),fetchAll("pages"),fetchAll("categories"),fetchAll("tags")]);
  const posts=results[0].filter(p=>p.status==="publish" && p.slug);
  const pages=results[1].filter(p=>p.status==="publish" && p.slug);
  const categories=results[2].filter(t=>t.count>0 && t.slug);
  const tags=results[3].filter(t=>t.count>0 && t.slug);
  const pageById=new Map(pages.map(p=>[p.id,p]));
  const seen=new Set();

  const sortedPosts=posts.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  for(const p of posts){
    const route=postPath(p);
    if(seen.has(route)) throw Error("URL duplicada entre artigos: "+route);
    seen.add(route);
    renderPost(p,posts,tags);
  }
  for(const p of pages) renderPage(p,pageById,sortedPosts);
  write(path.join(OUT,"santo-do-dia","index.html"),shell("Santo do Dia",santoDoDiaMarkup(),"Conheça a história e o testemunho dos santos celebrados hoje.",SITE_URL+"/santo-do-dia/"));
  const reflectionCategory=categories.find(c=>{
    const name=String(c.name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const slug=String(c.slug||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    return name==="reflexao dominical" || slug==="reflexao-dominical";
  });
  const reflectionPosts=reflectionCategory
    ? sortedPosts.filter(p=>(p.categories||[]).includes(reflectionCategory.id))
    : [];
  const featured=reflectionPosts[0] || sortedPosts[0];
  const secondary=(reflectionPosts.filter(p=>p.id!== (featured&&featured.id)).concat(sortedPosts.filter(p=>p.id!==(featured&&featured.id)))).slice(0,2);
  const recent=sortedPosts.filter(p=>p.id!==(featured&&featured.id)).slice(0,6);
  const imageFor=(p,cls)=> {
    const image=featuredImages(p)[0];
    return image ? '<img class="'+cls+'" src="'+esc(image)+'" alt="'+esc(p.title&&p.title.rendered||"")+'" loading="lazy">' : '<div class="'+cls+' empty-image" aria-hidden="true">Eco</div>';
  };
  const excerptFor=p=>plain(p.excerpt&&p.excerpt.rendered||p.content&&p.content.rendered||"").slice(0,190);
  const dateFor=p=> {
    if(!p||!p.date) return "";
    const d=new Date(p.date);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"});
  };
  const featureHtml=featured ? '<section class="home-hero"><a class="hero-image'+(featuredImages(featured).length?"":" no-image")+'" href="'+urlPath(postPath(featured))+'">'+imageFor(featured,"")+'</a><div class="hero-copy"><p class="eyebrow">'+(reflectionPosts.length?"Reflexão Dominical":"Em destaque")+'</p><h2>'+esc(plain(featured.title&&featured.title.rendered||"Em destaque"))+'</h2><p>'+esc(excerptFor(featured))+'</p><a class="text-link" href="'+urlPath(postPath(featured))+'">Continuar a leitura <span aria-hidden="true">→</span></a></div></section>' : "";
  const quickLinks='<section class="home-section"><div class="section-heading"><div><p>Alimente sua fé</p><h2>Explore o Eco da Palavra</h2></div></div><div class="quick-links"><a class="quick-link" href="'+urlPath("liturgia-diaria")+'"><span class="quick-icon">†</span><span><strong>Liturgia Diária</strong><small>A Palavra de cada dia</small></span></a><a class="quick-link" href="'+urlPath("biblia")+'"><span class="quick-icon">✦</span><span><strong>Bíblia</strong><small>Encontre a Palavra</small></span></a><a class="quick-link" href="'+urlPath("santo-do-dia")+'"><span class="quick-icon">☼</span><span><strong>Santo do Dia</strong><small>Exemplos de fé</small></span></a><a class="quick-link" href="'+urlPath("category/musica")+'"><span class="quick-icon">♫</span><span><strong>Músicas</strong><small>Cantos e cifras</small></span></a></div></section>';
  
  const recentHtml='<section class="home-section" id="ultimas-publicacoes"><div class="section-heading"><div><p>Novidades</p><h2>Últimas publicações</h2></div><a href="'+urlPath("publicacoes")+'">Todas as publicações <span aria-hidden="true">→</span></a></div><div class="post-grid">'+recent.slice(0,9).map(p=>'<article class="post-card"><a class="post-card-image" href="'+urlPath(postPath(p))+'">'+imageFor(p,"")+'</a><div class="post-card-content"><p class="post-meta">'+esc(dateFor(p))+'</p><h3><a href="'+urlPath(postPath(p))+'">'+esc(plain(p.title&&p.title.rendered||"Sem título"))+'</a></h3><p>'+esc(excerptFor(p).slice(0,125))+'</p><a class="text-link" href="'+urlPath(postPath(p))+'">Leia mais →</a></div></article>').join("")+'</div></section>';
  const normalizeTagName=value=>plain(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const liturgicalOrder=["Tempo Comum","Advento","Natal","Quaresma","Páscoa","Solenidades"];
  const liturgicalTags=new Map(liturgicalOrder.map(name=>[name,[]]));
  const generalTags=[];
  function liturgicalGroup(tag){
    const name=normalizeTagName(tag.name);
    if(name.includes("solenidade")) return "Solenidades";
    if(name.includes("tempo comum")) return "Tempo Comum";
    if(name.includes("advento")) return "Advento";
    if(name.includes("natal")) return "Natal";
    if(name.includes("quaresma")) return "Quaresma";
    if(name.includes("pascoa")) return "Páscoa";
    return null;
  }
  function liturgicalOrdinal(tag){
    const name=normalizeTagName(tag.name);
    const numeric=name.match(/(?:^|\s)(\d+)\s*(?:º|°|o)?/);
    if(numeric) return Number(numeric[1]);
    const roman=name.match(/\b(i{1,3}|iv|v|vi{0,3}|ix|x)\s+domingo\b/);
    if(roman){const values={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10};return values[roman[1]]||99;}
    return 999;
  }
  for(const tag of tags){
    const group=liturgicalGroup(tag);
    if(group) liturgicalTags.get(group).push(tag);
    else generalTags.push(tag);
  }
  const renderTagItems=items=>'<ul>'+items.map(t=>'<li><a href="'+urlPath("tag/"+t.slug)+'">'+esc(plain(t.name))+'</a><span>'+Number(t.count||0)+'</span></li>').join("")+'</ul>';
  const liturgicalHtml=liturgicalOrder.map(group=>{
    const items=liturgicalTags.get(group).slice().sort((a,b)=>{
      const diff=liturgicalOrdinal(a)-liturgicalOrdinal(b);
      return diff || plain(a.name).localeCompare(plain(b.name),"pt-BR");
    });
    return items.length?'<section class="tag-group tag-liturgical-group"><h2>'+esc(group)+'</h2>'+renderTagItems(items)+'</section>':"";
  }).join("");
  const tagGroups=new Map();
  for(const tag of generalTags.slice().sort((a,b)=>plain(a.name).localeCompare(plain(b.name),"pt-BR"))){
    const letter=(plain(tag.name).trim().charAt(0)||"#").toLocaleUpperCase("pt-BR");
    if(!tagGroups.has(letter)) tagGroups.set(letter,[]);
    tagGroups.get(letter).push(tag);
  }
  const alphabeticalHtml=Array.from(tagGroups.entries()).map(([letter,items])=>'<section class="tag-group"><h2>'+esc(letter)+'</h2>'+renderTagItems(items)+'</section>').join("");
  const tagTreeHtml='<div class="tag-directory"><section class="liturgical-directory" aria-label="Tempos e celebrações litúrgicas"><h2 class="directory-title">Ano litúrgico</h2><div class="tag-liturgical-grid">'+liturgicalHtml+'</div></section><section class="alphabetical-directory" aria-label="Demais temas em ordem alfabética"><h2 class="directory-title">Outros temas</h2><div class="tag-alphabetical-grid">'+alphabeticalHtml+'</div></section></div>';
  const popularTags=tags.slice().sort((a,b)=>(b.count||0)-(a.count||0)).slice(0,14);
  const tagPreview='<section class="home-section"><div class="section-heading"><div><p>Navegue pelos assuntos</p><h2>Explore por temas</h2></div><a href="'+urlPath("tags")+'">Todas as tags →</a></div><div class="tag-cloud">'+popularTags.map(t=>'<a href="'+urlPath("tag/"+t.slug)+'">'+esc(plain(t.name))+'</a>').join("")+'</div></section>';
  const homeDescription="No Eco da Palavra, buscamos refletir sobre os detalhes das leituras diárias que podem passar despercebidos nas homilias. Cada versículo tem uma riqueza infinita, e aqui, ecoamos essas pequenas grandes revelações para alimentar a fé e aprofundar a vivência da Palavra de Deus no dia a dia.";
  const homeBody='<section class="home-intro"><h1>A Palavra que ilumina o caminho</h1><p>'+esc(homeDescription)+'</p></section>'+featureHtml+quickLinks+recentHtml+tagPreview;
  write(path.join(OUT,"index.html"),shell("Início",homeBody,homeDescription,SITE_URL+"/"));

  const adminEntry='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#5369ba"><title>Administração | Eco da Palavra</title><link rel="icon" type="image/png" href="'+LOGOS.favicon+'"><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(145deg,#f7f5ef,#eef0f8);color:#292b36;font-family:"Open Sans",Arial,sans-serif}.entry{width:min(100%,480px);padding:clamp(28px,6vw,48px);border:1px solid #e5e3dc;border-radius:24px;background:#fff;box-shadow:0 18px 55px rgba(35,45,85,.10);text-align:center}.logo{display:block;width:min(100%,250px);max-height:90px;object-fit:contain;margin:0 auto 30px}.eyebrow{margin:0 0 10px;color:#5369ba;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}h1{margin:0 0 14px;font-family:Georgia,serif;font-size:clamp(27px,5vw,36px);font-weight:500;color:#292b36}p{margin:0 auto 28px;max-width:340px;color:#666b78;line-height:1.7;font-size:15px}.button{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 24px;border-radius:999px;background:#5369ba;color:#fff;text-decoration:none;font-size:14px;font-weight:700;transition:background .2s,transform .2s}.button:hover{background:#4055a2;transform:translateY(-1px)}.button:focus-visible{outline:3px solid #aab6ed;outline-offset:4px}.foot{margin:24px 0 0;font-size:12px;color:#9699a2}</style></head><body><main class="entry"><img class="logo" src="'+LOGOS.horizontal+'" alt="Eco da Palavra"><p class="eyebrow">Espaço editorial</p><h1>Administração</h1><p>Entre no painel para criar, editar e gerenciar as publicações do Eco da Palavra.</p><a class="button" href="https://admin-alpha-ten-19.vercel.app/">Acessar painel administrativo <span aria-hidden="true">→</span></a><p class="foot">A autenticação é realizada com sua conta WordPress.com.</p></main></body></html>';
  write(path.join(OUT,"admin","index.html"),adminEntry);
  write(path.join(OUT,"tags","index.html"),shell("Temas e tags",'<header class="archive-intro"><p class="eyebrow">Explore o conteúdo</p><h1>Temas e tags</h1><p>Encontre reflexões e publicações organizadas pelos assuntos que atravessam a Palavra de Deus.</p></header>'+tagTreeHtml,"Navegue por todos os temas e tags do Eco da Palavra.",SITE_URL+"/tags/"));
  const publicationPageSize=12;
  const publicationTotalPages=Math.max(1,Math.ceil(sortedPosts.length/publicationPageSize));
  function publicationPagination(current){
    if(publicationTotalPages<2)return "";
    const link=(page,label)=>page===current?'<span class="pagination-current" aria-current="page">'+label+'</span>':'<a href="'+urlPath(page===1?"publicacoes":"publicacoes/page/"+page)+'">'+label+'</a>';
    let html='<nav class="pagination" aria-label="Paginação das publicações">';
    if(current>1)html+=link(current-1,"← Anterior");
    const start=Math.max(1,current-2),end=Math.min(publicationTotalPages,current+2);
    for(let page=start;page<=end;page++)html+=link(page,String(page));
    if(current<publicationTotalPages)html+=link(current+1,"Próxima →");
    return html+'</nav>';
  }
  for(let pageNumber=1;pageNumber<=publicationTotalPages;pageNumber++){
    const pagePosts=sortedPosts.slice((pageNumber-1)*publicationPageSize,pageNumber*publicationPageSize);
    const publicationCards=pagePosts.map(p=>'<article class="post-card"><a class="post-card-image" href="'+urlPath(postPath(p))+'">'+imageFor(p,"")+'</a><div class="post-card-content"><p class="post-meta">'+esc(dateFor(p))+'</p><h2><a href="'+urlPath(postPath(p))+'">'+esc(plain(p.title&&p.title.rendered||"Sem título"))+'</a></h2><p>'+esc(excerptFor(p).slice(0,150))+'</p><a class="text-link" href="'+urlPath(postPath(p))+'">Leia mais →</a></div></article>').join("");
    const pageTitle=pageNumber===1?"Todas as publicações":"Publicações — Página "+pageNumber;
    const pageRoute=pageNumber===1?"/publicacoes/":"/publicacoes/page/"+pageNumber+"/";
    const pageBody='<header class="archive-intro"><h1>Todas as publicações</h1></header><div class="post-grid">'+publicationCards+'</div>'+publicationPagination(pageNumber);
    write(path.join(OUT,"publicacoes",pageNumber===1?"":"page/"+pageNumber,"index.html"),shell(pageTitle,pageBody,"Todas as publicações do Eco da Palavra, da mais recente para a mais antiga.",SITE_URL+pageRoute));
  }
  write(path.join(OUT,"assets/style.css"),css());
  write(path.join(OUT,"assets/accessibility.css"),fs.readFileSync(path.join(process.cwd(),"assets/accessibility.css"),"utf8"));
  write(path.join(OUT,"assets/accessibility.js"),fs.readFileSync(path.join(process.cwd(),"assets/accessibility.js"),"utf8"));
  write(path.join(OUT,"assets/songs.js"),fs.readFileSync(path.join(process.cwd(),"assets/songs.js"),"utf8"));
  write(path.join(OUT,"assets/santo-do-dia.js"),fs.readFileSync(path.join(process.cwd(),"assets/santo-do-dia.js"),"utf8"));
  const liturgySource=fs.readFileSync(path.join(process.cwd(),"pages/liturgia-diaria.html"),"utf8");
  write(path.join(OUT,"liturgia-diaria","index.html"),liturgySource.replace(/__BASE_PATH__/g,BASE_PATH).replace(/__SITE_HEADER__/g,siteHeader()).replace(/__SITE_SIDEBAR__/g,siteSidebar()));
  write(path.join(OUT,"404.html"),shell("Página não encontrada","<h1>Página não encontrada</h1>","Página não encontrada.",SITE_URL+urlPath("404.html")));
  write(path.join(OUT,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: "+SITE_URL+"/sitemap_index.xml\n");

  const categoryEntries=[];
  for(const cat of categories){
    const items=posts.filter(p=>(p.categories||[]).includes(cat.id));
    renderArchive(cat.name,items,"category",cat.slug);
    categoryEntries.push({loc:SITE_URL+"/category/"+cat.slug+"/",lastmod:items.map(modified).filter(Boolean).sort().pop() || modified(cat),images:Array.from(new Set(items.flatMap(featuredImages)))});
  }
  const tagEntries=[];
  for(const tag of tags){
    const items=posts.filter(p=>(p.tags||[]).includes(tag.id));
    renderArchive(tag.name,items,"tag",tag.slug);
    tagEntries.push({loc:SITE_URL+"/tag/"+tag.slug+"/",lastmod:items.map(modified).filter(Boolean).sort().pop() || modified(tag),images:Array.from(new Set(items.flatMap(featuredImages)))});
  }

  const postEntries=posts.map(p=>({loc:SITE_URL+postPath(p),lastmod:modified(p),images:featuredImages(p)}));
  const pageEntries=pages.map(p=>({loc:SITE_URL+pagePath(p,pageById),lastmod:modified(p),images:featuredImages(p)}));
  if(!pageEntries.some(e=>e.loc===SITE_URL+"/liturgia-diaria/")) pageEntries.push({loc:SITE_URL+"/liturgia-diaria/",lastmod:modified(sortedPosts[0]) || modified(pages[0]) || new Date().toISOString(),images:[]});
  if(!pageEntries.some(e=>e.loc===SITE_URL+"/santo-do-dia/")) pageEntries.push({loc:SITE_URL+"/santo-do-dia/",lastmod:modified(sortedPosts[0]) || new Date().toISOString(),images:[]});
  writeUrlset("post-sitemap.xml",postEntries);
  writeUrlset("page-sitemap.xml",pageEntries);
  writeUrlset("category-sitemap.xml",categoryEntries);
  const tagFiles=[];
  const tagSitemapCount=Math.max(3,Math.ceil(tagEntries.length/SITEMAP_CHUNK_SIZE));
  for(let i=0;i<tagSitemapCount;i++){
    const filename="post_tag-sitemap"+(i+1)+".xml";
    writeUrlset(filename,tagEntries.slice(i*SITEMAP_CHUNK_SIZE,(i+1)*SITEMAP_CHUNK_SIZE));
    tagFiles.push(filename);
  }
  const sitemapFiles=["post-sitemap.xml","page-sitemap.xml","category-sitemap.xml"].concat(tagFiles);
  const latest=posts.concat(pages,categories,tags).map(modified).filter(Boolean).sort().pop() || new Date().toISOString();
  writeSitemapIndex(sitemapFiles,latest);
  write(path.join(OUT,"main-sitemap.xsl"),sitemapStylesheet());
  write(path.join(OUT,".nojekyll"),"");

  const files=[];
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const full=path.join(dir,entry.name);
      if(entry.isDirectory()) walk(full); else files.push(full);
    }
  }
  walk(OUT);
  const totalBytes=files.reduce((n,f)=>n+fs.statSync(f).size,0);
  if(totalBytes>1024*1024*1024) throw Error("Site gerado excede o limite de 1 GB do GitHub Pages.");
  console.log("Build concluído.");
  console.log("Posts: "+posts.length+" | Páginas: "+pages.length+" | Categorias: "+categories.length+" | Tags: "+tags.length);
  console.log("Arquivos: "+files.length+" | Tamanho gerado: "+(totalBytes/1024/1024).toFixed(2)+" MB");
  console.log("BASE_PATH: "+BASE_PATH+" | Sitemap index: sitemap_index.xml");
}
main().catch(e=>{console.error(e);process.exit(1);});
