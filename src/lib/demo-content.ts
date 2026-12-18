import type { Sector } from "./demo-catalog";

export type DemoGuide = {
  title: string;
  intro: string;
  steps: [string, string, string];
  faq: [question: string, answer: string][];
  contact: string;
};

const guides: Record<Sector, DemoGuide> = {
  food: {
    title: "Do cardápio à mesa",
    intro:
      "Use o cardápio como ponto de partida e confirme os detalhes antes de fechar seu pedido.",
    steps: [
      "Escolha os itens e confira as porções",
      "Informe a quantidade e pergunte sobre ingredientes",
      "Confirme o valor, o prazo e a forma de receber",
    ],
    faq: [
      [
        "Como confirmo o valor do pedido?",
        "O cardápio da demonstração é ilustrativo. Consulte os itens disponíveis e o valor total diretamente com o estabelecimento.",
      ],
      [
        "Posso pedir sem algum ingrediente?",
        "Pergunte antes de pedir. Se você tem alergia ou restrição alimentar, confirme os ingredientes e o preparo com o estabelecimento.",
      ],
      [
        "Como sei se posso retirar ou receber em casa?",
        "Informe seu bairro e confirme se há retirada, entrega ou atendimento no local.",
      ],
    ],
    contact: "Fale sobre itens do cardápio, horários e formas de pedido.",
  },
  beauty: {
    title: "Antes de reservar seu horário",
    intro: "Compare os procedimentos e explique o que você espera do atendimento.",
    steps: [
      "Escolha o procedimento que você procura",
      "Conte sobre o resultado que você quer",
      "Confirme o tempo de atendimento e o horário",
    ],
    faq: [
      [
        "O que levar para o atendimento?",
        "Se tiver uma referência do resultado que procura, envie antes. Pergunte se há algum preparo para o procedimento escolhido.",
      ],
      [
        "Posso combinar dois procedimentos?",
        "Descreva quais procedimentos quer fazer e confirme se podem ser feitos juntos no horário disponível.",
      ],
      [
        "Como confirmo duração e preço?",
        "Pergunte sobre o tempo e o valor do procedimento antes de reservar.",
      ],
    ],
    contact: "Pergunte sobre procedimentos, valores e horários disponíveis.",
  },
  health: {
    title: "Prepare a primeira visita",
    intro: "Encontre o tipo de atendimento e tire as dúvidas práticas antes de marcar.",
    steps: [
      "Identifique o atendimento que procura",
      "Confirme se precisa levar documentos ou exames",
      "Combine data, endereço e orientações de chegada",
    ],
    faq: [
      [
        "Preciso levar exames ou documentos?",
        "A recepção pode informar o que é necessário. Para marcar, não envie fotos de documentos nem dados de saúde por este site.",
      ],
      [
        "Como verifico convênio ou valor particular?",
        "Pergunte à recepção se há atendimento pelo seu convênio e confirme os valores antes de marcar.",
      ],
      [
        "Posso tirar dúvidas sobre a consulta?",
        "Confirme com a equipe o formato da consulta, horários e como remarcar, se precisar.",
      ],
    ],
    contact: "Consulte horários e informações de agendamento. Não envie dados de saúde.",
  },
  gym: {
    title: "Escolha como quer treinar",
    intro: "Veja as modalidades e descubra qual rotina cabe no seu horário.",
    steps: [
      "Escolha uma modalidade para conhecer",
      "Pergunte pelos horários e pela orientação inicial",
      "Confirme as condições do plano antes de começar",
    ],
    faq: [
      [
        "Como escolho uma modalidade?",
        "Conte se você está começando ou retomando os treinos. Pergunte quais modalidades e horários estão disponíveis.",
      ],
      [
        "Tem visita ou aula experimental?",
        "Consulte a unidade para saber se há essa opção e como combinar a visita.",
      ],
    ],
    contact: "Pergunte sobre modalidades, planos e horários.",
  },
  auto: {
    title: "Saiba o que informar à oficina",
    intro: "Uma descrição do veículo e do problema ajuda a confirmar qual serviço faz sentido.",
    steps: [
      "Informe modelo, ano e quilometragem",
      "Descreva o sintoma e quando ele começou",
      "Combine a avaliação, o prazo e o orçamento",
    ],
    faq: [
      [
        "O que preciso informar para pedir orçamento?",
        "Diga o modelo e o ano do veículo. Se houver um barulho ou falha, explique quando aparece. Confirme se é preciso levar o carro para avaliar.",
      ],
      [
        "Peças e mão de obra entram no mesmo orçamento?",
        "Peça que a oficina detalhe as peças, a mão de obra e o prazo antes de autorizar o serviço.",
      ],
      [
        "Como combino a entrega do veículo?",
        "Confirme com a oficina o horário e o local de entrega e retirada.",
      ],
    ],
    contact: "Informe o modelo do veículo e o serviço que procura para pedir orçamento.",
  },
  pet: {
    title: "Organize a próxima visita do seu pet",
    intro: "Compare os serviços e confirme o que é adequado ao porte e à rotina do seu animal.",
    steps: [
      "Escolha o serviço para o seu pet",
      "Informe espécie e porte",
      "Confirme horário, valor e orientações",
    ],
    faq: [
      [
        "O valor varia com o porte?",
        "Consulte o estabelecimento com o porte do pet e o serviço escolhido para confirmar o valor.",
      ],
      [
        "Preciso preparar meu pet?",
        "Pergunte se há instruções para o serviço ou documentos que você deve levar.",
      ],
    ],
    contact: "Pergunte sobre serviços e horários para o seu pet.",
  },
  law: {
    title: "Organize a primeira conversa",
    intro: "Use as áreas de atuação para identificar o assunto que você precisa esclarecer.",
    steps: [
      "Identifique o assunto geral",
      "Pergunte sobre formato e condições da consulta",
      "Combine uma forma segura de apresentar documentos",
    ],
    faq: [
      [
        "Preciso enviar documentos para marcar?",
        "Para o primeiro contato, descreva apenas o tema geral. Combine com o escritório um canal seguro antes de compartilhar documentos.",
      ],
      [
        "Como confirmo o formato da consulta?",
        "Pergunte ao escritório se há atendimento presencial ou remoto e confirme as condições antes de marcar.",
      ],
    ],
    contact: "Informe apenas o assunto geral. Não envie documentos ou dados pessoais pelo site.",
  },
  services: {
    title: "Do pedido à proposta",
    intro: "Descreva o que precisa para que o estabelecimento possa confirmar o serviço e o prazo.",
    steps: [
      "Escolha o serviço e explique o que procura",
      "Informe local, quantidade ou medidas, se relevantes",
      "Confirme materiais, valor e prazo antes de aprovar",
    ],
    faq: [
      [
        "O que ajuda a pedir orçamento?",
        "Diga o serviço que procura e o prazo desejado. Se for útil, pergunte se pode enviar referências ou medidas.",
      ],
      [
        "O valor pode mudar após uma visita?",
        "Confirme se é necessária uma avaliação e peça um orçamento com o que está incluído antes de aprovar.",
      ],
      [
        "Como confirmo se atendem meu bairro?",
        "Informe o bairro ao estabelecimento e verifique se o serviço é no local ou exige deslocamento.",
      ],
    ],
    contact: "Conte o que precisa e confirme disponibilidade, prazo e condições.",
  },
};

