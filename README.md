# Eco da Palavra

Frontend estático alimentado pelo WordPress.com.

- CMS: https://ecodapalavra8.wordpress.com/
- API REST: https://public-api.wordpress.com/wp/v2/sites/ecodapalavra8.wordpress.com
- O GitHub Actions consulta posts e páginas e publica o resultado no GitHub Pages.
- Posts são publicados em /<slug>/ para preservar URLs amigáveis.
- Conteúdos com [chordpress] recebem uma apresentação própria de letra e cifras.

## Build local
Requer Node.js 20 ou superior. Execute `node scripts/build.js`; os arquivos gerados ficam em `dist/`.

## Publicação
Em Settings → Pages, escolha GitHub Actions como fonte de publicação.

Não altere o DNS de ecodapalavra.com.br antes de validar a publicação no endereço temporário do GitHub Pages.
