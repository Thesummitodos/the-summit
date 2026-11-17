/** Itens de mercado com fonte gratuita e oficial (Banco Central, SGS). */
export const MERCADO = [
  { id: 'dolar', nome: 'Dólar Ptax (venda)', grupo: 'Moedas', serie: 1, tipo: 'moeda', desc: 'Taxa de câmbio livre, dólar americano (venda), divulgada pelo Banco Central. É o valor diário de referência (Ptax), que pode diferir da cotação de mercado ao longo do dia.' },
  { id: 'euro', nome: 'Euro', grupo: 'Moedas', serie: 21619, tipo: 'moeda', desc: 'Taxa de câmbio do euro (venda), divulgada pelo Banco Central.' },
  { id: 'selic', nome: 'Selic (meta)', grupo: 'Juros', serie: 432, tipo: 'taxa', desc: 'Meta da taxa Selic definida pelo Copom, em % ao ano.' },
  { id: 'cdi', nome: 'CDI', grupo: 'Juros', serie: 4389, tipo: 'taxa', desc: 'Taxa CDI anualizada (base 252), em % ao ano.' },
  { id: 'ipca', nome: 'IPCA 12 meses', grupo: 'Inflação', serie: 13522, tipo: 'taxa', desc: 'Inflação oficial acumulada em 12 meses (IBGE), divulgada pelo Banco Central.' },
] as const;
export const SEM_FONTE = ['Ibovespa e índices da B3', 'Ações (Vale, Petrobras, Itaú e outras)', 'Bolsas dos EUA e do mundo', 'Commodities (petróleo, ouro, minério)', 'Criptomoedas'];