export function demoGuide(category: string, sector: Sector): DemoGuide {
  const normalized = category
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const guide = guides[sector];
  if (/\bpizz/.test(normalized))
    return {
      ...guide,
      title: "Monte seu pedido",
      steps: [
        "Escolha tamanho e sabores",
        "Pergunte sobre meio a meio e adicionais",
        "Confirme o valor e a forma de receber",
      ],
      contact: "Confirme sabores, tamanhos e formas de pedido.",
    };
  if (/\b(?:manicur|pedicur|unhas)/.test(normalized))
    return {
      ...guide,
      title: "Seu próximo horário de unhas",
      steps: [
        "Escolha entre mãos, pés ou manutenção",
        "Diga se precisa remover esmalte em gel ou alongamento",
        "Confirme duração, preço e horário",
      ],
      contact: "Fale sobre o procedimento para suas unhas e consulte os horários.",
    };
  if (/\bbarb/.test(normalized))
    return {
      ...guide,
      title: "Organize sua ida à barbearia",
      steps: [
        "Escolha corte, barba ou acabamento",
        "Envie uma referência se quiser mudar o estilo",
        "Combine o serviço e o horário",
      ],
      contact: "Consulte cortes, serviços de barba e horários.",
    };
  if (/\b(?:dent|odonto)/.test(normalized))
    return {
      ...guide,
      title: "Antes da primeira visita ao dentista",
      steps: [
        "Informe se busca avaliação, retorno ou outro atendimento",
        "Confirme se precisa levar exames ou documentos",
        "Confirme o horário e as orientações de chegada",
      ],
    };
  return guide;
}
