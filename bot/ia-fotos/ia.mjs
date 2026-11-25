// IA local (Ollama): lê a matéria e diz o que a foto deve mostrar e o que buscar no Wikimedia Commons.
export const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
export const MODELO = process.env.IA_MODELO || 'gemma3:4b';

const INSTRUCOES = `Você escolhe a foto de uma matéria de jornal brasileiro. A foto virá do Wikimedia Commons, um acervo livre que tem: retratos de pessoas PÚBLICAS (políticos, ministros, juízes, papa, empresários famosos), prédios e instituições, lugares, objetos e cenas genéricas. Ele NÃO tem foto do fato do dia nem de pessoas comuns.
Responda SÓ com JSON:
{"pessoa": nome completo da pessoa PÚBLICA no centro da notícia, ou "" (pessoa comum, vítima, criança, testemunha = ""),
 "buscas": 3 buscas para o acervo, da melhor para a mais geral: o nome completo da pessoa pública; a instituição ou lugar com o nome oficial (em inglês quando for o nome mais usado); ou o objeto/cena do assunto em inglês. Nunca palavra solta genérica,
 "cena": frase curta em INGLÊS descrevendo uma FOTOGRAFIA real que existe no acervo e combina com o assunto (nunca gráfico, tabela, tela ou mapa)}
A pessoa tem que ser citada no texto pelo nome. Fatos atuais (o seu conhecimento pode estar desatualizado): o papa é Leão XIV (Pope Leo XIV, desde maio de 2025); o presidente do Brasil é Lula; o dos EUA é Donald Trump.`;

// exemplos (o modelo pequeno aprende muito melhor vendo o formato certo)
const EXEMPLOS = [
  [
    'Editoria: Rio de Janeiro\nTítulo: Tubarão é visto perto de banhistas na praia de Copacabana; VÍDEO\nTexto: Um pescador filmou o animal a poucos metros da areia.',
    { pessoa: '', buscas: ['shark', 'Copacabana beach', 'Rio de Janeiro beach'], cena: 'a shark swimming in the ocean' },
  ],
  [
    'Editoria: Religião · Vaticano\nTítulo: Leão XIV recebe criança brasileira vestida de papa\nTexto: O papa almoçou com pobres na Sala Paulo VI.',
    { pessoa: 'Pope Leo XIV', buscas: ['Pope Leo XIV', "St. Peter's Square", 'Vatican City'], cena: 'the Pope in white cassock greeting people at the Vatican' },
  ],
  [
    'Editoria: Economia\nTítulo: Petróleo cai 3% com menor tensão no Oriente Médio\nTexto: O barril do WTI caiu abaixo de US$ 80.',
    { pessoa: '', buscas: ['oil pump jack', 'oil refinery', 'Petrobras oil platform'], cena: 'oil pump jacks in an oil field' },
  ],
  [
    'Editoria: Direito\nTítulo: Gilmar Mendes suspende lei estadual\nTexto: O ministro do STF atendeu a pedido do PSOL.',
    { pessoa: 'Gilmar Mendes', buscas: ['Gilmar Mendes', 'Supreme Federal Court of Brazil', 'STF plenary'], cena: 'a Brazilian Supreme Court justice in black robe' },
  ],
];

function lerJSON(txt) {
  try {
    return JSON.parse(txt) || {};
  } catch {
    return {};
  }
}
// buscas podem vir como lista ou como texto "a | b, c"
const limparBuscas = (b) =>
  (Array.isArray(b) ? b : String(b || '').split(/[|;,]/))
    .map((x) => String(x).trim())
    .filter((x) => x.length >= 3 && !/^(v[íi]deo|not[íi]cia|governo|brasil|brazil|mundo|news)$/i.test(x))
    .slice(0, 4);

export async function pensar(m) {
  const texto = `Editoria: ${m.etiqueta || m.secao || ''}\nTítulo: ${m.titulo}\nLinha fina: ${m.linha_fina || ''}\nTexto: ${(m.corpo || '').replace(/\s+/g, ' ').slice(0, 700)}`;
  const t0 = Date.now();
  const r = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    signal: AbortSignal.timeout(180000),
    body: JSON.stringify({
      model: MODELO,
      stream: false,
      format: 'json',
      options: { temperature: 0, seed: 1, num_ctx: 3072 },
      keep_alive: '10m',
      messages: [
        { role: 'system', content: INSTRUCOES },
        ...EXEMPLOS.flatMap(([u, a]) => [
          { role: 'user', content: u },
          { role: 'assistant', content: JSON.stringify(a) },
        ]),
        { role: 'user', content: texto },
      ],
    }),
  });
  if (!r.ok) throw new Error(`Ollama respondeu ${r.status}`);
  let out = lerJSON((await r.json()).message.content);
  let buscas = limparBuscas(out.buscas);
  // às vezes o modelo pequeno devolve as buscas vazias ou em outro formato: pede de novo, mais simples
  if (!buscas.length || !out.cena) {
    const r2 = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
    signal: AbortSignal.timeout(180000),
      body: JSON.stringify({
        model: MODELO, stream: false, format: 'json', options: { temperature: 0.3, seed: 2, num_ctx: 2048 }, keep_alive: '10m',
        messages: [{ role: 'user', content: `Notícia: ${m.titulo}. ${m.linha_fina || ''}\nResponda só JSON: {"buscas": [3 buscas curtas em INGLÊS para achar uma foto do assunto no Wikimedia Commons, ex. "dolphins", "jet ski", "Copacabana beach"], "cena": "frase curta em inglês descrevendo a foto ideal"}` }],
      }),
    });
    const o2 = r2.ok ? lerJSON((await r2.json()).message.content) : {};
    if (!buscas.length) buscas = limparBuscas(o2.buscas);
    if (!out.cena) out = { ...out, cena: o2.cena };
  }
  // a pessoa só vale com nome e sobrenome escritos na própria matéria (a IA pequena às vezes inventa nomes)
  const so = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tudo = so(`${m.titulo} ${m.linha_fina || ''} ${m.corpo || ''}`);
  let pessoa = String(out.pessoa || '').trim();
  if (!/^pope leo xiv$/i.test(pessoa) && (pessoa.split(/\s+/).length < 2 || !tudo.includes(so(pessoa)))) pessoa = '';
  return { pessoa, buscas, cena: String(out.cena || '').trim(), segundos: (Date.now() - t0) / 1000 };
}
