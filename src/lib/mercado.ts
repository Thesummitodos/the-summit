/** Itens de mercado com fonte gratuita e oficial (Banco Central, SGS). Os ids são os de functions/api/cotacoes.js. */
export const MERCADO = [
  { id: 'dolar', nome: 'Dólar comercial', grupo: 'Moedas', serie: 1, freq: 'd', desc: 'Taxa de câmbio livre, dólar americano (venda), divulgada pelo Banco Central.' },
  { id: 'euro', nome: 'Euro', grupo: 'Moedas', serie: 21619, freq: 'd', desc: 'Taxa de câmbio do euro (venda), divulgada pelo Banco Central.' },
  { id: 'libra', nome: 'Libra esterlina', grupo: 'Moedas', serie: 21623, freq: 'd', desc: 'Taxa de câmbio da libra esterlina (venda), divulgada pelo Banco Central.' },
  { id: 'iene', nome: 'Iene', grupo: 'Moedas', serie: 21621, freq: 'd', desc: 'Taxa de câmbio do iene japonês (venda), em reais por 1 iene, divulgada pelo Banco Central.' },
  { id: 'selic', nome: 'Selic (meta)', grupo: 'Juros', serie: 432, freq: 'd', desc: 'Meta da taxa Selic definida pelo Copom, em % ao ano. É a taxa básica de juros da economia.' },
  { id: 'cdi', nome: 'CDI', grupo: 'Juros', serie: 4389, freq: 'd', desc: 'Taxa CDI anualizada (base 252), em % ao ano. Referência para a maioria das aplicações de renda fixa.' },
  { id: 'poupanca', nome: 'Poupança', grupo: 'Juros', serie: 195, freq: 'd', desc: 'Rendimento da caderneta de poupança no mês, para depósitos a partir de 4/5/2012, em % ao mês.' },
  { id: 'tr', nome: 'TR (Taxa Referencial)', grupo: 'Juros', serie: 226, freq: 'd', desc: 'Taxa Referencial, usada na correção da poupança, do FGTS e de financiamentos, em % ao mês.' },
  { id: 'ipca', nome: 'IPCA 12 meses', grupo: 'Inflação', serie: 13522, freq: 'm', desc: 'Inflação oficial acumulada em 12 meses (IBGE), divulgada pelo Banco Central. A meta é 3%.' },
  { id: 'ipca_mes', nome: 'IPCA do mês', grupo: 'Inflação', serie: 433, freq: 'm', desc: 'Inflação oficial do mês (IBGE), em %.' },
  { id: 'ipca15', nome: 'IPCA-15', grupo: 'Inflação', serie: 7478, freq: 'm', desc: 'Prévia da inflação oficial (IBGE), coletada do dia 15 do mês anterior ao dia 15 do mês de referência.' },
  { id: 'igpm', nome: 'IGP-M 12 meses', grupo: 'Inflação', serie: 189, freq: 'm', desc: 'Índice Geral de Preços do Mercado (FGV) acumulado em 12 meses, calculado a partir das taxas mensais. Usado no reajuste de aluguéis.' },
  { id: 'igpm_mes', nome: 'IGP-M do mês', grupo: 'Inflação', serie: 189, freq: 'm', desc: 'Índice Geral de Preços do Mercado (FGV) no mês, em %.' },
  { id: 'inpc', nome: 'INPC do mês', grupo: 'Inflação', serie: 188, freq: 'm', desc: 'Índice Nacional de Preços ao Consumidor (IBGE) no mês, em %. Usado no reajuste do salário mínimo e de aposentadorias.' },
  { id: 'desemprego', nome: 'Desemprego', grupo: 'Atividade e contas públicas', serie: 24369, freq: 'm', desc: 'Taxa de desocupação da PNAD Contínua (IBGE), trimestre móvel terminado no mês, em %.' },
  { id: 'ibcbr', nome: 'IBC-Br', grupo: 'Atividade e contas públicas', serie: 24364, freq: 'm', desc: 'Índice de Atividade Econômica do Banco Central, com ajuste sazonal. É a "prévia do PIB" mês a mês.' },
  { id: 'pib12', nome: 'PIB acumulado 12 meses', grupo: 'Atividade e contas públicas', serie: 4382, freq: 'm', desc: 'Produto Interno Bruto acumulado nos últimos 12 meses, em valores correntes (R$ trilhões), estimado pelo Banco Central.' },
  { id: 'divida', nome: 'Dívida líquida do setor público', grupo: 'Atividade e contas públicas', serie: 4513, freq: 'm', desc: 'Dívida líquida do setor público consolidado, em % do PIB.' },
  { id: 'reservas', nome: 'Reservas internacionais', grupo: 'Atividade e contas públicas', serie: 13621, freq: 'd', desc: 'Reservas internacionais do Brasil (conceito liquidez), em US$ bilhões.' },
  { id: 'icbr', nome: 'Commodities (IC-Br)', grupo: 'Atividade e contas públicas', serie: 27574, freq: 'm', desc: 'Índice de Commodities do Banco Central, em reais: agropecuária, metais e energia que o Brasil exporta.' },
] as const;
export const GRUPOS = [...new Set(MERCADO.map((x) => x.grupo))];
export const SEM_FONTE = ['Ibovespa e índices da B3', 'Ações (Vale, Petrobras, Itaú e outras)', 'Bolsas dos EUA e do mundo', 'Petróleo, ouro e minério (cotação diária)', 'Criptomoedas'];
