// Traduções (rótulos) usadas na geração de dados. Não alteram valores, apenas nomes.

export const REGION_PT = { Africa: 'África', Americas: 'Américas', Asia: 'Ásia', Europe: 'Europa', Oceania: 'Oceania', Antarctic: 'Antártida' };

export const SUBREGION_PT = {
  Caribbean: 'Caribe', 'Southern Asia': 'Ásia Meridional', 'Middle Africa': 'África Central', 'Northern Europe': 'Europa Setentrional',
  'Southeast Europe': 'Sudeste Europeu', 'Southern Europe': 'Europa Meridional', 'Western Asia': 'Ásia Ocidental', 'South America': 'América do Sul',
  Polynesia: 'Polinésia', 'Australia and New Zealand': 'Austrália e Nova Zelândia', 'Central Europe': 'Europa Central', 'Eastern Africa': 'África Oriental',
  'Western Europe': 'Europa Ocidental', 'Western Africa': 'África Ocidental', 'Eastern Europe': 'Europa Oriental', 'Central America': 'América Central',
  'North America': 'América do Norte', 'South-Eastern Asia': 'Sudeste Asiático', 'Southern Africa': 'África Austral', 'Eastern Asia': 'Ásia Oriental',
  'Northern Africa': 'África Setentrional', Melanesia: 'Melanésia', Micronesia: 'Micronésia', 'Central Asia': 'Ásia Central', '': 'Antártida',
};

export function continentOf(region, subregion) {
  if (region === 'Americas') return subregion === 'South America' ? 'América do Sul' : 'América do Norte';
  return REGION_PT[region] || region;
}

