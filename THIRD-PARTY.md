# Bibliotecas de terceiros — TGA Fit

Instaladas em 2026-12-29 a pedido de Thiago, só o que serve no site
vanilla atual (fontes completas em `~/workspace/agentes-design/`):

- **bezier-easing** (gre/bezier-easing) — MIT, © Gaëtan Renaudeau.
  Algoritmo da curva cúbica vendorizado em `motion-tga.js`.
- **Motion** (motiondivision/motion) — MIT, © Motion Division.
  Física de mola (stiffness/damping/mass) reimplementada enxuta em
  `motion-tga.js` para o indicador da barra inferior; sem importar o
  pacote React inteiro (peso sem benefício no vanilla).
- **NumberFlow** (barvian/number-flow) — MIT, © Maxwell Barvian.
  Dígitos rolando reimplementados enxutos em `motion-tga.js` para as
  métricas; sem o web component completo.

Não entraram no site (React/Tailwind ou sem benefício no iPhone):
liquid-glass-react, animate-ui, react-bits, magicui, dnd-kit — ficam
na pasta design como referência; se o app migrar pra React, reavaliar.

## Texto da licença MIT (bezier-easing, Motion, NumberFlow)

Copyright (c) 2014 Gaëtan Renaudeau (bezier-easing);
Copyright (c) Motion Division (Motion);
Copyright (c) 2024 Maxwell Barvian (NumberFlow).

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions: The above copyright notice and this
permission notice shall be included in all copies or substantial
portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
