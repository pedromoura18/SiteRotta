import type { ProductItem } from './site'

export interface ProductQuickKpi {
  label: string
  value: string
}

export interface ProductDifferential {
  title: string
  description: string
}

export interface ProductApplication {
  title: string
  description: string
}

export interface ProductSpecGroup {
  id: string
  title: string
  items: { label: string; value: string }[]
}

export interface ProductRichProfile {
  modelCode: string
  leadDescription: string
  overviewText: string
  heroPills: string[]
  quickKpis: ProductQuickKpi[]
  differentials: ProductDifferential[]
  applications: ProductApplication[]
  features: string[]
  specGroups: ProductSpecGroup[]
}

interface CuratedOverride {
  modelCode?: string
  leadDescription?: string
  overviewText?: string
  heroPills?: string[]
  quickKpis?: ProductQuickKpi[]
  differentials?: ProductDifferential[]
  applications?: ProductApplication[]
  verifiedFeatures?: string[]
  verifiedSpecs?: { label: string; value: string }[]
}

export const ACTIVE_CATALOG_BRANDS = new Set([
  'brother',
  'lexmark',
  'konica minolta',
  'zebra',
  'epson',
])

export function isActiveCatalogBrand(brand: string): boolean {
  return ACTIVE_CATALOG_BRANDS.has((brand || '').trim().toLowerCase())
}