export const LANG_PT = {
  English: 'Inglês', French: 'Francês', Arabic: 'Árabe', Spanish: 'Espanhol', Portuguese: 'Português', Russian: 'Russo', Dutch: 'Neerlandês', German: 'Alemão',
  Chinese: 'Chinês', Tswana: 'Tswana', Italian: 'Italiano', Swahili: 'Suaíli', Papiamento: 'Papiamento', Swedish: 'Sueco', 'Guaraní': 'Guarani', Samoan: 'Samoano',
  Serbian: 'Sérvio', Malay: 'Malaio', Tamil: 'Tâmil', Turkmen: 'Turcomeno', Albanian: 'Albanês', Croatian: 'Croata', Aymara: 'Aimará', Quechua: 'Quíchua',
  Norwegian: 'Norueguês', Kikongo: 'Quicongo', Lingala: 'Lingala', Greek: 'Grego', Turkish: 'Turco', Slovak: 'Eslovaco', Danish: 'Dinamarquês', Berber: 'Berbere',
  Chamorro: 'Chamorro', Korean: 'Coreano', Sotho: 'Soto', Chewa: 'Chicheua', Afrikaans: 'Africâner', Swazi: 'Suázi', Tsonga: 'Tsonga', Venda: 'Venda', Xhosa: 'Xhosa',
  Dari: 'Dari', Pashto: 'Pashto', Catalan: 'Catalão', Armenian: 'Armênio', Azerbaijani: 'Azerbaijano', Kirundi: 'Kirundi', Bengali: 'Bengali', Bulgarian: 'Búlgaro',
  Bosnian: 'Bósnio', Belarusian: 'Bielorrusso', Dzongkha: 'Dzongkha', Sango: 'Sango', 'Swiss German': 'Alemão suíço', Romansh: 'Romanche', Czech: 'Tcheco',
  Tigrinya: 'Tigrínia', Estonian: 'Estoniano', Amharic: 'Amárico', Finnish: 'Finlandês', Fijian: 'Fijiano', Faroese: 'Feroês', Georgian: 'Georgiano',
  Greenlandic: 'Groenlandês', 'Haitian Creole': 'Crioulo haitiano', Hungarian: 'Húngaro', Indonesian: 'Indonésio', Manx: 'Manês', Hindi: 'Híndi', Irish: 'Irlandês',
  'Persian (Farsi)': 'Persa', Icelandic: 'Islandês', Hebrew: 'Hebraico', Japanese: 'Japonês', Kazakh: 'Cazaque', Kyrgyz: 'Quirguiz', Khmer: 'Khmer', Lao: 'Laosiano',
  Latvian: 'Letão', Lithuanian: 'Lituano', Luxembourgish: 'Luxemburguês', Macedonian: 'Macedônio', Malagasy: 'Malgaxe', Maltese: 'Maltês', Mongolian: 'Mongol',
  Burmese: 'Birmanês', Nepali: 'Nepalês', Polish: 'Polonês', Romanian: 'Romeno', Kinyarwanda: 'Quiniaruanda', Sinhala: 'Cingalês', Slovene: 'Esloveno', Somali: 'Somali',
  Tajik: 'Tadjique', Thai: 'Tailandês', Ukrainian: 'Ucraniano', Urdu: 'Urdu', Uzbek: 'Uzbeque', Vietnamese: 'Vietnamita', Filipino: 'Filipino', Maori: 'Maori',
  'Māori': 'Maori', 'New Zealand Sign Language': 'Língua de sinais neozelandesa', Montenegrin: 'Montenegrino', Tongan: 'Tonganês', Tuvaluan: 'Tuvaluano',
  Hiri: 'Hiri Motu', 'Tok Pisin': 'Tok Pisin', Bislama: 'Bislama', Nauru: 'Nauruano', Palauan: 'Palauano', Marshallese: 'Marshalês', Gilbertese: 'Gilbertês',
  Kurdish: 'Curdo', Zulu: 'Zulu', Shona: 'Shona', Ndebele: 'Ndebele', 'Northern Ndebele': 'Ndebele do norte', 'Southern Ndebele': 'Ndebele do sul', 'Northern Sotho': 'Soto do norte',
  Southern_Sotho: 'Soto do sul', Latin: 'Latim', Maldivian: 'Maldívio', Tetum: 'Tétum', Comorian: 'Comoriano', Sorani: 'Sorani', Aramaic: 'Aramaico', Jamaican: 'Patoá jamaicano',
  'Jamaican Patois': 'Patoá jamaicano', 'Belizean Creole': 'Crioulo belizenho', 'Upper Guinea Creole': 'Crioulo da Guiné', 'Seychellois Creole': 'Crioulo seichelense',
  'Mauritian Creole': 'Crioulo mauriciano', Norfuk: 'Norfuk', Niuean: 'Niueano', Tokelauan: 'Toquelauano', Chibarwe: 'Chibarwe', Kalanga: 'Kalanga', Khoisan: 'Coissã',
  Sindhi: 'Sindi', Punjabi: 'Punjabi', Karakalpak: 'Caracalpaque', Hassaniya: 'Hassaniya', Tigre: 'Tigré', 'Fiji Hindi': 'Híndi fijiano', Herero: 'Herero',
};

export const GOV_CATEGORIES = [
  // [categoria, regex aplicada ao texto do Factbook]  — a primeira que casar vence
  ['Território dependente', /territory of|overseas (collectivity|territory)|crown dependency|part of the Kingdom|special administrative region|free association|commonwealth in political union|non-self-governing|administered as|unincorporated|self-governing overseas/i],
  ['Situação indefinida / em transição', /in transition|transitional|unresolved|formerly,/i],
  ['Monarquia absoluta', /absolute monarchy|ecclesiastical/i],
  ['Teocracia', /theocratic/i],
  ['Estado de partido único (comunista)', /communist/i],
  ['Regime militar / autoritário', /military regime|dictatorship|authoritarian/i],
  ['Monarquia constitucional (reino da Commonwealth)', /Commonwealth realm/i],
  ['Monarquia constitucional', /monarch|emirate|sultanate|co-principality/i],
  ['República semipresidencialista', /semi-presidential/i],
  ['República presidencialista', /presidential/i],
  ['República parlamentarista', /parliamentary (republic|democratic republic|democracy)|parliamentary/i],
  ['República (outros)', /republic|federation|confederation/i],
  ['Outros / organização supranacional', /./],
];

