# Conjuntos completos de armadura

Esta pasta armazena as imagens completas utilizadas pelo Provador. Cada arquivo deve mostrar um personagem já vestido com o conjunto inteiro de armadura, sem depender de camadas individuais sobre o manequim.

## Padrão recomendado

- Formatos aceitos: `.webp`, `.png` ou `.jpg`.
- Nomeie os arquivos com letras minúsculas, sem espaços ou acentos, usando hífens. Exemplo: `dark-mane.webp`.
- Mantenha a imagem original em boa resolução e evite nomes genéricos como `image1` ou `final2`.
- Se houver variações do mesmo conjunto, identifique-as no nome, por exemplo `dark-mane-front.webp` ou `dark-mane-back.webp`.

## Como adicionar imagens

1. Envie o arquivo diretamente para esta pasta pelo GitHub.
2. Adicione o conjunto à lista `sets` em `assets/dressing-room.js`, informando nome, raridade, caminho da imagem e IDs das peças correspondentes no catálogo de armaduras.
3. Atualize o parâmetro de versão do arquivo `dressing-room.js` em `index.html` para evitar que o navegador reutilize a lista antiga em cache.

**Importante:** o Provador não detecta automaticamente os arquivos desta pasta. Enviar uma imagem sem cadastrá-la em `assets/dressing-room.js` não a faz aparecer na galeria.
