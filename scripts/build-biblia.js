const fs = require("node:fs");
const path = require("node:path");
const OUT = path.join(process.cwd(), "dist");
const SITE = "https://ecodapalavra.com.br";
const BASE = String(process.env.BASE_PATH || "/site/").replace(/^\/?/, "/").replace(/\/?$/, "/");
const DATA_DIR = path.join(process.cwd(), "data", "biblia-ave-maria");
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function write(file, data) { fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file,data,"utf8"); }
function verses(list) {
  return (list || []).map(v => '<p class="bible-verse" id="versiculo-'+Number(v.versiculo)+'"><sup>'+Number(v.versiculo)+'</sup><span>'+esc(v.texto)+'</span></p>').join("\n");
}
function chapterNav(book, s, current) {
  return '<nav class="bible-chapter-nav" aria-label="Capítulos de '+esc(book.nome)+'">'+book.capitulos.map(c => {
    const n=Number(c.capitulo); return '<a href="'+BASE+'biblia/'+s+'/'+n+'/"'+(current===n?' aria-current="page"':'')+'>'+n+'</a>';
  }).join("")+'</nav>';
}
function readingAssistantMarkup() {
  return '<section class="reading-assistant" aria-label="Leitura em voz alta"><div class="reading-assistant__title">Ouvir texto bíblico</div><div class="reading-assistant__controls"><button type="button" data-speech="play">Ouvir</button><button type="button" data-speech="pause" disabled>Pausar</button><button type="button" data-speech="stop" disabled>Parar</button><label>Velocidade <select data-speech="rate"><option value="0.8">0,8×</option><option value="1" selected>1×</option><option value="1.2">1,2×</option><option value="1.5">1,5×</option></select></label></div><p class="reading-assistant__status" data-speech="status" aria-live="polite">A leitura usa a voz disponível no seu dispositivo.</p></section>';
}
function layout(title, description, canonical, body, ld) {
  const t=fs.readFileSync(path.join(OUT,"index.html"),"utf8");
  const header=(t.match(/<div class="topline"><\/div><header[\s\S]*?<\/header>/)||[""])[0];
  const footer=(t.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)||[""])[0];
  const sidebar=(t.match(/<aside class="site-sidebar"[\s\S]*?<\/aside>/)||[""])[0];
  if(!header||!footer||!sidebar) throw Error("Cabeçalho, sidebar ou rodapé do site não encontrado.");
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#5369ba">'+
    '<title>'+esc(title)+' | Eco da Palavra</title><meta name="description" content="'+esc(description.slice(0,160))+'"><link rel="canonical" href="'+esc(canonical)+'">'+
    '<meta property="og:type" content="article"><meta property="og:site_name" content="Eco da Palavra"><meta property="og:title" content="'+esc(title)+' | Eco da Palavra"><meta property="og:description" content="'+esc(description.slice(0,160))+'"><meta property="og:url" content="'+esc(canonical)+'">'+
    '<link rel="stylesheet" href="'+BASE+'assets/style.css"><link rel="stylesheet" href="'+BASE+'assets/biblia.css">'+
    (ld?'<script type="application/ld+json">'+JSON.stringify(ld).replace(/</g,"\\u003c")+'</script>':"")+
    '<link rel="stylesheet" href="'+BASE+'assets/accessibility.css"><script src="'+BASE+'assets/accessibility.js" defer></script></head><body><a class="skip-link" href="#main-content">Pular para o conteúdo</a>'+header+'<div class="site-layout"><main class="container bible-main" id="main-content" tabindex="-1">'+body+'</main>'+sidebar+'</div>'+footer+
    '<script src="'+BASE+'assets/biblia.js" defer></script><script>(function(){var b=document.querySelector(".nav-toggle"),n=document.getElementById("main-nav");if(b&&n)b.addEventListener("click",function(){var o=b.getAttribute("aria-expanded")==="true";b.setAttribute("aria-expanded",String(!o));n.classList.toggle("is-open",!o);});})();</script></body></html>';
}
function bookLd(book,s,desc) {
  return {"@context":"https://schema.org","@type":"Book","name":book.nome+" — Bíblia Ave Maria","inLanguage":"pt-BR","url":SITE+"/biblia/"+s+"/","description":desc,"isPartOf":{"@type":"Book","name":"Bíblia Ave Maria"},"publisher":{"@type":"Organization","name":"Eco da Palavra","url":SITE}};
}
async function main() {
  const data = {antigoTestamento:[], novoTestamento:[]};
  const shards = fs.readdirSync(DATA_DIR).filter(name => /^parte-\d+\.json$/.test(name)).sort();
  if (!shards.length) throw Error("Base local da Bíblia não encontrada em "+DATA_DIR);
  for (const name of shards) {
    const shard = JSON.parse(fs.readFileSync(path.join(DATA_DIR,name),"utf8"));
    for (const [testament,list] of Object.entries(shard)) {
      if (!Array.isArray(data[testament]) || !Array.isArray(list)) throw Error("Estrutura inválida na base local: "+name);
      data[testament].push(...list);
    }
  }
  const totalBooks = Object.values(data).reduce((n,list)=>n+list.length,0);
  if (totalBooks !== 73) throw Error("Base local incompleta: "+totalBooks+" livros.");
  const groups=Object.entries(data);
  const books=groups.flatMap(([testament,list])=>list.map(book=>({testament,book})));
  if(books.length<60) throw Error("JSON incompleto: "+books.length+" livros.");
  const desc="Leia a Bíblia Ave Maria online. Navegue pelos livros do Antigo e do Novo Testamento, capítulos e versículos em uma experiência simples e organizada.";
  const directory=groups.map(([key,list])=>{
    const label=key==="antigoTestamento"?"Antigo Testamento":"Novo Testamento";
    return '<section class="bible-testament"><h2>'+label+'</h2><ul class="bible-book-grid">'+list.map(book=>'<li><a href="'+BASE+'biblia/'+slug(book.nome)+'/"><span>'+esc(book.nome)+'</span><small>'+book.capitulos.length+' capítulos</small></a></li>').join("")+'</ul></section>';
  }).join("");
  const indexBody='<header class="bible-intro"><p class="eyebrow">Leitura e oração</p><h1>Bíblia Ave Maria</h1><p>Encontre os livros da Sagrada Escritura e escolha um capítulo para iniciar sua leitura.</p><label for="bible-book-search">Buscar livro</label><input id="bible-book-search" class="bible-search" type="search" placeholder="Digite o nome de um livro..." autocomplete="off"></header><div class="bible-book-directory">'+directory+'</div><p class="bible-credit">Dados da Bíblia Ave Maria. Projeto e exibidor: <a href="https://github.com/JosueSantos/wp-biblia-ave-maria-plugin">Eco da Palavra</a>.</p>';
  const indexLd={"@context":"https://schema.org","@type":"CollectionPage","name":"Bíblia Ave Maria","description":desc,"url":SITE+"/biblia/","inLanguage":"pt-BR","mainEntity":{"@type":"ItemList","numberOfItems":books.length,"itemListElement":books.map((x,i)=>({"@type":"ListItem","position":i+1,"name":x.book.nome,"url":SITE+"/biblia/"+slug(x.book.nome)+"/"}))}};
  write(path.join(OUT,"biblia","index.html"),layout("Bíblia Ave Maria",desc,SITE+"/biblia/",indexBody,indexLd));
  const sitemap=[SITE+"/biblia/"];
  for(const item of books) {
    const book=item.book, s=slug(book.nome), bookUrl=SITE+"/biblia/"+s+"/";
    const bookDesc="Leia "+book.nome+" na Bíblia Ave Maria. Consulte todos os capítulos e versículos.";
    const crumbs='<nav class="bible-breadcrumb"><a href="'+BASE+'biblia/">Bíblia Ave Maria</a><span>›</span><span>'+esc(book.nome)+'</span></nav>';
    const allChapters=book.capitulos.map(ch=>'<section class="bible-chapter" id="capitulo-'+Number(ch.capitulo)+'"><h2><a href="'+BASE+'biblia/'+s+'/'+Number(ch.capitulo)+'/">Capítulo '+Number(ch.capitulo)+'</a></h2>'+verses(ch.versiculos)+'</section>').join("");
    const bookBody=crumbs+'<header class="bible-book-header"><p class="eyebrow">'+(item.testament==="antigoTestamento"?"Antigo Testamento":"Novo Testamento")+'</p><h1>'+esc(book.nome)+'</h1><p>Leia os '+book.capitulos.length+' capítulos de '+esc(book.nome)+' na Bíblia Ave Maria.</p></header>'+chapterNav(book,s,0)+'<div class="bible-chapters">'+readingAssistantMarkup()+allChapters+'</div><p class="bible-credit">Texto bíblico: <a href="https://github.com/JosueSantos/wp-biblia-ave-maria-plugin">Bíblia Ave Maria — projeto Eco da Palavra</a>.</p>';
    write(path.join(OUT,"biblia",s,"index.html"),layout(book.nome+" — Bíblia Ave Maria",bookDesc,bookUrl,bookBody,bookLd(book,s,bookDesc)));
    sitemap.push(bookUrl);
    for(let i=0;i<book.capitulos.length;i++) {
      const ch=book.capitulos[i], n=Number(ch.capitulo), url=bookUrl+n+"/";
      const prev=i?Number(book.capitulos[i-1].capitulo):0, next=i<book.capitulos.length-1?Number(book.capitulos[i+1].capitulo):0;
      const chapterDesc="Leia "+book.nome+", capítulo "+n+", na Bíblia Ave Maria. Consulte os versículos e continue sua leitura da Sagrada Escritura.";
      const nav='<nav class="bible-breadcrumb"><a href="'+BASE+'biblia/">Bíblia Ave Maria</a><span>›</span><a href="'+BASE+'biblia/'+s+'/">'+esc(book.nome)+'</a><span>›</span><span>Capítulo '+n+'</span></nav>';
      const chapterBody=nav+'<header class="bible-book-header"><p class="eyebrow">Bíblia Ave Maria · '+esc(book.nome)+'</p><h1>'+esc(book.nome)+' — Capítulo '+n+'</h1><p>Leitura do capítulo '+n+' de '+esc(book.nome)+'.</p></header>'+chapterNav(book,s,n)+'<article class="bible-reading">'+readingAssistantMarkup()+'<h2>'+esc(book.nome)+' '+n+'</h2>'+verses(ch.versiculos)+'</article><nav class="bible-prev-next">'+(prev?'<a href="'+BASE+'biblia/'+s+'/'+prev+'/">← Capítulo anterior</a>':'<span></span>')+(next?'<a href="'+BASE+'biblia/'+s+'/'+next+'/">Próximo capítulo →</a>':'<a href="'+BASE+'biblia/">Voltar aos livros</a>')+'</nav><p class="bible-credit">Texto bíblico: <a href="https://github.com/JosueSantos/wp-biblia-ave-maria-plugin">Bíblia Ave Maria — projeto Eco da Palavra</a>.</p>';
      const ld={"@context":"https://schema.org","@type":"Chapter","name":book.nome+" "+n+" — Bíblia Ave Maria","inLanguage":"pt-BR","url":url,"isPartOf":bookLd(book,s,chapterDesc),"position":n};
      write(path.join(OUT,"biblia",s,String(n),"index.html"),layout(book.nome+" "+n+" — Bíblia Ave Maria",chapterDesc,url,chapterBody,ld));
      sitemap.push(url);
    }
  }
  // URLs antigas do WordPress: /biblia/?livro=slug e /biblia/?livro=slug&cap=n.
  const redirect='(function(){var q=new URLSearchParams(location.search),b=q.get("livro"),c=q.get("cap");if(!b)return;var s=b.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(!s)return;var u="'+BASE+'biblia/"+s+"/";if(c&&/^\\d+$/.test(c))u+=Number(c)+"/";location.replace(u);})();';
  let old=fs.readFileSync(path.join(OUT,"biblia","index.html"),"utf8");
  old=old.replace("</body>","<script>"+redirect+"</script></body>");
  write(path.join(OUT,"biblia","index.html"),old);
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemap.map(u=>'<url><loc>'+u+'</loc></url>').join("")+'</urlset>';
  write(path.join(OUT,"biblia-sitemap.xml"),xml);
  const sm=path.join(OUT,"sitemap_index.xml");
  let smText=fs.readFileSync(sm,"utf8");
  if(!smText.includes(SITE+"/biblia-sitemap.xml")) smText=smText.replace("</sitemapindex>",'<sitemap><loc>'+SITE+'/biblia-sitemap.xml</loc><lastmod>'+new Date().toISOString()+'</lastmod></sitemap></sitemapindex>');
  write(sm,smText);
  const css=[
".bible-main{max-width:1000px;padding-bottom:30px}",
".bible-intro,.bible-book-header{max-width:780px;margin:38px auto 26px;text-align:center}",
".bible-intro h1,.bible-book-header h1{margin:0 0 12px;font:400 clamp(32px,5vw,48px)/1.15 Georgia,serif}",
".bible-intro>p,.bible-book-header>p{color:var(--muted);font-size:16px}",
".bible-intro label{display:block;margin:24px 0 7px;text-align:left;font:700 12px var(--sans);color:var(--gold-dark)}",
".bible-search{width:100%;padding:13px 15px;border:1px solid var(--line);border-radius:7px;background:var(--white);font:15px var(--sans)}",
".bible-book-directory{display:grid;gap:25px}.bible-testament{padding:22px;background:var(--white);border:1px solid var(--line)}",
".bible-testament h2{margin:0 0 16px;padding-bottom:10px;border-bottom:1px solid var(--line);font:400 27px Georgia,serif;color:var(--gold-dark)}",
".bible-book-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;list-style:none;padding:0;margin:0}",
".bible-book-grid a{height:100%;min-height:58px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;border:1px solid var(--line);background:#fcfaf6;text-decoration:none;border-radius:5px}",
".bible-book-grid a span{font:600 13px/1.35 var(--sans)}.bible-book-grid a small{flex-shrink:0;color:var(--muted);font:10px var(--sans)}",
".bible-breadcrumb{display:flex;flex-wrap:wrap;gap:9px;margin:25px 0 10px;color:var(--muted);font:12px var(--sans)}.bible-breadcrumb a{color:var(--gold-dark);text-decoration:none}",
".bible-chapter-nav{display:flex;flex-wrap:wrap;gap:7px;margin:22px 0 28px;padding:15px;background:var(--white);border:1px solid var(--line);border-radius:7px}",
".bible-chapter-nav a{display:grid;place-items:center;min-width:37px;height:37px;padding:0 8px;border:1px solid var(--line);border-radius:5px;background:#faf8f3;font:600 12px var(--sans);text-decoration:none}",
".bible-chapter-nav a:hover,.bible-chapter-nav a[aria-current=page]{background:var(--blue);border-color:var(--blue);color:#fff}",
".bible-chapters{display:grid;gap:26px}.bible-chapter,.bible-reading{padding:clamp(18px,4vw,30px);background:var(--white);border:1px solid var(--line);border-radius:7px}",
".bible-chapter h2,.bible-reading h2{margin:0 0 18px;padding-bottom:11px;border-bottom:1px solid var(--line);font:400 25px Georgia,serif;color:var(--gold-dark)}.bible-chapter h2 a{color:inherit;text-decoration:none}",
".bible-verse{display:grid;grid-template-columns:25px minmax(0,1fr);gap:8px;margin:0 0 10px;font:17px/1.85 Georgia,serif;color:#302e28}",
".bible-verse sup{padding-top:5px;color:var(--gold-dark);font:700 11px/1.4 var(--sans);text-align:right}",
".bible-prev-next{display:flex;justify-content:space-between;gap:12px;margin:22px 0}.bible-prev-next a{padding:11px 14px;border:1px solid var(--line);background:var(--white);color:var(--gold-dark);font:600 12px var(--sans);text-decoration:none;border-radius:5px}",
".bible-credit{margin:30px 0;color:var(--muted);font:11px/1.6 var(--sans);text-align:center}.bible-credit a{color:var(--gold-dark)}",
"@media(max-width:700px){.bible-intro,.bible-book-header{margin:27px auto 20px}.bible-testament{padding:15px}.bible-book-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.bible-book-grid a{min-height:56px;padding:9px}.bible-book-grid a span{font-size:12px}.bible-book-grid a small{font-size:9px}.bible-chapter-nav{gap:6px;padding:10px}.bible-chapter-nav a{min-width:34px;height:34px}.bible-chapter,.bible-reading{padding:17px 14px}.bible-verse{font-size:16px;line-height:1.8;grid-template-columns:22px minmax(0,1fr);gap:7px}}",
"@media(max-width:380px){.bible-book-grid{grid-template-columns:1fr}}",
"@media print{.site-header,.site-footer,.bible-chapter-nav,.bible-breadcrumb,.bible-prev-next{display:none!important}.bible-main{width:100%;max-width:none}.bible-reading,.bible-chapter{border:0;padding:0}.bible-verse{break-inside:avoid}}"
  ].join("\n");
  const js='(function(){var i=document.getElementById("bible-book-search");if(i)i.addEventListener("input",function(){var q=i.value.toLocaleLowerCase("pt-BR");document.querySelectorAll(".bible-book-grid li").forEach(function(li){li.hidden=!li.textContent.toLocaleLowerCase("pt-BR").includes(q);});document.querySelectorAll(".bible-testament").forEach(function(s){s.hidden=!s.querySelector(".bible-book-grid li:not([hidden])");});});})();';
  write(path.join(OUT,"assets","biblia.css"),css);
  write(path.join(OUT,"assets","biblia.js"),js);
  console.log("Bíblia gerada: "+books.length+" livros, "+sitemap.length+" URLs.");
}
main().catch(e=>{console.error(e);process.exit(1);});
