# Banco de dados

Supabase (Postgres), projeto compartilhado `stockbackend`. Todas as tabelas têm o prefixo `precifica_`.
A estrutura está em `supabase/migrations/`, aplicada em ordem pelo nome do arquivo.

## Tabelas

| Tabela | Para que serve |
|---|---|
| `precifica_empresas` | Empresa: nome, CNPJ, regime, alíquota do DAS. Quem cria vira dono automaticamente |
| `precifica_membros` | Quem acessa cada empresa e com qual papel (`dono`, `editor`, `leitor`) |
| `precifica_notas` | Notas já importadas: só chave, número, data, direção e valor (o XML não é guardado) |
| `precifica_produtos` | Produto com preço, custo, volume, tributos de hoje e classificação na Reforma |
| `precifica_simulacoes` | Simulações salvas (reservada para a próxima versão) |
| `precifica_uso_ia` | Quantos produtos cada usuário mandou para a IA, para o limite diário |
| `precifica_auditoria` | Histórico automático de inclusões, alterações e exclusões |

## Papéis e permissões (RLS)

| Ação | Leitor | Editor | Dono |
|---|---|---|---|
| Ver empresa, produtos, notas, simulações | sim | sim | sim |
| Importar notas, alterar produtos, salvar simulação | | sim | sim |
| Alterar ou apagar a empresa | | | sim |
| Adicionar e remover membros | | | sim (não pode remover a si mesmo) |
| Ver o histórico de alterações | | | sim |

Todas as políticas usam a função `precifica_papel(empresa_id)`, que devolve o papel do usuário logado naquela empresa
(ou `null`). Ela é `security definer` para poder ler `precifica_membros` sem cair em recursão de RLS.

`precifica_uso_ia` só é gravada pela Edge Function, com a chave de serviço; o usuário só lê o próprio uso.

## Gatilhos

- `precifica_empresa_dono`: ao criar empresa, insere o criador como dono.
- `precifica_produto_tocado`: atualiza `atualizado_em`.
- `precifica_auditar_*`: grava em `precifica_auditoria` o antes e o depois de cada mudança em produtos, membros e empresas.

As funções dos gatilhos não podem ser chamadas pela API (`revoke execute`), conforme o verificador de segurança do Supabase.

## Isolamento dos outros sistemas do projeto

Testado em 15/12/2026: um usuário logado qualquer não vê nenhuma linha de `precifica_*` nem de `aba_*`.
As tabelas `aba_*` exigem `auth.uid() = user_id` e cadastro em `aba_usuarios`, então contas criadas no Precifica
não enxergam nada da ABA.
