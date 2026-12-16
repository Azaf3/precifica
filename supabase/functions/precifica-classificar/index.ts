// Edge Function: precifica-classificar
// Recebe produtos (NCM + descrição) e devolve o tratamento na Reforma
// (padrão, redução de 60%, redução de 30% ou zero) sugerido pela IA.
//
// Segredos (Supabase > Edge Functions > Secrets):
//   GEMINI_API_KEY    chave do Google AI Studio (provedor padrão, tem cota grátis)
//   GROQ_API_KEY      reserva: usada quando o Gemini está fora (modelo em GROQ_MODELO)
//   ANTHROPIC_API_KEY alternativa: se existir, usa Claude no lugar do Gemini
//   IA_MODELO         opcional: modelo preferido (se sair do ar, usa a lista MODELOS_GEMINI)
//   ORIGEM_PERMITIDA  opcional: domínio do site para o CORS (padrão: *)
// Detalhes: docs/IA.md
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_POR_CHAMADA = 40
const MAX_POR_DIA = 300
const TRATAMENTOS = ['padrao', 'reducao60', 'reducao30', 'zero'] as const

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ORIGEM_PERMITIDA') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function resposta(status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

interface Entrada { id: string; ncm: string; descricao: string }
interface Sugestao { id: string; tratamento: string; confianca: number; justificativa: string }

const INSTRUCOES = `Você classifica produtos e serviços brasileiros conforme a Reforma Tributária do consumo (EC 132/2023 e LC 214/2025), para IBS e CBS.
Categorias possíveis:
- "zero": cesta básica nacional (Anexo I: arroz, feijão, leite, carnes, café, farinhas, açúcar, massas, manteiga etc.) e hortícolas, frutas e ovos (Anexo XV), dispositivos médicos e medicamentos das listas de alíquota zero.
- "reducao60": saúde, educação, dispositivos médicos e de acessibilidade, medicamentos fora da lista zero, alimentos destinados ao consumo humano listados no Anexo VII, produtos de higiene pessoal e limpeza do Anexo VIII, insumos agropecuários, produções artísticas e culturais nacionais.
- "reducao30": serviços das 18 profissões intelectuais regulamentadas (advogado, contador, engenheiro, arquiteto, médico veterinário, economista, administrador etc.).
- "padrao": todo o resto, inclusive biscoitos e bolachas (1905.31/1905.32), chocolates, refrigerantes, salgadinhos e doces industrializados. Na dúvida entre "padrao" e um benefício, prefira "padrao" com confiança baixa.
Regras: use o NCM como fonte principal e a descrição para desempatar. Se não tiver certeza, escolha a hipótese mais provável e baixe a confiança.
Confiança de 0 a 0.95 (nunca 1: a revisão humana é obrigatória). Justificativa em português, uma frase curta citando o anexo ou artigo quando souber.
Responda SOMENTE com um array JSON: [{"id": "...", "tratamento": "...", "confianca": 0.0, "justificativa": "..."}], um item por produto, na mesma ordem.`

// Modelos tentados em ordem. Se o Google aposentar um (resposta 404), passa para o próximo.
// IA_MODELO, se definido, vem na frente. Lista conferida em 15/12/2026 (ai.google.dev).
const MODELOS_GEMINI = ['gemini-3.5-flash-lite', 'gemini-3.8-flash']

// Respostas que indicam problema passageiro do Google (sobrecarga, limite por minuto, erro interno).
const PASSAGEIRO = [429, 500, 503, 504]
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Chama o Gemini tentando os modelos em ordem. Para cada modelo:
 * - 404 (modelo aposentado): passa para o próximo;
 * - erro passageiro (sobrecarga etc.): espera 1,5 s, tenta mais uma vez e, se falhar, passa para o próximo;
 * - outro erro: interrompe.
 * Cada tentativa tem limite de 25 s.
 */
async function pedirGemini(chave: string, corpo: unknown, rotulo: string): Promise<string> {
  const preferido = Deno.env.get('IA_MODELO')
  const modelos = preferido ? [preferido, ...MODELOS_GEMINI.filter((m) => m !== preferido)] : MODELOS_GEMINI
  let ultimo = ''
  for (const modelo of modelos) {
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      let r: Response
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
          body: JSON.stringify(corpo),
          signal: AbortSignal.timeout(25_000),
        })
      } catch (e) {
        ultimo = `${modelo}: ${e}`
        console.warn(`${rotulo}: ${modelo} não respondeu (tentativa ${tentativa})`)
        if (tentativa === 1) { await espera(1500); continue }
        break
      }
      if (r.ok) {
        const dados = await r.json()
        return dados?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
      }
      ultimo = `${modelo} respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`
      if (r.status === 404) { console.warn(`${rotulo}: modelo ${modelo} indisponível`); break }
      if (PASSAGEIRO.includes(r.status)) {
        console.warn(`${rotulo}: ${modelo} ocupado (${r.status}, tentativa ${tentativa})`)
        if (tentativa === 1) { await espera(1500); continue }
        break
      }
      throw new Error(`Gemini ${ultimo}`)
    }
  }
  throw new Error(`Nenhum modelo Gemini respondeu. Último erro: ${ultimo}`)
}

