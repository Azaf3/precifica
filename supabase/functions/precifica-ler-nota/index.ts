// Edge Function: precifica-ler-nota
// Recebe a foto ou o PDF de uma nota (DANFE, cupom NFC-e, NFS-e ou recibo) e devolve
// os itens lidos pela IA: descrição, NCM (se aparecer), quantidade e valor unitário.
// O arquivo é usado só para a leitura e não é guardado em lugar nenhum.
//
// Segredos: os mesmos da precifica-classificar (GEMINI_API_KEY, IA_MODELO opcional).
// Detalhes: docs/IA.md
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_BYTES = 5 * 1024 * 1024
const MAX_POR_DIA = 300 // conta junto com a classificação: cada documento vale 5
const PESO_DOCUMENTO = 5
const TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MODELOS_GEMINI = ['gemini-3.5-flash-lite', 'gemini-3.8-flash']

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ORIGEM_PERMITIDA') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const resposta = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const INSTRUCOES = `Você lê documentos fiscais brasileiros (DANFE de NF-e, cupom de NFC-e, NFS-e ou recibo) a partir de imagem ou PDF.
Extraia somente os itens vendidos/prestados. Para cada item: descrição como está escrita, NCM com 8 dígitos se aparecer (senão null),
quantidade (número) e valor unitário em reais (número, ponto como separador decimal).
Se o documento não for uma nota ou recibo, ou estiver ilegível, devolva itens vazio e explique em "problema".
Responda SOMENTE com JSON: {"itens":[{"descricao":"...","ncm":null,"quantidade":0,"valorUnitario":0}],"problema":null}`

interface Item { descricao: string; ncm: string | null; quantidade: number; valorUnitario: number }

function interpretar(texto: string): { itens: Item[]; problema: string | null } {
  const ini = texto.indexOf('{'), fim = texto.lastIndexOf('}')
  if (ini < 0 || fim < ini) throw new Error('resposta sem JSON')
  const dados = JSON.parse(texto.slice(ini, fim + 1))
  const itens = (Array.isArray(dados?.itens) ? dados.itens : [])
    .map((i: Record<string, unknown>) => ({
      descricao: String(i.descricao ?? '').trim().slice(0, 160),
      ncm: /^\d{8}$/.test(String(i.ncm ?? '').replace(/\D/g, '')) ? String(i.ncm).replace(/\D/g, '') : null,
      quantidade: Number(i.quantidade),
      valorUnitario: Number(i.valorUnitario),
    }))
    .filter((i: Item) => i.descricao.length >= 2 && i.quantidade > 0 && i.valorUnitario > 0 && Number.isFinite(i.quantidade) && Number.isFinite(i.valorUnitario))
    .slice(0, 200)
  return { itens, problema: dados?.problema ? String(dados.problema).slice(0, 200) : null }
}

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

async function lerComGemini(chave: string, base64: string, tipo: string): Promise<string> {
  return pedirGemini(chave, {
    systemInstruction: { parts: [{ text: INSTRUCOES }] },
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: tipo, data: base64 } }, { text: 'Leia os itens deste documento.' }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  }, 'ler-nota')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return resposta(405, { erro: 'Use POST' })

  const url = Deno.env.get('SUPABASE_URL')!
  const usuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: quem } = await usuario.auth.getUser()
  if (!quem?.user) return resposta(401, { erro: 'Faça login para ler notas por foto' })

  let base64 = '', tipo = ''
  try {
    const corpo = await req.json()
    base64 = String(corpo?.arquivo ?? '')
    tipo = String(corpo?.tipo ?? '')
  } catch {
    return resposta(400, { erro: 'Envio inválido' })
  }
  if (!TIPOS.includes(tipo)) return resposta(400, { erro: 'Envie uma foto (JPG, PNG ou WEBP) ou um PDF' })
  if (!base64 || base64.length * 0.75 > MAX_BYTES) return resposta(400, { erro: 'O arquivo precisa ter até 5 MB' })

  const chave = Deno.env.get('GEMINI_API_KEY')
  if (!chave) return resposta(503, { erro: 'Leitura por IA ainda não configurada' })

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const desde = new Date(Date.now() - 86_400_000).toISOString()
  const { data: uso } = await admin.from('precifica_uso_ia').select('itens').eq('user_id', quem.user.id).gte('criado_em', desde)
  const usados = (uso ?? []).reduce((s: number, u: { itens: number }) => s + u.itens, 0)
  if (usados + PESO_DOCUMENTO > MAX_POR_DIA) return resposta(429, { erro: 'Limite diário de uso da IA atingido. Tente amanhã ou digite os produtos.' })

  try {
    const lido = interpretar(await lerComGemini(chave, base64, tipo))
    await admin.from('precifica_uso_ia').insert({ user_id: quem.user.id, itens: PESO_DOCUMENTO })
    return resposta(200, lido)
  } catch (e) {
    console.error('ler-nota:', e)
    if (String(e).includes('Nenhum modelo Gemini respondeu')) {
      return resposta(503, { erro: 'A IA do Google está sobrecarregada agora. Tente de novo em um minuto ou digite os produtos.' })
    }
    return resposta(502, { erro: 'A IA não conseguiu ler este arquivo agora. Tente uma foto mais nítida ou de novo em instantes.' })
  }
})