const CURATED_PROFILES: Record<string, CuratedOverride> = {
  'brother-mfc-l6902dw': {
    modelCode: 'MFC-L6902DW',
    leadDescription:
      'Multifuncional laser monocromática de alta produção (até 50 ppm A4 / 52 ppm Carta) com digitalização duplex em passagem única, bandeja para 520 folhas e tela touch colorida.',
    overviewText:
      'Projetada para departamentos com fluxo intenso de impressão e digitalização, a Brother MFC-L6902DW entrega velocidade real de até 50 ppm em A4 (52 ppm em Carta) e alimentador automático de 80 folhas capaz de digitalizar frente e verso em uma única passagem (até 100 ipm). No modelo de Outsourcing da Rotta Tecnologia, opera com toners de ultra rendimento, monitoramento remoto de suprimentos e manutenção preventiva inclusos.',
    heroPills: ['50 ppm A4 / 52 Carta', 'ADF duplex 80 folhas', 'Wi-Fi + Gigabit + NFC', 'Tela touch 4,85"'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 50 ppm (A4) / 52 ppm (Carta)' },
      { label: 'Digitalização', value: 'Duplex passagem única (100 ipm)' },
      { label: 'Perfil de uso', value: 'Departamentos de alto volume' },
    ],
    differentials: [
      {
        title: 'Produtividade contínua em alto volume',
        description:
          'Bandeja principal para 520 folhas expansível e motor laser de ciclo elevado reduzem paradas para reposição de papel.',
      },
      {
        title: 'Digitalização frente e verso ultrarrápida',
        description:
          'O ADF para 80 folhas lê os dois lados simultaneamente, agilizando o envio de lotes para rede, e-mail ou nuvem.',
      },
      {
        title: 'Segurança corporativa com NFC',
        description:
          'Permite liberação segura de documentos por crachá ou PIN, controlando custos e protegendo informações sigilosas.',
      },
      {
        title: 'Operação gerenciada pela Rotta',
        description:
          'Na locação, toners originais de ultra rendimento, peças de desgaste e máquina reserva (Swap) ficam sob nossa responsabilidade.',
      },
    ],
    applications: [
      {
        title: 'Contabilidades e escritórios jurídicos',
        description: 'Impressão rápida de relatórios extensos e digitalização diária de processos e notas.',
      },
      {
        title: 'Clínicas, laboratórios e hospitais',
        description: 'Emissão contínua de guias, laudos e prontuários com baixa espera na recepção.',
      },
      {
        title: 'Indústrias e centros administrativos',
        description: 'Equipamento centralizado para equipes compartilhadas em rede Gigabit e Wi-Fi.',
      },
    ],
  },

  'brother-dcp-l5652dn': {
    modelCode: 'DCP-L5652DN',
    leadDescription:
      'Multifuncional laser monocromática departamental (até 40 ppm A4 / 42 ppm Carta) com ADF duplex de 70 folhas em passagem única e segurança em rede.',
    overviewText:
      'Equilíbrio comprovado entre robustez e custo operacional, a Brother DCP-L5652DN atende equipes de médio porte que precisam imprimir, copiar e digitalizar todos os dias sem gargalos. Imprime até 40 ppm em A4 (42 ppm em Carta), conta com visor touchscreen colorido de 3,7", ADF duplex de 70 folhas em passagem única e bloqueio seguro de funções por usuário na rede.',
    heroPills: ['40 ppm A4 / 42 Carta', 'ADF duplex 70 folhas', 'Tela touch 3,7"', 'Rede Ethernet'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 40 ppm (A4) / 42 ppm (Carta)' },
      { label: 'Alimentador', value: 'ADF 70 folhas (duplex passagem única)' },
      { label: 'Perfil de uso', value: 'Escritórios e clínicas de médio porte' },
    ],
    differentials: [
      {
        title: 'Custo-benefício corporativo',
        description: 'Combina velocidade de 42 ppm com toners de alto rendimento e baixa necessidade de intervenção.',
      },
      {
        title: 'Controle de uso por setor',
        description: 'Compatível com Active Directory, LDAP e bloqueio de funções para organizar o volume por equipe.',
      },
      {
        title: 'Painel touch intuitivo',
        description: 'Tela colorida de 3,7" com atalhos diretos para cópia e digitalização em pastas de rede.',
      },
      {
        title: 'Suporte presencial Rotta',
        description: 'Manutenção preventiva, peças e substituição rápida garantidas em Francisco Beltrão e região.',
      },
    ],
    applications: [
      {
        title: 'Escritórios administrativos',
        description: 'Rotina diária de contratos, boletos, relatórios financeiros e digitalização de documentos.',
      },
      {
        title: 'Clínicas e consultórios',
        description: 'Agilidade na impressão de receitas, fichas e guias de convênio.',
      },
      {
        title: 'Comércios e distribuidoras',
        description: 'Emissão ágil de pedidos, notas fiscais e romaneios compartilhados na rede.',
      },
    ],
  },

  'brother-dcp-l5512dn': {
    modelCode: 'DCP-L5512DN',
    leadDescription:
      'Multifuncional laser monocromática de alta velocidade (até 48 ppm A4 / 50 ppm Carta), tela touch de 3,5", ADF de 50 folhas, duplex e rede Gigabit.',
    overviewText:
      'Campeã de confiabilidade no parque de Outsourcing da Rotta Tecnologia, a Brother DCP-L5512DN foi desenvolvida para manter escritórios e empresas rodando em ritmo acelerado. Entrega até 48 ppm em A4 (50 ppm em Carta), tela LCD colorida sensível ao toque de 3,5", frente e verso automático, alimentador ADF para 50 folhas e toners de ultra rendimento com telemetria ativa.',
    heroPills: ['48 ppm A4 / 50 Carta', 'Tela touch 3,5"', 'ADF 50 folhas', 'Gigabit Ethernet'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 48 ppm (A4) / 50 ppm (Carta)' },
      { label: 'Painel & ADF', value: 'Touch 3,5" • ADF 50 folhas' },
      { label: 'Perfil de uso', value: 'Uso corporativo contínuo' },
    ],
    differentials: [
      {
        title: 'Velocidade de linha pesada',
        description: 'Até 50 ppm com saída rápida da primeira página, eliminando filas mesmo em horários de pico.',
      },
      {
        title: 'Durabilidade comprovada em campo',
        description: 'Modelo amplamente validado no parque de clientes da Rotta Tecnologia com baixíssimo índice de paradas.',
      },
      {
        title: 'Economia real de papel',
        description: 'Impressão duplex automática de série para reduzir o consumo de folhas em relatórios e contratos.',
      },
      {
        title: 'Monitoramento proativo de toner',
        description: 'Na locação Rotta, acompanhamos os níveis de suprimentos remotamente para repor antes de acabar.',
      },
    ],
    applications: [
      {
        title: 'Empresas com alto giro diário',
        description: 'Autoelétricas, distribuidoras, transportadoras e indústrias que imprimem notas e ordens de serviço.',
      },
      {
        title: 'Escritórios contábeis e RH',
        description: 'Fechamentos mensais, folhas de pagamento e digitalização ágil de documentos.',
      },
      {
        title: 'Redes de lojas e filiais',
        description: 'Padronização de parque com suporte local unificado e previsibilidade de custos.',
      },
    ],
  },

  'brother-dcp-l5512dw': {
    modelCode: 'DCP-L5512DW',
    leadDescription:
      'Toda a velocidade (48 ppm A4 / 50 ppm Carta), tela touch 3,5" e robustez da linha L5512 agora com Wi-Fi integrado para instalação livre de cabos.',
    overviewText:
      'A Brother DCP-L5512DW reúne a mesma mecânica robusta de 48 ppm em A4 (50 ppm em Carta) da DCP-L5512DN com a praticidade da conexão Wi-Fi integrada. É ideal para escritórios modernos, balcões e salas compartilhadas, mantendo duplex automático, ADF para 50 folhas, tela touch colorida de 3,5" e reposição programada na locação Rotta.',
    heroPills: ['48 ppm A4 / 50 Carta', 'Wi-Fi + Gigabit', 'Tela touch 3,5"', 'ADF 50 folhas'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 48 ppm (A4) / 50 ppm (Carta)' },
      { label: 'Conectividade', value: 'Wi-Fi + Wi-Fi Direct + Gigabit' },
      { label: 'Perfil de uso', value: 'Equipes modernas e balcões' },
    ],
    applications: [
      {
        title: 'Escritórios sem cabeamento dedicado',
        description: 'Instalação rápida em qualquer ponto do ambiente usando Wi-Fi corporativo estável.',
      },
      {
        title: 'Recepções e atendimento ao público',
        description: 'Impressão silenciosa e rápida diretamente de notebooks, desktops ou dispositivos móveis.',
      },
      {
        title: 'Equipes híbridas e salas de reunião',
        description: 'Compartilhamento simples entre colaboradores com segurança de acesso em rede.',
      },
    ],
  },

  'brother-dcp-l5662dn': {
    modelCode: 'DCP-L5662DN',
    leadDescription:
      'Nova geração departamental Brother de até 48 ppm (A4) / 50 ppm (Carta) com ADF duplex de 70 folhas (passagem única) e tela touch colorida de 3,5".',
    overviewText:
      'Evolução direta da consagrada linha 5652, a Brother DCP-L5662DN eleva o ritmo operacional para até 48 ppm em A4 (50 ppm em Carta) com digitalização frente e verso em passagem única no ADF de 70 folhas e tela touchscreen colorida de 3,5". Perfeita para setores que lidam com grande circulação diária de documentos físicos.',
    heroPills: ['48 ppm A4 / 50 Carta', 'ADF duplex 70 folhas', 'Tela touch 3,5"', 'Gigabit Ethernet'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 48 ppm (A4) / 50 ppm (Carta)' },
      { label: 'Digitalização', value: 'ADF 70 folhas (duplex passagem única)' },
      { label: 'Perfil de uso', value: 'Departamentos de alto fluxo' },
    ],
  },

  'brother-hl-l6402dw': {
    modelCode: 'HL-L6402DW',
    leadDescription:
      'Impressora laser monocromática dedicada de alta performance (50 ppm A4 / 52 ppm Carta), bandeja para 520 folhas, visor touch 1,8", Wi-Fi e NFC.',
    overviewText:
      'Desenvolvida exclusivamente para imprimir sem pausas, a Brother HL-L6402DW combina motor de 50 ppm em A4 (52 ppm em Carta), bandeja de 520 folhas expansível até 2.650 folhas e visor touchscreen colorido de 1,8". É a escolha certa para setores de faturamento, expedição e logística que não precisam de scanner, mas exigem máxima velocidade.',
    heroPills: ['50 ppm A4 / 52 Carta', 'Bandeja 520 folhas', 'Wi-Fi + Gigabit + NFC', 'Visor touch 1,8"'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 50 ppm (A4) / 52 ppm (Carta)' },
      { label: 'Capacidade de papel', value: '520 + 50 folhas (exp. 2.650)' },
      { label: 'Perfil de uso', value: 'Expedição, logística e faturamento' },
    ],
  },

  'brother-hl-l5212dw': {
    modelCode: 'HL-L5212DW',
    leadDescription:
      'Impressora laser monocromática compacta (48 ppm A4 / 50 ppm Carta) com duplex automático, Wi-Fi Dual Band e Gigabit Ethernet.',
    overviewText:
      'A Brother HL-L5212DW concentra performance de equipamento departamental em um chassi enxuto que cabe facilmente em balcões de atendimento e mesas de faturamento. Entrega até 48 ppm em A4 (50 ppm em Carta) com frente e verso automático, visor LCD de 1 linha e conexão Wi-Fi Dual Band (2,4 / 5 GHz) ou rede Gigabit.',
    heroPills: ['48 ppm A4 / 50 Carta', 'Formato compacto', 'Wi-Fi Dual Band', 'Duplex automático'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 48 ppm (A4) / 50 ppm (Carta)' },
      { label: 'Conectividade', value: 'Wi-Fi Dual Band + Gigabit' },
      { label: 'Perfil de uso', value: 'Balcões, caixas e faturamento' },
    ],
  },

  'brother-mfc-l8900cdw': {
    modelCode: 'MFC-L8900CDW',
    leadDescription:
      'Multifuncional laser colorida de alta fidelidade (31 ppm A4 / 33 ppm Carta em cor e P&B), ADF duplex de 70 folhas e tela touch de 5".',
    overviewText:
      'Pensada para empresas que precisam apresentar propostas, gráficos, laudos e relatórios com cores vivas e nitidez profissional, a Brother MFC-L8900CDW imprime até 31 ppm em A4 (33 ppm em Carta) tanto em colorido quanto em preto. Traz ADF de 70 folhas com digitalização simultânea frente e verso, Wi-Fi, Gigabit Ethernet e NFC.',
    heroPills: ['31 ppm A4 / 33 Carta', 'ADF duplex 70 folhas', 'Tela touch 5"', 'Wi-Fi + NFC'],
    quickKpis: [
      { label: 'Velocidade', value: '31 ppm A4 / 33 ppm Carta (Cor e P&B)' },
      { label: 'Tecnologia', value: 'Laser Colorido Corporativo' },
      { label: 'Perfil de uso', value: 'Propostas, laudos e marketing' },
    ],
  },

  'brother-dcp-l3551cdw': {
    modelCode: 'DCP-L3551CDW',
    leadDescription:
      'Multifuncional LED colorida compacta (18 ppm A4 / 19 ppm Carta) com duplex automático na impressão, ADF para 50 folhas, Ethernet e Wi-Fi.',
    overviewText:
      'A Brother DCP-L3551CDW entrega impressão colorida nítida com tecnologia LED digital em um formato pensado para escritórios com espaço reduzido. Combina operação silenciosa, duplex automático para economizar papel, alimentador ADF para 50 folhas, visor LCD monocromático retroiluminado e conectividade completa via cabo ou Wi-Fi.',
    heroPills: ['LED 18 ppm A4 / 19 Carta', 'Duplex automático', 'ADF 50 folhas', 'Wi-Fi + Ethernet'],
    quickKpis: [
      { label: 'Velocidade', value: '18 ppm A4 / 19 ppm Carta (Cor e P&B)' },
      { label: 'Tecnologia & Painel', value: 'LED Colorido • LCD 1 linha' },
      { label: 'Perfil de uso', value: 'Escritórios e consultórios' },
    ],
    verifiedFeatures: [
      'Impressão colorida e monocromática com tecnologia LED (18 ppm A4 / 19 ppm Carta)',
      'Duplex automático na impressão e alimentador ADF para 50 folhas',
      'Visor LCD monocromático retroiluminado de operação simples',
      'Conectividade Wi-Fi, Wi-Fi Direct, Ethernet e USB 2.0',
    ],
    verifiedSpecs: [
      { label: 'Tecnologia', value: 'LED Colorido Digital' },
      { label: 'Velocidade', value: 'Até 18 ppm A4 / 19 ppm Carta (Cor e Preto)' },
      { label: 'Alimentador ADF', value: '50 folhas' },
      { label: 'Painel', value: 'Visor LCD monocromático retroiluminado' },
      { label: 'Duplex', value: 'Automático na impressão' },
      { label: 'Conectividade', value: 'Wi-Fi, Wi-Fi Direct, Ethernet, USB 2.0' },
      { label: 'Disponibilidade', value: 'Locação & Venda' },
    ],
  },

  'brother-mfc-t4500dw': {
    modelCode: 'MFC-T4500DW',
    leadDescription:
      'Multifuncional colorida tanque de tinta formato A3 com duplex automático, ADF, bandeja de 250 folhas e Wi-Fi para projetos e planilhas.',
    overviewText:
      'Ideal para escritórios de engenharia, arquitetura, construtoras e departamentos técnicos, a Brother MFC-T4500DW imprime, copia e digitaliza até o formato A3 com o baixíssimo custo por página do sistema InkBenefit Tank. Conta com tela touchscreen de 2,7", rede Ethernet e Wi-Fi.',
    heroPills: ['Formato até A3', 'Tanque InkBenefit', 'Duplex automático', 'Wi-Fi + Ethernet'],
    quickKpis: [
      { label: 'Formato', value: 'Impressão e cópia até A3' },
      { label: 'Suprimentos', value: 'Tanque de tinta colorido' },
      { label: 'Perfil de uso', value: 'Engenharia, arquitetura e escolas' },
    ],
  },

  'brother-dcp-t830dw': {
    modelCode: 'DCP-T830DW',
    leadDescription:
      'Multifuncional tanque de tinta colorida de nova geração com duplex automático, ADF, bandeja fechada, rede Ethernet e Wi-Fi Dual Band.',
    overviewText:
      'A Brother DCP-T830DW reúne o custo baixíssimo do tanque de tinta colorido com os recursos mais pedidos no dia a dia corporativo: impressão frente e verso automática, alimentador de documentos (ADF) para digitalizar pilhas de folhas e conectividade dupla via cabo de rede ou Wi-Fi.',
    heroPills: ['Tanque Colorido', 'Duplex + ADF', 'Ethernet + Wi-Fi', 'Bandeja fechada'],
    quickKpis: [
      { label: 'Tecnologia', value: 'InkBenefit Tank Colorido' },
      { label: 'Produtividade', value: 'Duplex automático + ADF' },
      { label: 'Perfil de uso', value: 'Escritórios e clínicas' },
    ],
  },

  'brother-dcp-t820dw': {
    modelCode: 'DCP-T820DW',
    leadDescription:
      'Multifuncional tanque de tinta colorida corporativa com rede Ethernet, Wi-Fi, duplex automático e ADF para 20 folhas.',
    overviewText:
      'Muito utilizada em clínicas, escolas e escritórios comerciais, a Brother DCP-T820DW oferece bandeja frontal fechada de 150 folhas que protege o papel contra poeira, alimentador automático de 20 folhas e recarga limpa de tintas com excelente rendimento.',
    heroPills: ['Tanque Colorido', 'Ethernet + Wi-Fi', 'Duplex automático', 'ADF 20 folhas'],
    quickKpis: [
      { label: 'Tecnologia', value: 'Tanque de tinta colorido' },
      { label: 'Conectividade', value: 'Ethernet + Wi-Fi + Mobile' },
      { label: 'Perfil de uso', value: 'Comércios, clínicas e escritórios' },
    ],
  },

  'brother-dcp-t730dw': {
    modelCode: 'DCP-T730DW',
    leadDescription:
      'Multifuncional colorida InkBenefit Tank com impressão duplex automática, alimentador ADF e Wi-Fi Dual Band.',
    overviewText:
      'Compacta e econômica, a Brother DCP-T730DW facilita o dia a dia de pequenas e médias equipes que imprimem documentos coloridos com frequência. Entrega frente e verso automático, alimentador de originais e abastecimento rápido sem sujeira.',
    heroPills: ['Tanque Colorido', 'Duplex automático', 'ADF integrado', 'Wi-Fi Dual Band'],
    quickKpis: [
      { label: 'Tecnologia', value: 'InkBenefit Tank Colorido' },
      { label: 'Recursos', value: 'Duplex automático + ADF' },
      { label: 'Perfil de uso', value: 'Consultórios e escritórios enxutos' },
    ],
  },

  'brother-dcp-t720dw': {
    modelCode: 'DCP-T720DW',
    leadDescription:
      'Tanque de tinta colorida versátil com Wi-Fi, duplex automático, bandeja fechada de 150 folhas e ADF para 20 folhas.',
    overviewText:
      'A Brother DCP-T720DW entrega cores fiéis para documentos, apresentações e gráficos com baixo custo operacional. Possui bandeja coberta de 150 folhas, alimentador automático de 20 folhas e impressão frente e verso para otimizar o uso de papel.',
    heroPills: ['Tanque Colorido', 'Duplex automático', 'ADF 20 folhas', 'Wi-Fi integrado'],
    quickKpis: [
      { label: 'Tecnologia', value: 'Tanque de tinta colorido' },
      { label: 'Papel', value: 'Bandeja 150 folhas + ADF 20' },
      { label: 'Perfil de uso', value: 'Pequenas empresas e atendimento' },
    ],
  },

  'brother-dcp-t530dw': {
    modelCode: 'DCP-T530DW',
    leadDescription:
      'Multifuncional colorida compacta com tanque de tinta econômico, Wi-Fi e impressão frente e verso automática.',
    overviewText:
      'Ideal para balcões, recepções e escritórios com demanda moderada em cores, a Brother DCP-T530DW alia tamanho enxuto, bandeja fechada para 150 folhas e impressão duplex automática com excelente custo-benefício.',
    heroPills: ['Tanque Colorido', 'Duplex automático', 'Wi-Fi integrado', 'Compacta'],
    quickKpis: [
      { label: 'Tecnologia', value: 'Tanque de tinta colorido' },
      { label: 'Conectividade', value: 'Wi-Fi + USB' },
      { label: 'Perfil de uso', value: 'Escritórios e comércios locais' },
    ],
  },

  'brother-dcp-t420w': {
    modelCode: 'DCP-T420W',
    leadDescription:
      'Multifuncional tanque de tinta colorida de entrada com Wi-Fi e bandeja frontal fechada de 150 folhas.',
    overviewText:
      'Simples de operar e muito econômica, a Brother DCP-T420W atende rotinas leves de impressão, cópia e digitalização em cores com conexão sem fio e recarga prática das garrafas de tinta.',
    heroPills: ['Tanque Colorido', 'Wi-Fi + USB', 'Bandeja 150 folhas', 'Baixo custo'],
    quickKpis: [
      { label: 'Tecnologia', value: 'Tanque de tinta colorido' },
      { label: 'Conectividade', value: 'Wi-Fi + USB 2.0' },
      { label: 'Perfil de uso', value: 'Demandas leves e balcões' },
    ],
  },

  'epson-ecotank-l3250': {
    modelCode: 'EcoTank L3250',
    leadDescription:
      'Multifuncional 3 em 1 tanque de tinta colorida sem cartuchos, com 10 ppm P&B / 5 ppm cor (ISO), Wi-Fi Direct e baixíssimo custo por página.',
    overviewText:
      'A Epson EcoTank L3250 é uma das multifuncionais coloridas mais procuradas por pequenas empresas e profissionais liberais que buscam economia real sem abrir mão de praticidade. Com abastecimento EcoFit sem sujeira, bandeja traseira para 100 folhas e Wi-Fi Direct, imprime facilmente a partir de notebooks e smartphones.',
    heroPills: ['EcoTank sem cartuchos', '10/5 ppm ISO (33/15 rasc.)', 'Wi-Fi Direct', '3 em 1 Colorida'],
    quickKpis: [
      { label: 'Velocidade (ISO)', value: '10 ppm P&B / 5 ppm cor (33/15 rasc.)' },
      { label: 'Conectividade', value: 'Wi-Fi, Wi-Fi Direct e USB' },
      { label: 'Perfil de uso', value: 'Pequenos escritórios e atendimento' },
    ],
  },

  'epson-ecotank-l6490': {
    modelCode: 'EcoTank L6490',
    leadDescription:
      'EcoTank corporativa com cabeça PrecisionCore Heat-Free, tintas pigmentadas resistentes à água, duplex automático, ADF e rede Ethernet/Wi-Fi.',
    overviewText:
      'Construída para produtividade empresarial com baixo consumo elétrico, a Epson EcoTank L6490 utiliza tecnologia PrecisionCore sem aquecimento e tintas pigmentadas em todas as cores, garantindo textos nítidos e secagem imediata. Possui bandeja frontal para 250 folhas, ADF para 35 folhas e tela touchscreen colorida.',
    heroPills: ['PrecisionCore Heat-Free', 'Tintas pigmentadas', 'Duplex + ADF', 'Ethernet + Wi-Fi'],
    quickKpis: [
      { label: 'Tecnologia', value: 'PrecisionCore Heat-Free' },
      { label: 'Papel', value: 'Bandeja 250 folhas + ADF 35' },
      { label: 'Perfil de uso', value: 'Escritórios que precisam de cor nítida' },
    ],
  },

  'epson-ecotank-l6190': {
    modelCode: 'EcoTank L6190',
    leadDescription:
      'Multifuncional colorida EcoTank corporativa com duplex automático, alimentador ADF, Ethernet e Wi-Fi Direct.',
    overviewText:
      'A Epson EcoTank L6190 combina cabeça de impressão PrecisionCore com tanque frontal de fácil monitoramento, frente e verso automático e conexão de rede cabeada ou sem fio para pequenas e médias equipes.',
    heroPills: ['EcoTank Colorida', 'Duplex + ADF', 'Ethernet + Wi-Fi', 'Baixo custo/página'],
    quickKpis: [
      { label: 'Tecnologia', value: 'EcoTank PrecisionCore' },
      { label: 'Conectividade', value: 'Ethernet + Wi-Fi Direct' },
      { label: 'Perfil de uso', value: 'Pequenas e médias equipes' },
    ],
  },

  'epson-ecotank-l1300': {
    modelCode: 'EcoTank L1300',
    leadDescription:
      'Impressora colorida formato A3+ com duplo tanque de tinta preta para plantas técnicas, gráficos, planilhas extensas e peças visuais.',
    overviewText:
      'Referência em impressão de grandes formatos com custo reduzido, a Epson EcoTank L1300 imprime até o tamanho A3+ (329 x 483 mm) com cinco tanques de tinta — sendo dois dedicados ao preto para maior autonomia em desenhos CAD, plantas arquitetônicas e tabelas amplas.',
    heroPills: ['Formato até A3+', 'Duplo tanque preto', 'Alta definição', 'Custo ultrabaixo'],
    quickKpis: [
      { label: 'Formato máximo', value: 'Até A3+ (329 x 483 mm)' },
      { label: 'Autonomia', value: '5 tanques (duplo preto)' },
      { label: 'Perfil de uso', value: 'Engenharia, arquitetura e gráficas' },
    ],
  },

  'epson-ecotank-m3180': {
    modelCode: 'EcoTank M3180',
    leadDescription:
      'Multifuncional monocromática tanque de tinta com tinta preta pigmentada, baixo consumo elétrico, duplex automático, ADF e rede completa.',
    overviewText:
      'Alternativa extremamente econômica em energia e suprimentos frente a equipamentos laser de entrada, a Epson EcoTank M3180 utiliza tecnologia Heat-Free com tinta preta pigmentada de alta nitidez, bandeja frontal de 250 folhas, ADF para 35 folhas e conexão Ethernet + Wi-Fi.',
    heroPills: ['Tanque Monocromático', 'Tecnologia Heat-Free', 'Duplex + ADF 35', 'Ethernet + Wi-Fi'],
    quickKpis: [
      { label: 'Tecnologia', value: 'EcoTank P&B Heat-Free' },
      { label: 'Papel', value: 'Bandeja 250 folhas + ADF' },
      { label: 'Perfil de uso', value: 'Escritórios com foco em economia' },
    ],
  },

  'epson-workforce-wf-m5799': {
    modelCode: 'WorkForce Pro WF-M5799',
    leadDescription:
      'Multifuncional monocromática corporativa com bolsas de tinta RIPS de altíssimo rendimento (até 40.000 págs) e baixíssimo consumo elétrico.',
    overviewText:
      'A Epson WorkForce Pro WF-M5799 leva a tecnologia de bolsas de tinta substituíveis (RIPS) para departamentos com grande demanda em preto e branco. Com cabeça PrecisionCore sem aquecimento, reduz drasticamente o consumo de energia e as paradas para troca de suprimentos.',
    heroPills: ['Bolsas até 40.000 págs', 'Heat-Free', 'Digitalização duplex', 'Gigabit + Wi-Fi'],
    quickKpis: [
      { label: 'Autonomia', value: 'Bolsas RIPS (até 40.000 págs)' },
      { label: 'Eficiência', value: 'PrecisionCore Heat-Free' },
      { label: 'Perfil de uso', value: 'Alto volume monocromático' },
    ],
  },

  'konica-minolta-bizhub-c300i': {
    modelCode: 'bizhub C300i',
    leadDescription:
      'Multifuncional departamental A3/SRA3 colorida de nova geração (30 ppm) com tela touch de 10,1" estilo tablet e acabamento profissional.',
    overviewText:
      'Estação corporativa completa para empresas exigentes, a Konica Minolta bizhub C300i imprime e digitaliza até o formato A3/SRA3 em cores com qualidade gráfica superior. Seu painel touchscreen de 10,1" funciona como um tablet, facilitando fluxos de digitalização para rede, e-mail e nuvem com alta capacidade de papel.',
    heroPills: ['A3 / SRA3 Colorida', '30 ppm Cor/P&B', 'Painel 10,1" tablet', 'Qualidade gráfica'],
    quickKpis: [
      { label: 'Velocidade', value: '30 ppm (Cor e P&B)' },
      { label: 'Formato / Painel', value: 'Até A3/SRA3 • Touch 10,1"' },
      { label: 'Perfil de uso', value: 'Empresas exigentes e produção interna' },
    ],
    applications: [
      {
        title: 'Escritórios corporativos e cooperativas',
        description: 'Central de impressão departamental com alto acabamento para relatórios e apresentações.',
      },
      {
        title: 'Engenharia, arquitetura e comunicação',
        description: 'Impressão fiel em formatos A3 e SRA3 para pranchas, catálogos e materiais visuais.',
      },
      {
        title: 'Clínicas e instituições de ensino',
        description: 'Grande volume mensal com múltiplas gavetas e controle de bilhetagem por setor.',
      },
    ],
  },

  'konica-minolta-bizhub-c308': {
    modelCode: 'bizhub C308',
    leadDescription:
      'Multifuncional departamental A3 colorida robusta (30 ppm), painel touch de 9", múltiplas gavetas e alta confiabilidade para fluxo intenso.',
    overviewText:
      'Consagrada em operações corporativas de grande volume, a Konica Minolta bizhub C308 combina impressão colorida e monocromática A3/A4 com digitalização rápida e chassi robusto de chão. No outsourcing Rotta Tecnologia, conta com manutenção preventiva periódica e suprimentos originais inclusos.',
    heroPills: ['A3 / A4 Colorida', '30 ppm Cor/P&B', 'Painel touch 9"', 'Múltiplas gavetas'],
    quickKpis: [
      { label: 'Velocidade', value: '30 ppm (Cor e P&B)' },
      { label: 'Formato', value: 'A3 e A4 departamental' },
      { label: 'Perfil de uso', value: 'Alto volume corporativo em cores' },
    ],
  },

  'lexmark-mx711': {
    modelCode: 'MX711',
    leadDescription:
      'Multifuncional laser monocromática pesada de até 66 ppm (A4), tela touch e-Task de 10", 1ª página em 4,0s e bandeja de 650 folhas.',
    overviewText:
      'Projetada para operações que não podem parar, a Lexmark MX711 entrega até 66 páginas por minuto em A4, saída da primeira página a partir de 4,0 segundos, tela touchscreen colorida e-Task de 10", duplex integrado e capacidade padrão de 650 folhas (expansível até 3.300). Ideal para indústrias, centros de distribuição e grandes setores administrativos.',
    heroPills: ['Até 66 ppm (A4)', 'Tela touch 10"', '1ª página em 4,0s', 'Bandeja 650 folhas'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 66 ppm (A4) • 1ª pág. em 4,0s' },
      { label: 'Painel', value: 'Touchscreen colorida e-Task 10"' },
      { label: 'Perfil de uso', value: 'Indústrias, logística e grandes setores' },
    ],
    verifiedFeatures: [
      'Velocidade de até 66 páginas por minuto em A4 com duplex integrado',
      'Saída da primeira página a partir de 4,0 segundos',
      'Tela touchscreen colorida e-Task de 10 polegadas customizável',
      'Bandeja padrão de 650 folhas (550 + 100 multiuso), expansível até 3.300',
    ],
    verifiedSpecs: [
      { label: 'Tecnologia', value: 'Laser Monocromático Industrial' },
      { label: 'Velocidade', value: 'Até 66 ppm (A4) • 1ª página em 4,0s' },
      { label: 'Painel', value: 'Tela Touchscreen colorida e-Task de 10"' },
      { label: 'Bandeja Padrão', value: '550 + 100 folhas (exp. até 3.300)' },
      { label: 'Duplex', value: 'Automático integrado' },
      { label: 'Conectividade', value: 'Gigabit Ethernet, USB' },
      { label: 'Disponibilidade', value: 'Locação (Outsourcing Rotta)' },
    ],
  },

  'lexmark-ms826de': {
    modelCode: 'MS826de',
    leadDescription:
      'Impressora laser monocromática de alta produção (66 ppm A4 / 70 ppm Carta) com duplex integrado, 1ª página em 4,0s e tela touch de 4,3".',
    overviewText:
      'A Lexmark MS826de foi feita para ambientes de emissão contínua de notas fiscais, romaneios, laudos e relatórios volumosos. Imprime até 66 ppm em A4 (70 ppm em Carta) com primeira página em 4,0 segundos, bandeja padrão de 650 folhas (expansível até 4.400) e componentes de longa vida útil.',
    heroPills: ['66 ppm A4 / 70 Carta', '1ª página em 4,0s', 'Bandeja 650 folhas', 'Tela touch 4,3"'],
    quickKpis: [
      { label: 'Velocidade', value: '66 ppm A4 / 70 ppm Carta' },
      { label: 'Resposta & Papel', value: '1ª pág. em 4,0s • 650 folhas' },
      { label: 'Perfil de uso', value: 'CDs, hospitais e faturamento intenso' },
    ],
  },

  'lexmark-x656de': {
    modelCode: 'X656de',
    leadDescription:
      'Multifuncional laser departamental robusta (53 ppm A4 / 55 ppm Carta) com duplex automático, tela touch de 9" e bandeja de 650 folhas.',
    overviewText:
      'Construída para ambientes de alto volume diário, a Lexmark X656de oferece impressão e cópia em até 53 ppm em A4 (55 ppm em Carta), digitalização duplex pelo DADF, bandeja padrão de 650 folhas (expansível até 3.200) e painel touch colorido de 9" com gestão preventiva Rotta Tecnologia.',
    heroPills: ['53 ppm A4 / 55 Carta', 'Painel touch 9"', 'Duplex completo', 'Bandeja 650 folhas'],
    quickKpis: [
      { label: 'Velocidade', value: '53 ppm A4 / 55 ppm Carta' },
      { label: 'Painel', value: 'Touchscreen colorida de 9"' },
      { label: 'Perfil de uso', value: 'Departamentos de alto volume' },
    ],
  },

  'brother-ads-4700w': {
    modelCode: 'ADS-4700W',
    leadDescription:
      'Scanner profissional de mesa (até 40 ppm / 80 ipm duplex) com alimentador de 80 folhas, tela touch de 4,3", Wi-Fi e rede Gigabit.',
    overviewText:
      'O Brother ADS-4700W transforma pilhas de documentos físicos em arquivos digitais pesquisáveis com rapidez e precisão. Seu alimentador de 80 folhas com sensor ultrassônico evita dupla alimentação, enquanto a tela touch de 4,3" permite enviar lotes direto para pastas da rede, e-mail, pen drive ou nuvem sem depender de um computador dedicado.',
    heroPills: ['40 ppm / 80 ipm duplex', 'ADF 80 folhas', 'Tela touch 4,3"', 'Wi-Fi + Gigabit'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 40 ppm / 80 ipm duplex' },
      { label: 'Painel / ADF', value: 'Touch 4,3" • ADF 80 folhas' },
      { label: 'Perfil de uso', value: 'Digitalização departamental compartilhada' },
    ],
    applications: [
      {
        title: 'Setores contábeis, fiscais e jurídicos',
        description: 'Digitalização diária em lote de notas, contratos e processos com geração de PDF pesquisável (OCR).',
      },
      {
        title: 'Clínicas, hospitais e planos de saúde',
        description: 'Captura ágil de prontuários, guias e documentos de pacientes diretamente para o sistema.',
      },
      {
        title: 'Departamentos administrativos e RH',
        description: 'Uso compartilhado por toda a equipe via rede cabeada ou Wi-Fi com destinos prontos no painel.',
      },
    ],
  },

  'brother-ads-4900w': {
    modelCode: 'ADS-4900W',
    leadDescription:
      'Scanner departamental de altíssima produtividade (até 60 ppm / 120 ipm duplex) com alimentador de 100 folhas, tela touch de 4,3" e rede.',
    overviewText:
      'Feito para operações que digitalizam milhares de páginas por dia, o Brother ADS-4900W combina velocidade de até 60 ppm (120 ipm frente e verso), alimentador robusto para 100 folhas e fluxos configuráveis direto na tela touch colorida, operando em rede cabeada ou Wi-Fi para toda a equipe.',
    heroPills: ['60 ppm / 120 ipm duplex', 'ADF 100 folhas', 'Tela touch 4,3"', 'Uso departamental'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 60 ppm / 120 ipm duplex' },
      { label: 'Capacidade', value: 'Alimentador ADF para 100 folhas' },
      { label: 'Perfil de uso', value: 'Digitalização intensiva em lote' },
    ],
    applications: [
      {
        title: 'Centros de documentação e arquivos',
        description: 'Digitalização massiva de acervos, protocolos e pastas com ciclo diário elevado.',
      },
      {
        title: 'Setor público e cartórios',
        description: 'Agilidade e confiabilidade na captura contínua de processos administrativos.',
      },
      {
        title: 'Saúde, educação e financeiro',
        description: 'Prontuários, registros acadêmicos e documentos fiscais organizados em um toque.',
      },
    ],
  },

  'brother-ads-1200': {
    modelCode: 'ADS-1200',
    leadDescription:
      'Scanner portátil compacto (até 25 ppm / 50 ipm duplex), alimentado via USB 3.0 ou tomada, com slot exclusivo para cartões e CNH.',
    overviewText:
      'Compacto a ponto de caber na gaveta do balcão ou na mochila, o Brother ADS-1200 entrega digitalização frente e verso de até 25 páginas por minuto com alimentador para 20 folhas. Ideal para recepções, balcões de atendimento e equipes externas que precisam capturar documentos e cartões plásticos no ato.',
    heroPills: ['25 ppm / 50 ipm duplex', 'Portátil (1,36 kg)', 'Alimentação USB 3.0', 'Slot para CNH/cartões'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 25 ppm / 50 ipm duplex' },
      { label: 'Portabilidade', value: '1,36 kg • Alimentação via USB' },
      { label: 'Perfil de uso', value: 'Recepção, balcões e equipes móveis' },
    ],
  },

  'zebra-zd220-termica': {
    modelCode: 'Zebra ZD220',
    leadDescription:
      'Impressora térmica de etiquetas padrão da indústria logística (104 mm / 203 DPI), com suporte a transferência térmica e térmica direta.',
    overviewText:
      'Construída com parede dupla para aguentar o ritmo de expedições, estoques e supermercados, a Zebra ZD220 possui linguagens ZPL II e EPL 2 nativas — totalmente homologada para etiquetas de Correios, transportadoras, marketplaces e ERPs industriais.',
    heroPills: ['Largura até 104 mm', 'ZPL II / EPL 2 nativo', 'Térmica direta + Ribbon', 'Padrão logístico'],
    quickKpis: [
      { label: 'Velocidade / Resolução', value: 'Até 102 mm/s • 203 DPI' },
      { label: 'Largura máxima', value: '104 mm (4 polegadas)' },
      { label: 'Perfil de uso', value: 'Logística, e-commerce e varejo' },
    ],
    applications: [
      {
        title: 'Expedição e e-commerce',
        description: 'Etiquetas de envio homologadas para Correios, Mercado Livre, transportadoras e volumes.',
      },
      {
        title: 'Supermercados e varejo',
        description: 'Etiquetas de gôndola, precificação e identificação de produtos em estoque.',
      },
      {
        title: 'Indústria e laboratórios',
        description: 'Impressão por termotransferência (ribbon) com alta resistência para rastreabilidade e lotes.',
      },
    ],
  },

  'brother-ql-800': {
    modelCode: 'QL-800',
    leadDescription:
      'Impressora térmica de etiquetas ultrarrápida (até 93 etiq/min) com impressão exclusiva em preto e vermelho e guilhotina automática.',
    overviewText:
      'A Brother QL-800 agiliza a rotina de farmácias, clínicas, escritórios e comércios imprimindo até 93 etiquetas por minuto em resolução de até 300 x 600 DPI. Com os rolos especiais DK-22251, destaca informações críticas em vermelho e preto sem precisar de tinta ou toner.',
    heroPills: ['Até 93 etiquetas/min', 'Preto e vermelho', 'Guilhotina automática', 'Largura até 62 mm'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 93 etiquetas/min' },
      { label: 'Diferencial', value: 'Impressão bicolor (preto/vermelho)' },
      { label: 'Perfil de uso', value: 'Clínicas, farmácias e escritórios' },
    ],
  },

  'brother-ql-820nwb': {
    modelCode: 'QL-820NWB',
    leadDescription:
      'Impressora térmica de etiquetas profissional com Bluetooth, Wi-Fi, Ethernet, visor LCD retroiluminado e operação autônoma sem PC.',
    overviewText:
      'Máxima flexibilidade para atendimento e etiquetagem móvel: a Brother QL-820NWB imprime até 110 etiquetas por minuto, armazena modelos na memória interna para operar sem computador e conecta-se por Bluetooth, Wi-Fi, cabo de rede ou USB.',
    heroPills: ['Até 110 etiquetas/min', 'Bluetooth + Wi-Fi + Rede', 'Visor LCD', 'Preto e vermelho'],
    quickKpis: [
      { label: 'Velocidade', value: 'Até 110 etiquetas/min' },
      { label: 'Conectividade', value: 'Bluetooth, Wi-Fi, Ethernet e USB' },
      { label: 'Perfil de uso', value: 'Recepções, eventos e operação móvel' },
    ],
  },

  'brother-pt-h110': {
    modelCode: 'P-Touch PT-H110',
    leadDescription:
      'Rotulador portátil ergonômico com teclado QWERTY e fitas laminadas TZe de 3,5 a 12 mm resistentes à água, calor e abrasão.',
    overviewText:
      'Indispensável para organizar escritórios, racks de TI, quadros elétricos e estoques, o Brother PT-H110 utiliza as fitas laminadas TZe que não desbotam nem descolam facilmente, suportando variações extremas de temperatura e umidade.',
    heroPills: ['Fitas TZe 3,5 a 12 mm', 'Teclado QWERTY', 'Portátil', 'Etiquetas laminadas'],
    quickKpis: [
      { label: 'Fitas compatíveis', value: 'TZe laminadas (3,5 a 12 mm)' },
      { label: 'Operação', value: 'Teclado QWERTY + display LCD' },
      { label: 'Perfil de uso', value: 'Cabos, pastas, patrimônio e TI' },
    ],
  },

  'brother-pt-d210': {
    modelCode: 'P-Touch PT-D210',
    leadDescription:
      'Rotulador eletrônico de mesa com teclas de formatação em um toque, 14 fontes, 97 molduras e memória para 30 etiquetas.',
    overviewText:
      'Desenvolvido para mesas de escritório, arquivos e recepções, o Brother PT-D210 permite padronizar pastas, caixas e patrimônio em segundos usando teclas dedicadas de formatação rápida e pré-visualização no visor gráfico.',
    heroPills: ['Fitas TZe até 12 mm', '14 fontes / 97 molduras', 'Memória 30 etiquetas', 'Uso de mesa'],
    quickKpis: [
      { label: 'Fitas compatíveis', value: 'TZe laminadas até 12 mm' },
      { label: 'Memória', value: 'Salva até 30 modelos favoritos' },
      { label: 'Perfil de uso', value: 'Arquivos, patrimônio e recepção' },
    ],
  },

  'brother-pt-e550wvp': {
    modelCode: 'P-Touch PT-E550WVP',
    leadDescription:
      'Rotulador industrial com Wi-Fi, cortador automático com meio-corte, bateria Li-ion recarregável, maleta e fitas TZe/HSe até 24 mm.',
    overviewText:
      'Projetado para eletricistas, instaladores de redes e equipes de manutenção industrial, o Brother PT-E550WVP imprime etiquetas TZe e tubos termoencolhíveis HSe de até 24 mm com teclas dedicadas para cabos, espelhos, patch panels e painéis elétricos, cortador automático (corte total e meio-corte), memória para 99 arquivos e transferência via Wi-Fi ou USB.',
    heroPills: ['Fitas até 24 mm', 'Wi-Fi + USB', 'Corte total e meio-corte', 'Bateria Li-ion + maleta'],
    quickKpis: [
      { label: 'Fitas compatíveis', value: 'TZe / HSe termoencolhível até 24 mm' },
      { label: 'Recursos', value: 'Wi-Fi • Corte automático e meio-corte' },
      { label: 'Perfil de uso', value: 'Elétrica, telecom e indústria' },
    ],
  },
}