const GOV_PHRASES = [
  [/federal parliamentary constitutional monarchy/i, 'monarquia constitucional parlamentarista federal'],
  [/parliamentary constitutional monarchy/i, 'monarquia constitucional parlamentarista'],
  [/federal parliamentary democracy under a constitutional monarchy/i, 'democracia parlamentarista federal sob monarquia constitucional'],
  [/parliamentary democracy under a constitutional monarchy/i, 'democracia parlamentarista sob monarquia constitucional'],
  [/a Commonwealth realm/i, 'reino da Commonwealth'],
  [/federal presidential republic/i, 'república presidencialista federal'],
  [/federal parliamentary republic/i, 'república parlamentarista federal'],
  [/semi-presidential republic/i, 'república semipresidencialista'],
  [/semi-presidential federation/i, 'federação semipresidencialista'],
  [/unitary parliamentary republic/i, 'república parlamentarista unitária'],
  [/parliamentary democratic republic/i, 'república democrática parlamentarista'],
  [/presidential republic/i, 'república presidencialista'],
  [/parliamentary republic/i, 'república parlamentarista'],
  [/parliamentary democracy/i, 'democracia parlamentarista'],
  [/absolute monarchy or sultanate/i, 'monarquia absoluta (sultanato)'],
  [/absolute monarchy/i, 'monarquia absoluta'],
  [/constitutional monarchy \(emirate\)/i, 'monarquia constitucional (emirado)'],
  [/constitutional monarchy/i, 'monarquia constitucional'],
  [/communist party-led state/i, 'Estado liderado pelo Partido Comunista'],
  [/dictatorship, single-party communist state/i, 'ditadura, Estado comunista de partido único'],
  [/communist state/i, 'Estado comunista'],
  [/theocratic republic/i, 'república teocrática'],
  [/military regime/i, 'regime militar'],
  [/in transition/i, 'em transição'],
  [/constitutional federal republic/i, 'república federal constitucional'],
  [/federation of monarchies/i, 'federação de monarquias'],
  [/federal republic \(formally a confederation\)/i, 'república federal (formalmente uma confederação)'],
  [/overseas collectivity of France/i, 'coletividade ultramarina da França'],
  [/self-governing overseas territory of the UK/i, 'território ultramarino autônomo do Reino Unido'],
  [/Overseas Territory of the UK with limited self-government/i, 'território ultramarino do Reino Unido com autogoverno limitado'],
  [/part of the Kingdom of the Netherlands/i, 'parte do Reino dos Países Baixos'],
  [/part of the Kingdom of Denmark/i, 'parte do Reino da Dinamarca'],
  [/in free association with the US/i, 'em livre associação com os EUA'],
  [/special administrative region of the People's Republic of China/i, 'região administrativa especial da República Popular da China'],
  [/; authoritarian/i, '; autoritária'],
  [/; highly authoritarian/i, '; altamente autoritária'],
  [/^authoritarian$/i, 'autoritário'],
  [/transitional presidential republic/i, 'república presidencialista de transição'],
];

export function govPt(t) {
  if (!t) return null;
  if (t.length > 160) return null; // textos longos ficam no original
  let s = t;
  for (const [re, pt] of GOV_PHRASES) s = s.replace(re, pt);
  // se ainda há muito inglês, não traduz
  const englishLeft = (s.match(/\b(the|of|with|and|under|territory|government|republic|democracy)\b/gi) || []).length;
  return englishLeft > 2 ? null : s;
}

export function govCategory(t) {
  if (!t) return null;
  for (const [cat, re] of GOV_CATEGORIES) if (re.test(t)) return cat;
  return null;
}

// Classificação climática simplificada a partir do texto "Climate" do Factbook (palavras-chave).
export const CLIMATE_CLASSES = [
  ['Polar / subpolar', /\b(polar|arctic|antarctic|subarctic|frigid|ice cap|tundra)\b/i],
  ['Árido / desértico', /\b(desert|arid|hot, dry|dry, hot)\b/i],
  ['Semiárido', /\b(semiarid|semi-arid|steppe)\b/i],
  ['Equatorial / tropical úmido', /\b(equatorial|tropical rain|hot, humid|humid tropical|rainforest)\b/i],
  ['Tropical', /\b(tropical|subtropical|monsoon|tropical marine)\b/i],
  ['Mediterrâneo', /\b(mediterranean)\b/i],
  ['Continental', /\b(continental)\b/i],
  ['Temperado', /\b(temperate|marine west coast|maritime|mild)\b/i],
];
export function climateClass(t) {
  if (!t) return null;
  const first = t.split(/[;\n]/)[0];
  for (const [c, re] of CLIMATE_CLASSES) if (re.test(first)) return c;
  for (const [c, re] of CLIMATE_CLASSES) if (re.test(t)) return c;
  return 'Variado / não classificado';
}

export const ORG_PT = {
  UN: 'Organização das Nações Unidas', EU: 'União Europeia', NATO: 'Organização do Tratado do Atlântico Norte (OTAN)', 'G-7': 'G7', 'G-20': 'G20', BRICS: 'BRICS',
  Mercosur: 'Mercosul', ASEAN: 'Associação de Nações do Sudeste Asiático', AU: 'União Africana', OAS: 'Organização dos Estados Americanos', OPEC: 'OPEP',
  OECD: 'OCDE', WTO: 'Organização Mundial do Comércio', CPLP: 'Comunidade dos Países de Língua Portuguesa', 'C': 'Commonwealth of Nations', CIS: 'Comunidade dos Estados Independentes',
  'Arab League': 'Liga Árabe', OIC: 'Organização para a Cooperação Islâmica', OSCE: 'Organização para a Segurança e Cooperação na Europa', CE: 'Conselho da Europa',
  SCO: 'Organização para Cooperação de Xangai', APEC: 'Cooperação Econômica Ásia-Pacífico', CELAC: 'Comunidade de Estados Latino-Americanos e Caribenhos',
  CAN: 'Comunidade Andina', CARICOM: 'Comunidade do Caribe', ECOWAS: 'CEDEAO — Comunidade Econômica dos Estados da África Ocidental', SADC: 'Comunidade de Desenvolvimento da África Austral',
  EAC: 'Comunidade da África Oriental', GCC: 'Conselho de Cooperação do Golfo', SAARC: 'Associação Sul-Asiática para a Cooperação Regional', PIF: 'Fórum das Ilhas do Pacífico',
  NAM: 'Movimento dos Não Alinhados', 'G-77': 'G77', IMF: 'Fundo Monetário Internacional', IBRD: 'Banco Internacional para Reconstrução e Desenvolvimento (Banco Mundial)',
  WHO: 'Organização Mundial da Saúde', UNESCO: 'UNESCO', FAO: 'Organização das Nações Unidas para a Alimentação e a Agricultura', ILO: 'Organização Internacional do Trabalho',
  IAEA: 'Agência Internacional de Energia Atômica', ICAO: 'Organização da Aviação Civil Internacional', IMO: 'Organização Marítima Internacional', Interpol: 'Interpol',
  IOC: 'Comitê Olímpico Internacional', ITU: 'União Internacional de Telecomunicações', UPU: 'União Postal Universal', WMO: 'Organização Meteorológica Mundial',
  WIPO: 'Organização Mundial da Propriedade Intelectual', UNHCR: 'ACNUR', UNICEF: 'UNICEF', UNCTAD: 'Conferência das Nações Unidas sobre Comércio e Desenvolvimento',
  UNIDO: 'Organização das Nações Unidas para o Desenvolvimento Industrial', UNWTO: 'Organização Mundial do Turismo', IFAD: 'Fundo Internacional de Desenvolvimento Agrícola',
  IFC: 'Corporação Financeira Internacional', IDA: 'Associação Internacional de Desenvolvimento', MIGA: 'Agência Multilateral de Garantia de Investimentos',
  ICCt: 'Tribunal Penal Internacional', ICRM: 'Movimento Internacional da Cruz Vermelha e Crescente Vermelho', IFRCS: 'Federação Internacional da Cruz Vermelha',
  OPCW: 'Organização para a Proibição de Armas Químicas', CTBTO: 'Organização do Tratado de Proibição Completa de Testes Nucleares', IHO: 'Organização Hidrográfica Internacional',
  IDB: 'Banco Interamericano de Desenvolvimento', AfDB: 'Banco Africano de Desenvolvimento', ADB: 'Banco Asiático de Desenvolvimento', EBRD: 'Banco Europeu para Reconstrução e Desenvolvimento',
  EIB: 'Banco Europeu de Investimento', BIS: 'Banco de Compensações Internacionais', FATF: 'Grupo de Ação Financeira (GAFI)', IEA: 'Agência Internacional de Energia',
  'G-8': 'G8', 'G-10': 'G10', 'G-15': 'G15', 'G-24': 'G24', LAIA: 'Associação Latino-Americana de Integração', SICA: 'Sistema de Integração Centro-Americana',
  OECS: 'Organização dos Estados do Caribe Oriental', ACS: 'Associação dos Estados do Caribe', ECCAS: 'Comunidade Econômica dos Estados da África Central',
  COMESA: 'Mercado Comum da África Oriental e Austral', IGAD: 'Autoridade Intergovernamental para o Desenvolvimento', AMU: 'União do Magrebe Árabe',
  CBSS: 'Conselho dos Estados do Mar Báltico', 'Arctic Council': 'Conselho do Ártico', EAEU: 'União Econômica Eurasiática', CSTO: 'Organização do Tratado de Segurança Coletiva',
  EFTA: 'Associação Europeia de Livre Comércio', 'Paris Club': 'Clube de Paris', 'Schengen Convention': 'Espaço Schengen', EMU: 'União Econômica e Monetária (zona do euro)',
  NSG: 'Grupo de Fornecedores Nucleares', 'Australia Group': 'Grupo da Austrália', MIGA_: '', OIF: 'Organização Internacional da Francofonia', PCA: 'Corte Permanente de Arbitragem',
  ACP: 'Organização dos Estados da África, Caribe e Pacífico', SELA: 'Sistema Econômico Latino-Americano e Caribenho', UNASUR: 'União de Nações Sul-Americanas',
  ARF: 'Fórum Regional da ASEAN', EAS: 'Cúpula do Leste Asiático', BIMSTEC: 'BIMSTEC', 'Pacific Alliance': 'Aliança do Pacífico', ALBA: 'ALBA', PetroCaribe: 'PetroCaribe',
  OAPEC: 'Organização dos Países Árabes Exportadores de Petróleo', CICA: 'Conferência sobre Interação e Medidas de Construção de Confiança na Ásia', ECO: 'Organização de Cooperação Econômica',
  MINUSMA: '', UNTSO: 'Organismo das Nações Unidas para a Supervisão da Trégua', UNIFIL: 'Força Interina das Nações Unidas no Líbano', MONUSCO: 'Missão da ONU na RD Congo',
  UNMISS: 'Missão da ONU no Sudão do Sul', UNFICYP: 'Força da ONU em Chipre', MINURSO: 'Missão da ONU para o Referendo no Saara Ocidental', UNISFA: 'Força da ONU para Abyei',
  'Union Latina': 'União Latina', SPC: 'Comunidade do Pacífico', 'Benelux': 'Benelux', CEI: 'Iniciativa Centro-Europeia', SECI: 'Iniciativa de Cooperação do Sudeste Europeu',
  WCO: 'Organização Mundial das Aduanas', WFTU: 'Federação Sindical Mundial', ITUC: 'Confederação Sindical Internacional', IPU: 'União Interparlamentar', IOM: 'Organização Internacional para as Migrações',
  IMSO: 'Organização Internacional de Satélites Móveis', ITSO: 'Organização Internacional de Telecomunicações por Satélite', ISO: 'Organização Internacional de Normalização',
  UNWTO_: '', 'G-5': 'G5', 'G-9': 'G9', 'G-11': 'G11', CD: 'Conferência do Desarmamento', ZC: 'Zangger Committee', 'Quad': 'Diálogo Quadrilateral de Segurança',
};
