# Eco da Palavra

Frontend estático alimentado pelo WordPress.com.

- CMS: https://ecodapalavra8.wordpress.com/
- API REST: https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com
- O GitHub Actions consulta posts, páginas, categorias e tags e publica o resultado no GitHub Pages.
- Artigos preservam o permalink original do WordPress: /AAAA/MM/DD/slug/.
- Páginas preservam a hierarquia de páginas; categorias usam /category/slug/ e tags usam /tag/slug/.
- Os sitemaps são gerados no formato legado: sitemap_index.xml, post-sitemap.xml, page-sitemap.xml, category-sitemap.xml e post_tag-sitemapN.xml.
- O gerador inclui datas de modificação e imagens destacadas nos sitemaps.
- Conteúdos com [chordpress] recebem uma apresentação própria de letra e cifras.

## Build local

Requer Node.js 20 ou superior. Execute `node scripts/build.js`; os arquivos gerados ficam em `dist/`.

Para testar como GitHub Pages de projeto, use `BASE_PATH=/site/`. No domínio próprio, o valor será `BASE_PATH=/`.

## Publicação

Em Settings → Pages, escolha GitHub Actions como fonte de publicação.

Não altere o DNS de ecodapalavra.com.br antes de validar a publicação no endereço temporário do GitHub Pages e comparar todos os endereços com os sitemaps atuais.