function extractModelCode(product: ProductItem): string {
  const brandEscaped = product.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = product.name.match(new RegExp(`${brandEscaped}\\s+(.+)$`, 'i'))
  if (match && match[1]) return match[1].trim()
  return product.name
}

function findSpecValue(product: ProductItem, keywords: string[]): string | null {
  for (const spec of product.specs || []) {
    const label = spec.label.toLowerCase()
    if (keywords.some((k) => label.includes(k))) {
      return spec.value
    }
  }
  return null
}

function buildFallbackKpis(product: ProductItem): ProductQuickKpi[] {
  const speed = findSpecValue(product, ['velocidade'])
  const tech = findSpecValue(product, ['tecnologia', 'formato', 'largura', 'fita'])
  const conn = findSpecValue(product, ['conectividade', 'conexão', 'conex'])

  if (product.category === 'scanners') {
    return [
      { label: 'Velocidade', value: speed || 'Digitalização duplex rápida' },
      { label: 'Conectividade', value: conn || 'Rede e USB corporativo' },
      { label: 'Perfil de uso', value: 'Captura profissional de documentos' },
    ]
  }
  if (product.category === 'etiquetas') {
    return [
      { label: 'Velocidade', value: speed || 'Impressão térmica ágil' },
      { label: 'Conectividade', value: conn || 'Integração ERP / PDV' },
      { label: 'Perfil de uso', value: 'Etiquetagem comercial e logística' },
    ]
  }
  if (product.category === 'rotuladores') {
    return [
      { label: 'Fitas', value: tech || 'Fitas laminadas duráveis' },
      { label: 'Modalidade', value: product.modelType },
      { label: 'Perfil de uso', value: 'Identificação técnica e organizacional' },
    ]
  }

  return [
    { label: 'Velocidade', value: speed || tech || 'Desempenho corporativo' },
    { label: 'Conectividade', value: conn || 'Integração em rede' },
    { label: 'Modalidade', value: product.modelType },
  ]
}

