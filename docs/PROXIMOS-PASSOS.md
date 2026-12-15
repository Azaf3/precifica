# Próximos passos

Organizado como backlog: o MVP está pronto; daqui para frente, por ordem de valor.

## Sprint 2: modo escritório (o que transforma em produto para vender)
- [ ] Convidar membros por e-mail (editor/leitor) e tela de equipe
- [ ] Contador vê todas as empresas clientes em um painel só, com o status de cada uma
- [ ] Marca do escritório no relatório (logo e cores)
- [ ] Salvar simulações com nome e comparar duas versões (`precifica_simulacoes` já existe)

## Sprint 3: precisão
- [ ] Editar as alíquotas projetadas na tela (o motor já aceita, via `comAjustes`)
- [ ] Partilha do DAS por anexo e faixa de receita, em vez dos 15,5% fixos
- [ ] Vincular compra e venda com IA quando houver mais de um produto com o mesmo NCM
- [ ] Imposto Seletivo para bebidas açucaradas e fumo
- [x] Importar ZIP de XMLs
- [x] Entrada sem XML: digitar, planilha e foto/PDF lida por IA
- [ ] Ler NFS-e em XML (padrão nacional) para prestadores de serviço
- [ ] Ler ZIPs muito grandes em Web Worker para não travar a tela

## Sprint 4: vitrine
- [x] Capturas de tela no README (`docs/capturas/`)
- [ ] GIF curto do fluxo para redes sociais
- [ ] Testes de tela com Playwright no CI
- [ ] Página de planos (grátis com 1 empresa, pago para escritório)

## Quando atualizar as regras
- [ ] TCU calcular e Senado fixar a referência da CBS de 2028 (atualizar `parametros.ts` e `REGRAS-TRIBUTARIAS.md`)
- [ ] Sair a alíquota de referência do IBS
- [ ] Qualquer mudança na janela de opção do Simples
