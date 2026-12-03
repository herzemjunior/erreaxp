# ERREAXP

**Explore além da tela.** Experiências tridimensionais e realidade aumentada assistidas por inteligência artificial.

Plataforma estática (HTML, CSS e JavaScript, sem build e sem servidor) para **publicar, catalogar e compartilhar** objetos 3D produzidos por IA. A modelagem acontece fora do site; o ERREAXP recebe os arquivos prontos.

```
Prompt ou imagem → modelagem por IA → refinamento → GLB → ERREAXP → QR Code → RA na sala de aula
```

Publicado em: https://herzemjunior.github.io/erreaxp/

## Estrutura
```
index.html            catálogo (lê apenas JSON e imagens)
viewer.html           visualizador universal → viewer.html?id=<objeto>
404.html
assets/
  css/erreaxp.css
  js/  dados.js · catalogo.js · visualizador.js · anotacoes.js · guia-ra.js · qr.js · icones.js
       vendor/qrcode.js   (QR Code local, MIT)
  fonts/ icons/
data/
  catalogo.json         lista de objetos (ordem dos cards)
  schema/metadata.schema.json
modelos/
  hk/                   model.glb · monograma.glb · preview.webp · metadata.json · source.py
  _modelo/              metadata.json de exemplo para novos objetos
ferramentas/
  miniatura.html        gera preview.webp no navegador
  qrcodes.html          folha de QR Codes para impressão
  validar_objeto.py     valida um pacote antes de publicar
docs/                   como adicionar · prompt para IA · RA e anotações · auditoria · testes
versoes/v1/             versão anterior preservada
```

## Adicionar um objeto
1. Gere o pacote com o prompt de [`docs/PROMPT-IA.md`](docs/PROMPT-IA.md).
2. Copie a pasta para `modelos/<id>/`.
3. Acrescente `"<id>"` em `data/catalogo.json`.
4. `python ferramentas/validar_objeto.py <id>` e publique.

Detalhes em [`docs/ADICIONAR-OBJETO.md`](docs/ADICIONAR-OBJETO.md).

## Testar localmente
```bash
python -m http.server 8000   # depois abra http://localhost:8000
```

## Tecnologias
Google Model Viewer 4.0.0 (WebXR, Scene Viewer, AR Quick Look) · qrcode-generator (Kazuhiko Arase, MIT) · fonte Manrope (SIL OFL).

Desenvolvido por Prof. Herzem Junior.