function buildFallbackDifferentials(product: ProductItem): ProductDifferential[] {
  const feats = (product.features || []).slice(0, 4)
  if (feats.length >= 3) {
    return feats.map((feat) => {
      const clean = feat.trim()
      const splitColon = clean.split(':')
      if (splitColon.length > 1 && splitColon[0].length <= 42) {
        return {
          title: splitColon[0].trim(),
          description: splitColon.slice(1).join(':').trim(),
        }
      }
      const words = clean.split(' ')
      const titleWords = words.slice(0, Math.min(4, words.length)).join(' ')
      return {
        title: titleWords.charAt(0).toUpperCase() + titleWords.slice(1),
        description: clean,
      }
    })
  }

  return [
    {
      title: 'Confiabilidade no dia a dia',
      description: `Equipamento ${product.brand} selecionado para manter a operação contínua sem paradas inesperadas.`,
    },
    {
      title: 'Suporte local especializado',
      description: 'Instalação, configuração na rede e atendimento técnico pela equipe própria da Rotta Tecnologia.',
    },
    {
      title: 'Flexibilidade comercial',
      description: `Disponível em ${product.modelType.toLowerCase()} com proposta dimensionada para o volume da sua empresa.`,
    },
  ]
}

function buildFallbackApplications(product: ProductItem): ProductApplication[] {
  if (product.category === 'scanners') {
    return [
      {
        title: 'Escritórios e contabilidades',
        description: 'Digitalização organizada de notas fiscais, contratos e arquivos administrativos.',
      },
      {
        title: 'Clínicas e consultórios',
        description: 'Captura rápida de prontuários, guias e documentos de atendimento.',
      },
      {
        title: 'Departamentos financeiros e RH',
        description: 'Redução de papel físico com envio direto para pastas compartilhadas na rede.',
      },
    ]
  }
  if (product.category === 'etiquetas') {
    return [
      {
        title: 'Logística e expedição',
        description: 'Etiquetas de envio, volumes e códigos de barras legíveis no primeiro disparo.',
      },
      {
        title: 'Varejo e estoques',
        description: 'Identificação de produtos, gôndolas, validade e organização de prateleiras.',
      },
      {
        title: 'Clínicas e farmácias',
        description: 'Etiquetagem clara para amostras, frascos, receitas e identificação interna.',
      },
    ]
  }
  if (product.category === 'rotuladores') {
    return [
      {
        title: 'TI e cabeamento estruturado',
        description: 'Identificação durável de cabos, switches, racks e pontos de rede.',
      },
      {
        title: 'Escritórios e arquivos',
        description: 'Padronização visual de pastas, gavetas, caixas e bens patrimoniais.',
      },
      {
        title: 'Manutenção e operação técnica',
        description: 'Etiquetas laminadas que resistem à umidade, calor e manuseio constante.',
      },
    ]
  }

  return [
    {
      title: 'Escritórios e setores administrativos',
      description: 'Fluxo ágil de contratos, relatórios e documentos internos com baixo custo por página.',
    },
    {
      title: 'Clínicas, escolas e serviços',
      description: 'Operação silenciosa e confiável para atendimento contínuo ao público.',
    },
    {
      title: 'Comércio, indústria e logística',
      description: 'Emissão constante de notas, pedidos e controles com suporte presencial Rotta.',
    },
  ]
}