async function chamarGemini(chave: string, produtos: Entrada[]): Promise<string> {
  return pedirGemini(chave, {
    systemInstruction: { parts: [{ text: INSTRUCOES }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(produtos) }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  }, 'classificar')
}

const MODELO_GROQ = Deno.env.get('GROQ_MODELO') ?? 'qwen/qwen3.8-27b'

/** Reserva: Groq. O modo JSON exige um objeto, então pede {"sugestoes":[...]}; interpretar() acha a lista dentro. */
async function chamarGroq(chave: string, produtos: Entrada[]): Promise<string> {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chave}` },
      body: JSON.stringify({
        model: MODELO_GROQ,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: INSTRUCOES + '\nEmbrulhe o array assim: {"sugestoes": [...]}.' },
          { role: 'user', content: JSON.stringify(produtos) },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    })
    if (r.ok) return (await r.json())?.choices?.[0]?.message?.content ?? ''
    const corpo = (await r.text()).slice(0, 200)
    console.warn(`classificar: Groq ${MODELO_GROQ} respondeu ${r.status} (tentativa ${tentativa}): ${corpo}`)
    if (!PASSAGEIRO.includes(r.status) || tentativa === 2) throw new Error(`Groq respondeu ${r.status}`)
    await espera(1500)
  }
  throw new Error('Groq não respondeu')
}

async function chamarClaude(chave: string, produtos: Entrada[]): Promise<string> {
  const modelo = Deno.env.get('IA_MODELO') ?? 'claude-haiku-5-5'
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: modelo,
      max_tokens: 4000,
      temperature: 0,
      system: INSTRUCOES,
      messages: [{ role: 'user', content: JSON.stringify(produtos) }],
    }),
  })
  if (!r.ok) throw new Error(`Claude respondeu ${r.status}`)
  const dados = await r.json()
  return dados?.content?.[0]?.text ?? ''
}

/** Lê a resposta da IA sem confiar nela: só aceita ids pedidos e valores válidos. */
function interpretar(texto: string, pedidos: Entrada[]): Sugestao[] {
  const inicio = texto.indexOf('[')
  const fim = texto.lastIndexOf(']')
  if (inicio < 0 || fim < inicio) throw new Error('A IA não devolveu uma lista')
  const lista = JSON.parse(texto.slice(inicio, fim + 1))
  if (!Array.isArray(lista)) throw new Error('A IA não devolveu uma lista')
  const validos = new Set(pedidos.map((p) => p.id))
  return lista
    .filter((s) => s && validos.has(String(s.id)) && TRATAMENTOS.includes(s.tratamento))
    .map((s) => ({
      id: String(s.id),
      tratamento: s.tratamento,
      confianca: Math.min(0.95, Math.max(0, Number(s.confianca) || 0)),
      justificativa: String(s.justificativa ?? '').slice(0, 300),
    }))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return resposta(405, { erro: 'Use POST' })

  const auth = req.headers.get('Authorization') ?? ''
  const url = Deno.env.get('SUPABASE_URL')!
  const usuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const { data: quem } = await usuario.auth.getUser()
  if (!quem?.user) return resposta(401, { erro: 'Faça login para usar a classificação' })

  let produtos: Entrada[]
  try {
    const corpo = await req.json()
    produtos = (corpo?.produtos ?? []).map((p: Entrada) => ({
      id: String(p.id).slice(0, 80),
      ncm: String(p.ncm ?? '').replace(/\D/g, '').slice(0, 8),
      descricao: String(p.descricao ?? '').slice(0, 160),
    }))
  } catch {
    return resposta(400, { erro: 'Corpo da requisição inválido' })
  }
  if (produtos.length === 0) return resposta(400, { erro: 'Nenhum produto enviado' })
  if (produtos.length > MAX_POR_CHAMADA) return resposta(400, { erro: `Envie no máximo ${MAX_POR_CHAMADA} produtos por vez` })

  const gemini = Deno.env.get('GEMINI_API_KEY')
  const groq = Deno.env.get('GROQ_API_KEY')
  const claude = Deno.env.get('ANTHROPIC_API_KEY')
  if (!gemini && !groq && !claude) return resposta(503, { erro: 'Classificação por IA ainda não configurada' })

  // Limite diário por usuário, contado com a chave de serviço (o usuário não grava nessa tabela).
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const desde = new Date(Date.now() - 86_400_000).toISOString()
  const { data: uso } = await admin.from('precifica_uso_ia').select('itens').eq('user_id', quem.user.id).gte('criado_em', desde)
  const usados = (uso ?? []).reduce((s: number, u: { itens: number }) => s + u.itens, 0)
  if (usados + produtos.length > MAX_POR_DIA) {
    return resposta(429, { erro: `Limite diário de ${MAX_POR_DIA} produtos atingido. Tente amanhã ou classifique manualmente.` })
  }

  try {
    let texto: string
    if (claude) texto = await chamarClaude(claude, produtos)
    else if (gemini) {
      try {
        texto = await chamarGemini(gemini, produtos)
      } catch (e) {
        if (!groq) throw e
        console.warn('classificar: Gemini indisponível, usando a Groq')
        texto = await chamarGroq(groq, produtos)
      }
    } else texto = await chamarGroq(groq!, produtos)
    const sugestoes = interpretar(texto, produtos)
    await admin.from('precifica_uso_ia').insert({ user_id: quem.user.id, itens: produtos.length })
    return resposta(200, { sugestoes })
  } catch (e) {
    console.error('classificar:', e)
    return resposta(502, { erro: 'A IA não respondeu direito agora. Tente de novo em instantes.' })
  }
})
