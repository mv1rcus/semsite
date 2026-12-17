/** Detector de ramo: corrige categorias genéricas do Google lendo o nome da empresa e o termo pesquisado. */
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Termos fortes: dizem o ramo sozinhos ("pizzaria", "barbearia").
const NICHE_WORDS: [RegExp, string][] = [
  [/lava ?jato|lava ?car|lavagem|lavarapido/, "Lava jato"], [/estetica auto|insulfilm/, "Estética automotiva"],
  [/borrach|pneu/, "Borracharia"], [/auto ?eletric/, "Auto elétrica"], [/funilar/, "Funilaria e pintura"],
  [/moto ?pec|motopec/, "Moto peças"], [/autopec|auto pec/, "Autopeças"], [/mecanic/, "Oficina mecânica"],
  [/barbear|barber|barba\b/, "Barbearia"], [/tattoo|tatuag|tatu\b|piercing/, "Estúdio de tatuagem"],
  [/manicure|nail|esmalter|unha/, "Manicure"], [/sobrancel|cilio|lash/, "Design de sobrancelhas e cílios"],
  [/depila/, "Depilação"], [/salao|cabele/, "Salão de beleza"],
  [/odonto|dentist|dental/, "Dentista"], [/fisio/, "Fisioterapia"], [/psicolog/, "Psicólogo"], [/nutricion/, "Nutricionista"],
  [/farmac|drogaria/, "Farmácia"], [/laborat/, "Laboratório"], [/otica/, "Ótica"],
  [/pizz/, "Pizzaria"], [/hamburg|burger|lanchon|lanche/, "Hamburgueria"], [/acai/, "Açaiteria"], [/sorvet|gelateria|picol/, "Sorveteria"],
  [/confeit|doceria/, "Confeitaria"], [/padaria|panific/, "Padaria"], [/cafeter|coffee/, "Cafeteria"],
  [/marmit/, "Marmitaria"], [/espetinh/, "Espetinho"], [/buffet/, "Buffet"], [/restaur/, "Restaurante"],
  [/pet ?shop|banho e tosa|veterin/, "Pet shop"], [/adestra/, "Adestramento"],
  [/academ|crossfit|fitness|gym/, "Academia"], [/pilates/, "Pilates"],
  [/hotel|hospedagem|pousada|hostel|\binn\b/, "Hotel"], [/\bmotel\b/, "Motel"],
  [/advoca|advogad|juridic|\badv\b/, "Advocacia"], [/contab|contador/, "Contabilidade"], [/imobili/, "Imobiliária"], [/seguros?\b/, "Corretora de seguros"],
  [/copiador/, "Copiadora e gráfica"], [/grafica|plotag/, "Gráfica"],
  [/vidrac|temperad/, "Vidraçaria"], [/serralh/, "Serralheria"], [/marcenar|moveis planej/, "Marcenaria"],
  [/eletricist/, "Eletricista"], [/encanad|hidraul|desentup/, "Encanador"], [/climatiz|ar condicionado|refrigera/, "Climatização"],
  [/gesso|drywall/, "Gesseiro"], [/pintor|pintura residencial/, "Pintor"], [/material.*constr|madeireira|home center/, "Material de construção"],
  [/assistencia tecnica/, "Assistência técnica"], [/costur|alfaiat/, "Costura"],
  [/fotograf/, "Fotógrafo"], [/auto ?escola|cfc\b/, "Auto escola"], [/escola de samba|bloco carnavalesco/, "Escola de samba"],
  [/floricult/, "Floricultura"],
];
// Termos fracos: palavra comum que também aparece em nome de outro ramo ("Oficina do Lanche", "Beleza Pet").
// Só decidem quando nenhum termo forte aparece no nome.
const NICHE_WEAK: [RegExp, string][] = [
  [/oficina(?! (de |da |do )?(arte|criativ|teatro|danca|musica|moda|brinquedo|ceramica|artesanato|cultural|pao|bolo))/, "Oficina mecânica"],
  [/detail|polimento/, "Estética automotiva"], [/estetica|spa\b/, "Clínica de estética"], [/hair|beauty|beleza/, "Salão de beleza"],
  [/sorriso/, "Dentista"], [/nutri\b|nutri[^c]/, "Nutricionista"],
  [/bolos?\b|\w*cake|doces?\b/, "Confeitaria"], [/\bpet\b/, "Pet shop"],
  [/xerox|copy|impress/, "Gráfica"], [/vidro/, "Vidraçaria"], [/corretor/, "Imobiliária"],
  [/celular|informatica|conserto/, "Assistência técnica"], [/ateli/, "Costura"], [/foto ?studio|foto\b/, "Fotógrafo"],
  [/idioma|ingles|english/, "Escola de idiomas"], [/escola\b|cursos?\b|reforco/, "Escola e cursos"], [/flores\b(?! da cunha)/, "Floricultura"],
];
const GENERIC = /^(servi[cç]os?( locais)?|consultoria|empresa|loja|com[eé]rcio|neg[oó]cio|ponto de interesse|estabelecimento)?$/i;
// Categorias estruturadas da base Overture (basic_category) traduzidas para o rótulo do card.
// Chave: valor cru da base, normalizado (sem acento, minúsculo).
const OVERTURE_CATEGORY_LABELS: Record<string, string> = {
  restaurant: "Restaurante", casual_eatery: "Lanchonete", fast_food: "Lanchonete",
  food_and_beverage_store: "Loja de alimentos", fashion_and_apparel_store: "Loja de roupas",
  shoe_store: "Loja de calçados", jewelry_store: "Joalheria", furniture_store: "Loja de móveis",
  hardware_home_and_garden_store: "Material de construção", home_goods_store: "Utilidades para casa",
  hotel: "Hotel", lodging: "Hospedagem", hostel: "Hostel", motel: "Motel",
  christian_place_of_worship: "Igreja", place_of_worship: "Igreja", place_of_learning: "Escola",
  school: "Escola", college_university: "Faculdade", specialty_school: "Curso profissionalizante",
  driving_school: "Auto escola", language_school: "Escola de idiomas", daycare: "Creche",
  real_estate_service: "Imobiliária", real_estate_agency: "Imobiliária",
  personal_or_beauty_service: "Salão de beleza", personal_care_and_beauty_store: "Cosméticos e beleza",
  barber_shop: "Barbearia", hair_salon: "Salão de beleza", nail_salon: "Manicure", spa: "Spa",
  dental_clinic: "Dentista", medical_clinic: "Clínica médica", doctor: "Médico", hospital: "Hospital",
  pharmacy_and_drug_store: "Farmácia", diagnostics_imaging_or_lab_service: "Laboratório",
  optician: "Ótica", veterinarian: "Veterinário", pet_store: "Pet shop", pet_grooming: "Banho e tosa",
  auto_dealer: "Concessionária", motorcycle_dealer: "Loja de motos", automotive_service: "Oficina mecânica",
  car_wash: "Lava jato", gas_station: "Posto de gasolina", vehicle_parts_store: "Autopeças",
  tire_shop: "Borracharia", auto_repair: "Oficina mecânica",
  financial_service: "Serviços financeiros", bank_or_credit_union: "Banco", insurance_agency: "Corretora de seguros",
  accounting_service: "Contabilidade", attorney_or_law_firm: "Advocacia",
  professional_service: "Serviços profissionais", corporate_or_business_office: "Escritório",
  travel_service: "Agência de viagens", technical_service: "Assistência técnica",
  electronics_store: "Loja de eletrônicos", home_service: "Serviços para casa",
  manufacturer: "Fábrica", supplier_or_distributor: "Distribuidora", wholesaler: "Atacadista",
  shopping: "Loja", department_store: "Loja de departamentos", supermarket: "Supermercado",
  grocery_store: "Mercado", convenience_store: "Conveniência", bakery: "Padaria",
  butcher_shop: "Açougue", florist: "Floricultura", gym: "Academia", fitness_center: "Academia",
  event_or_party_service: "Eventos e festas", social_or_community_service: "Serviço comunitário",
  government_office: "Órgão público", cemetery: "Cemitério", funeral_home: "Funerária",
  print_shop: "Gráfica", photography_service: "Fotógrafo", laundry_service: "Lavanderia",
};
// Cada termo só casa no começo de uma palavra ("unha" não casa em "Cunha"). Termo forte vence fraco; entre termos do
// mesmo grupo vale o último do nome ("Oficina do Lanche" é lanche); empate de posição segue a ordem da lista.
const start = (list: [RegExp, string][]) => list.map(([re, label]) => [new RegExp(`\\b(?:${re.source})`), label] as [RegExp, string]);
const STRONG = start(NICHE_WORDS);
const WEAK = start(NICHE_WEAK);
const last = (n: string, list: [RegExp, string][]) => {
  let best: { at: number; label: string } | undefined;
  for (const [re, label] of list) {
    const m = re.exec(n);
    if (m && (!best || m.index > best.at)) best = { at: m.index, label };
  }
  return best?.label;
};
const find = (t: string) => {
  const n = norm(t);
  // Categoria estruturada da base (basic_category) vence o palpite por palavras.
  const exact = OVERTURE_CATEGORY_LABELS[n.trim().replace(/[\s-]+/g, "_")];
  if (exact) return exact;
  const r = last(n, STRONG) ?? last(n, WEAK);
  // Vende os dois: o nome cita açaí e sorvete.
  return (r === "Açaiteria" || r === "Sorveteria") && /\bacai/.test(n) && /\b(?:sorvet|gelat)/.test(n) ? "Açaiteria e sorveteria" : r;
};
export function detectNiche(name: string, category: string | null | undefined, query?: string): string {
  const cat = (category ?? "").trim();
  const structured = !GENERIC.test(cat) && find(cat) ? cat : undefined;
  // Categoria estruturada (Overture/Google) vence o nome; o nome decide quando a categoria falta ou é genérica.
  return structured ?? find(name) ?? (query ? find(query) : undefined) ?? (cat || "Serviços locais");
}