function buildSpecGroups(product: ProductItem): ProductSpecGroup[] {
  const specs = product.specs || []
  const performance: { label: string; value: string }[] = []
  const connectivity: { label: string; value: string }[] = []
  const paperAndOps: { label: string; value: string }[] = []

  for (const s of specs) {
    const l = s.label.toLowerCase()
    if (
      l.includes('conect') ||
      l.includes('conex') ||
      l.includes('seguran') ||
      l.includes('display') ||
      l.includes('painel') ||
      l.includes('teclado') ||
      l.includes('memória') ||
      l.includes('memoria')
    ) {
      connectivity.push(s)
    } else if (
      l.includes('bandeja') ||
      l.includes('papel') ||
      l.includes('alimenta') ||
      l.includes('adf') ||
      l.includes('formato') ||
      l.includes('fita') ||
      l.includes('largura') ||
      l.includes('corte') ||
      l.includes('peso') ||
      l.includes('disponibilidade')
    ) {
      paperAndOps.push(s)
    } else {
      performance.push(s)
    }
  }

  const groups: ProductSpecGroup[] = []

  if (performance.length > 0) {
    groups.push({
      id: 'desempenho',
      title:
        product.category === 'scanners'
          ? 'Digitalização e desempenho'
          : product.category === 'etiquetas' || product.category === 'rotuladores'
            ? 'Impressão e recursos'
            : 'Impressão e desempenho',
      items: performance,
    })
  }

  if (connectivity.length > 0) {
    groups.push({
      id: 'conectividade',
      title: 'Conectividade e operação',
      items: connectivity,
    })
  }

  const opsItems = [
    ...paperAndOps,
    ...(paperAndOps.some((x) => x.label.toLowerCase().includes('disponibilidade'))
      ? []
      : [{ label: 'Modalidade Rotta', value: product.modelType }]),
    { label: 'Fabricante', value: product.brand },
    { label: 'Atendimento técnico', value: 'Francisco Beltrão e Sudoeste do PR (suporte próprio)' },
  ]

  groups.push({
    id: 'suprimentos-operacao',
    title: 'Capacidade, mídia e atendimento Rotta',
    items: opsItems,
  })

  return groups
}

