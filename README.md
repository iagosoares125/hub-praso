# HUB Supply • Estudo Praso

[Ver demonstração](https://iagosoares125.github.io/hub-praso/)

Projeto independente de Iago Alencar inspirado na [vaga de Analista de Planejamento (Supply)](https://praso.inhire.app/vagas/632e9ab7-d353-41d6-85dc-088be64b538d/analista-de-planejamento-supply). Não é uma ferramenta oficial. Cenários, fornecedores, políticas, processos e volumes simulados.

## Como demonstrar

1. Filtre Recife e Mussarela 4 kg. Para 357 peças previstas por semana e três dias de prazo, faltam 55 peças até a entrega. A compra total de 514 peças inclui essas 55.
2. Na previsão, simule uma campanha de +10%. O plano passa para 393 peças. Veja a mudança no desembolso em Plano de compras.
3. No gráfico de serra, compare com outra operação, uma pizzaria que usa 12 kg por dia e recebe lotes de 60 kg.
4. Consulte os seis fluxos BPMN e os procedimentos na biblioteca.

## Referências

- [Abbas e Goosheh, Fundamentals of Operations Management](https://ecampusontario.pressbooks.pub/fundamentalsopsmgmt/), capítulos 3 e 8. Média móvel simples e reposição contínua. A reserva em dias é uma política didática.
- [Praso](https://praso.com.br/) forneceu a referência visual do estudo. Logotipo do cabeçalho e cores do tema público (#2053ce, #09276c, #eff4ff, #7da2f7, #fad705). Marca de seu titular.
- Estante adaptada do HUB Gráfica, baseada em complete-shelf de mintdotgg/mint-playground (MIT).

## Execução

Node 22.12+ e npm. Use npm ci, npm test e npm run dev. Para atualizar o GitHub Pages, execute npm run build e publique o conteúdo de dist em docs na branch main. O site funciona no navegador, sem acesso a sistemas empresariais. Os ajustes são temporários. Exporte o CSV antes de recarregar.

## Navegação e desempenho

A página inicial mostra a proporção de posições sem déficit até o recebimento e com até 14 dias de cobertura. A regra é simulada. O plano também inclui faltas da semana encerrada. A vaga especifica fill rate, ruptura, DDE, excesso, previsão e análise de compras, sem divulgar metas ou fórmulas internas.

O tema escuro é padrão. A escolha fica salva no dispositivo. A aba Biblioteca carrega sob demanda a mesma estante Three.js do HUB Gráfica. Sem WebGL, os seis processos continuam disponíveis pela lista.

A navegação por toque atualiza a tela diretamente, mesmo se o navegador restringir alterações no histórico. O catálogo e os BPMNs independem do módulo WebGL. O motor da estante é carregado apenas ao entrar em Biblioteca e usa resolução de sombras reduzida no celular. Os arquivos compilados da versão imediatamente anterior foram mantidos para abas já abertas.
