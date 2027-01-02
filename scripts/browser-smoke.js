const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve("dist");
const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".png":"image/png", ".jpg":"image/jpeg", ".svg":"image/svg+xml", ".webp":"image/webp", ".ico":"image/x-icon", ".xml":"application/xml; charset=utf-8", ".txt":"text/plain; charset=utf-8" };
const server = http.createServer((req,res)=>{
  const pathname = decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
  let file = path.resolve(root, "." + pathname);
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file,"index.html");
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end("Not found"); return; }
  res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream"});
  fs.createReadStream(file).pipe(res);
});

(async()=>{
  if (!fs.existsSync(path.join(root,"index.html"))) throw new Error("dist/index.html não encontrado; execute os geradores antes dos testes.");
  await new Promise(resolve=>server.listen(4173,"127.0.0.1",resolve));
  const browser = await chromium.launch({headless:true});
  const failures = [];
  async function check(name,fn){
    const context = await browser.newContext({viewport:{width:390,height:844}});
    try { await fn(context); console.log("PASS "+name); }
    catch(error){ failures.push(name+": "+error.message); console.error("FAIL "+name+" — "+error.message); }
    finally { await context.close(); }
  }
  try {
    await check("consentimento: rejeitar, persistir e não carregar GTM",async context=>{
      const page=await context.newPage();
      await page.route("https://www.googletagmanager.com/**",route=>route.abort());
      await page.goto("http://127.0.0.1:4173/");
      await page.locator("#eco-cookie-banner").waitFor({state:"visible"});
      await page.locator("[data-eco-reject]").click();
      if(await page.locator("#eco-cookie-banner").isVisible()) throw new Error("banner continuou visível após rejeitar");
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("eco-cookie-consent-v1")));
      if(!saved || saved.analytics!==false || saved.marketing!==false) throw new Error("preferências de rejeição não foram persistidas");
      if(await page.locator('script[src*="googletagmanager.com/gtm.js"]').count()) throw new Error("GTM foi carregado após rejeição");
      const savedEvents=await page.evaluate(()=>window.dataLayer.filter(x=>x&&x.event).map(x=>x.event));
      if(!savedEvents.includes("eco_cookie_consent_saved")) throw new Error("evento de gravação do consentimento não foi emitido");
      await page.reload();
      if(await page.locator("#eco-cookie-banner").isVisible()) throw new Error("banner reapareceu após recarregar");
      const events=await page.evaluate(()=>window.dataLayer.filter(x=>x&&x.event).map(x=>x.event));
      if(events.includes("page_view")) throw new Error("page_view foi emitido sem consentimento");
    });
    await check("preferências: foco, Escape e restauração",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/");
      await page.locator("[data-eco-customize]").click();
      const dialog=page.locator("#eco-cookie-dialog");
      await dialog.waitFor({state:"visible"});
      if(!(await page.locator("#eco-consent-analytics").evaluate(el=>el===document.activeElement))) throw new Error("foco inicial não foi para a primeira preferência");
      await page.keyboard.press("Escape");
      if(await dialog.isVisible()) throw new Error("Escape não fechou o diálogo");
      if(!(await page.locator("[data-eco-customize]").evaluate(el=>el===document.activeElement))) throw new Error("foco não retornou ao acionador");
    });
    await check("leitor: iniciar, pausar, continuar e parar",async context=>{
      await context.addInitScript(()=>{
        window.__speech={spoken:[],cancelled:0,paused:0,resumed:0};
        Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:function(text){this.text=text;}});
        Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices:()=>[{lang:"pt-BR"}],speak:u=>window.__speech.spoken.push(u.text),cancel:()=>window.__speech.cancelled++,pause:()=>window.__speech.paused++,resume:()=>window.__speech.resumed++}});
      });
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/biblia/genesis/1/");
      const panel=page.locator(".reading-assistant").first();
      await panel.locator('[data-speech="play"]').click();
      if(await panel.locator('[data-speech="pause"]').isDisabled()) throw new Error("pausar permaneceu desabilitado após iniciar");
      await panel.locator('[data-speech="pause"]').click();
      if(await panel.locator('[data-speech="pause"]').textContent()!=="Continuar") throw new Error("controle não mudou para Continuar");
      await panel.locator('[data-speech="pause"]').click();
      await panel.locator('[data-speech="stop"]').click();
      if(!(await panel.locator('[data-speech="stop"]').isDisabled())) throw new Error("parar permaneceu habilitado após interromper");
      const state=await page.evaluate(()=>window.__speech);
      if(!state.spoken.length || state.paused!==1 || state.resumed!==1 || state.cancelled<2) throw new Error("API de voz não recebeu os comandos esperados: "+JSON.stringify(state));
    });
    await check("compartilhamento: página de oração e links sociais",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/oracoes/oracao-eucaristica/oracao-eucaristica-ii/");
      const nav=page.locator("main .eco-share-links");
      await nav.waitFor({state:"visible"});
      for(const host of ["facebook.com/sharer","api.whatsapp.com/send","linkedin.com/sharing"]) {
        if(!(await nav.locator("a").evaluateAll((links,expectedHost)=>links.some(a=>a.href.includes(expectedHost)),host))) throw new Error("link de compartilhamento ausente: "+host);
      }
      const url=await nav.locator(".eco-copy-link").getAttribute("data-copy-url");
      if(!url || !url.includes("/oracao-eucaristica-ii/")) throw new Error("URL de cópia incorreta");
    });
    await check("compartilhamento dinâmico: conteúdo e data atualizados",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/liturgia-diaria/?date=2027-01-02");
      await page.evaluate(()=>{
        history.replaceState({}, "", "/liturgia-diaria/?date=2027-01-03");
        const section=document.createElement("section");
        section.className="celebration";
        section.innerHTML='<h2 class="celebration-title">Celebração de teste</h2><div class="reader-wrap"><section class="reading-assistant"><button data-speech="play">Ouvir</button></section></div>';
        document.querySelector("main").appendChild(section);
      });
      const nav=page.locator("main .eco-share-links");
      await nav.waitFor({state:"visible"});
      const copy=await nav.locator(".eco-copy-link").getAttribute("data-copy-url");
      const whatsapp=await nav.locator('a[href*="api.whatsapp.com"]').getAttribute("href");
      if(!copy.includes("date=2027-01-03") || !decodeURIComponent(whatsapp).includes("date=2027-01-03")) throw new Error("links não acompanharam a data atualizada");
    });
    await check("responsividade: oração sem rolagem horizontal",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/oracoes/oracao-eucaristica/");
      const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
      if(dims.scroll>dims.width+1) throw new Error("rolagem horizontal: viewport "+dims.width+"px, documento "+dims.scroll+"px");
    });

    await check("tema e fonte: alternância, persistência e dataLayer",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/liturgia-diaria/?date=2027-01-02");
      const before=await page.evaluate(()=>({theme:document.documentElement.dataset.theme,size:getComputedStyle(document.documentElement).getPropertyValue("--reading-size").trim()}));
      await page.locator("#themeBtn").click();
      const afterTheme=await page.evaluate(()=>document.documentElement.dataset.theme);
      if(afterTheme===before.theme) throw new Error("tema não alternou");
      await page.locator("#fontUp").click();
      const afterSize=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--reading-size").trim());
      if(!afterSize || afterSize===before.size) throw new Error("tamanho da fonte não mudou");
      const events=await page.evaluate(()=>window.dataLayer.filter(x=>x&&x.event==="eco_accessibility_setting").map(x=>x.setting));
      if(!events.includes("theme")||!events.includes("font_scale")) throw new Error("eventos de acessibilidade ausentes: "+events.join(","));
      await page.reload();
      if(await page.evaluate(()=>document.documentElement.dataset.theme)!==afterTheme) throw new Error("tema não persistiu após recarregar");
    });
    await check("menu móvel: teclado, aria-expanded e foco",async context=>{
      const page=await context.newPage({viewport:{width:390,height:844}});
      await page.goto("http://127.0.0.1:4173/");
      const toggle=page.locator(".site-header .nav-toggle");
      const nav=page.locator("#main-nav");
      await toggle.waitFor({state:"visible"});
      await toggle.focus();
      await page.keyboard.press("Enter");
      if(await toggle.getAttribute("aria-expanded")!=="true") throw new Error("Enter não abriu o menu");
      if(!(await nav.evaluate(el=>el.classList.contains("is-open")))) throw new Error("menu não recebeu is-open");
      if(!(await toggle.evaluate(el=>el===document.activeElement))) throw new Error("foco saiu do botão após abrir");
      await page.keyboard.press("Space");
      if(await toggle.getAttribute("aria-expanded")!=="false") throw new Error("Espaço não fechou o menu");
    });
    await check("leitor dinâmico: inicialização após atualização da Liturgia",async context=>{
      await context.addInitScript(()=>{
        window.__speech={spoken:[],cancelled:0,paused:0,resumed:0};
        Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:function(text){this.text=text;}});
        Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices:()=>[{lang:"pt-BR"}],speak:u=>window.__speech.spoken.push(u.text),cancel:()=>window.__speech.cancelled++,pause:()=>window.__speech.paused++,resume:()=>window.__speech.resumed++}});
      });
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/liturgia-diaria/?date=2027-01-02");
      await page.locator("#liturgiaContent").evaluate(root=>{
        root.innerHTML='<section class="celebration"><h2 class="celebration-title">Celebração inserida dinamicamente</h2><section class="reading-assistant"><button type="button" data-speech="play">Ouvir</button><button type="button" data-speech="pause" disabled>Pausar</button><button type="button" data-speech="stop" disabled>Parar</button><label>Velocidade <select data-speech="rate"><option value="1" selected>1×</option></select></label><p data-speech="status"></p></section><p class="plain-paragraph">Texto litúrgico de teste para leitura.</p></section>';
      });
      const panel=page.locator("#liturgiaContent .reading-assistant");
      await panel.locator('[data-speech="play"]').click();
      if(await panel.locator('[data-speech="pause"]').isDisabled()) throw new Error("leitor dinâmico não foi inicializado");
      await panel.locator('[data-speech="stop"]').click();
      const state=await page.evaluate(()=>window.__speech);
      if(!state.spoken.length||state.cancelled<1) throw new Error("comandos do leitor dinâmico não chegaram à API");
    });
    await check("GTM: só carregar após consentimento e emitir bootstrap",async context=>{
      const page=await context.newPage();
      await page.route("https://www.googletagmanager.com/**",route=>route.abort());
      await page.goto("http://127.0.0.1:4173/");
      if(await page.locator('script[src*="googletagmanager.com/gtm.js"]').count()) throw new Error("GTM carregou antes da escolha");
      await page.locator("[data-eco-accept]").click();
      const gtm=page.locator('script[src*="googletagmanager.com/gtm.js?id=GTM-TEST123"]');
      if(await gtm.count()!==1) throw new Error("script GTM não foi inserido após consentimento");
      const bootstrap=await page.evaluate(()=>({start:window.dataLayer.some(x=>x&&x.event==="gtm.js"&&x["gtm.start"]),consent:window.dataLayer.some(x=>x&&x.event==="eco_consent_update")}));
      if(!bootstrap.start||!bootstrap.consent) throw new Error("bootstrap GTM ou atualização de consentimento ausente");
    });
    await check("consentimento: aceitar todos e personalizar",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/");
      await page.locator("[data-eco-accept]").click();
      const accepted=await page.evaluate(()=>({saved:JSON.parse(localStorage.getItem("eco-cookie-consent-v1")),events:window.dataLayer.filter(x=>x&&x.event).map(x=>x.event)}));
      if(!accepted.saved||accepted.saved.analytics!==true||accepted.saved.marketing!==true) throw new Error("aceitação integral não foi persistida");
      if(!accepted.events.includes("page_view")||!accepted.events.includes("eco_consent_update")) throw new Error("eventos de consentimento/page_view ausentes");
      await page.evaluate(()=>localStorage.removeItem("eco-cookie-consent-v1"));
      await page.reload();
      await page.locator("[data-eco-customize]").click();
      await page.locator("#eco-consent-analytics").check();
      await page.locator("#eco-consent-marketing").uncheck();
      await page.locator("[data-eco-save]").click();
      const custom=await page.evaluate(()=>JSON.parse(localStorage.getItem("eco-cookie-consent-v1")));
      if(!custom||custom.analytics!==true||custom.marketing!==false) throw new Error("preferências personalizadas não foram persistidas");
    });
    await check("responsividade: páginas principais em múltiplas larguras",async context=>{
      const page=await context.newPage();
      const paths=["/","/oracoes/oracao-eucaristica/","/biblia/genesis/1/","/liturgia-diaria/?date=2027-01-02"];
      for(const width of [320,360,390,768,1024,1440]){
        await page.setViewportSize({width,height:900});
        for(const path of paths){
          await page.goto("http://127.0.0.1:4173"+path,{waitUntil:"domcontentloaded"});
          await page.waitForTimeout(120);
          const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
          if(dims.scroll>dims.width+1) throw new Error(path+" excede viewport "+width+"px (documento "+dims.scroll+"px)");
        }
      }
    });
    await check("dataLayer: navegação interna registrada",async context=>{
      const page=await context.newPage();
      await page.goto("http://127.0.0.1:4173/");
      const toggle=page.locator(".site-header .nav-toggle");
      await toggle.click();
      const link=page.locator('#main-nav a[href]').first();
      await link.waitFor({state:"visible"});
      await link.evaluate(a=>a.addEventListener("click",e=>e.preventDefault(),{once:true}));
      await link.click();
      const events=await page.evaluate(()=>window.dataLayer.filter(x=>x&&x.event==="eco_internal_navigation"));
      if(!events.length) throw new Error("eco_internal_navigation não foi emitido");
    });
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
  if(failures.length){ console.error("\nFalhas:\n"+failures.join("\n")); process.exit(1); }
  console.log("\nTodos os testes funcionais de navegador passaram.");
})().catch(error=>{console.error(error);server.close();process.exit(1);});