export function getProductProfile(product: ProductItem): ProductRichProfile {
  const curated = CURATED_PROFILES[product.id]

  const modelCode = curated?.modelCode || extractModelCode(product)

  // Respeita textos longos customizados no Sanity, mas eleva automaticamente descrições curtas/genéricas
  const leadDescription =
    product.description && product.description.trim().length > 145
      ? product.description.trim()
      : curated?.leadDescription || product.description

  const overviewText =
    product.longDescription && product.longDescription.trim().length > 340
      ? product.longDescription.trim()
      : curated?.overviewText || product.longDescription || product.description

  const heroPills =
    curated?.heroPills ||
    [
      findSpecValue(product, ['velocidade']),
      findSpecValue(product, ['tecnologia', 'formato']),
      findSpecValue(product, ['conectividade', 'conex']),
      product.modelType,
    ]
      .filter((x): x is string => Boolean(x))
      .map((x) => (x.length > 28 ? `${x.slice(0, 26).trim()}…` : x))
      .slice(0, 4)

  const effectiveProduct: ProductItem = {
    ...product,
    features: curated?.verifiedFeatures || product.features,
    specs: curated?.verifiedSpecs || product.specs,
  }

  return {
    modelCode,
    leadDescription,
    overviewText,
    heroPills,
    quickKpis: curated?.quickKpis || buildFallbackKpis(effectiveProduct),
    differentials: curated?.differentials || buildFallbackDifferentials(effectiveProduct),
    applications: curated?.applications || buildFallbackApplications(effectiveProduct),
    features: effectiveProduct.features || [],
    specGroups: buildSpecGroups(effectiveProduct),
  }
}

/**
 * Garante carregamento em alta resolução e formato otimizado para imagens hospedadas no Sanity CDN.
 */
export function getHighResProductImageUrl(url: string, width = 1600): string {
  if (!url) return ''
  if (url.includes('cdn.sanity.io') && !url.includes('?')) {
    return `${url}?auto=format&q=95&w=${width}&fit=max`
  }
  return url
}