/** Rótulo do card da varredura: o nome do negócio vence a categoria da base pública, que pode estar
 *  desatualizada (hotel marcado como autopeças). Sem sinal no nome, usa a categoria traduzida. */
export function detectFeedNiche(name: string, category: string | null | undefined): string {
  const n = norm(name);
  const strong = last(n, STRONG);
  if (strong) return (strong === "Açaiteria" || strong === "Sorveteria") && /\bacai/.test(n) && /\b(?:sorvet|gelat)/.test(n) ? "Açaiteria e sorveteria" : strong;
  const weak = last(n, WEAK);
  if (weak) return weak;
  const cat = (category ?? "").trim();
  if (cat && !GENERIC.test(cat)) {
    const label = find(cat);
    if (label) return label;
  }
  return cat || "Serviços locais";
}
const SMALL = /^(de|da|do|das|dos|e|em|a|o)$/;
/** Limpa nomes do Google: tira slogans após | – - : e normaliza MAIÚSCULAS. */
export function cleanBusinessName(name: string): string {
  let n = (name.split(/\s[|–—\-:]\s|\s?\|\s?/)[0]?.replace(/[!]+$/, "").trim() ?? "") || name.trim();
  if (n.length > 48) n = n.slice(0, 48).replace(/\s\S*$/, "");
  const letters = n.replace(/[^A-Za-zÀ-ú]/g, "");
  if (letters && letters === letters.toUpperCase()) n = n.toLocaleLowerCase("pt-BR").split(" ").map((w, i) => i && SMALL.test(w) ? w : w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1)).join(" ");
  return n;
}
/** Ramo reconhecido pelo nome ou pela categoria (ignora categorias genéricas). */
export function knownNiche(name: string, category?: string | null): string | undefined {
  const cat = (category ?? "").trim();
  return find(name) ?? (GENERIC.test(cat) ? undefined : find(cat));
}
/** Busca X traz só X: descarta resultados de um ramo reconhecido diferente do pesquisado. */
export function matchesSearch(name: string, category: string | null | undefined, query: string): boolean {
  const wanted = find(query);
  if (!wanted) return true;
  const got = knownNiche(name, category);
  return !got || got === wanted || (got === "Açaiteria e sorveteria" && (wanted === "Açaiteria" || wanted === "Sorveteria"));
}
