/* BRASA Lab: o que aparece em cada frente. Para incluir um produto, acrescente um item na lista da frente. */
window.BRASA_LAB = [
  {
    id: 'cursos', nome: 'Cursos', icone: 'curso', chamada: 'Aulas curtas e práticas',
    titulo: 'Cursos', texto: 'Design, marketing, tráfego, vendas e IA, com aulas curtas, prática de verdade e acompanhamento.',
    link: '../', link_texto: 'Ver a vitrine de cursos',
    itens: []
  },
  {
    id: 'sistemas', nome: 'Sistemas', icone: 'sistema', chamada: 'Pague uma vez, é seu',
    titulo: 'Sistemas', texto: 'Sistemas completos para o seu negócio, sem mensalidade: você paga uma vez, instala na sua conta Google em 3 passos e usa para sempre.',
    itens: [
      { nome: 'Prumo CRM', texto: 'CRM com WhatsApp, funil de vendas, robôs de atendimento e disparos para pequenas empresas.', link: 'https://firstking1995.github.io/prumo-crm/', acao: 'Ver a demonstração' },
      { nome: 'Agenda Barbearia', texto: 'Agendamento online para barbearias: o cliente marca pelo link e você controla tudo pelo painel.', link: 'https://firstking1995.github.io/agenda-barbearia/', acao: 'Ver a demonstração' },
      { nome: 'Agenda Studio', texto: 'Agenda para studios de beleza com reserva em 4 passos, sinal por Pix e aviso no WhatsApp.', link: 'https://firstking1995.github.io/agenda-studio/', acao: 'Ver a demonstração' },
      { nome: 'Páreo', texto: 'Teste A/B de páginas de captura: divide o tráfego e mostra qual página converte mais.', breve: true }
    ]
  },
  {
    id: 'jogos', nome: 'Jogos', icone: 'jogo', chamada: 'Jogue no navegador',
    titulo: 'Jogos', texto: 'Jogos feitos aqui, para jogar direto no navegador do computador ou do celular.',
    itens: [
      { nome: 'Sete Vidas', texto: 'Um gato, sete vidas e um mundo pintado em aquarela.', link: 'https://firstking1995.github.io/sete-vidas/', acao: 'Jogar grátis', selo: 'Grátis' },
      { nome: 'Brisa', texto: 'Um jogo calmo para desacelerar.', link: 'https://firstking1995.github.io/brisa/', acao: 'Jogar grátis', selo: 'Grátis' },
      { nome: 'Folclores', texto: 'Batalhas com as lendas do folclore brasileiro.', link: 'https://firstking1995.github.io/folclores/', acao: 'Jogar grátis', selo: 'Grátis' }
    ]
  },
  {
    id: 'musicas', nome: 'Músicas', icone: 'musica', chamada: 'Para focar e relaxar',
    titulo: 'Músicas', texto: 'Trilhas para estudar, trabalhar e relaxar, nas principais plataformas de música.',
    itens: [
      { nome: 'Primeiro álbum', texto: 'Instrumentais para foco e concentração.', breve: true }
    ]
  },
  {
    id: 'livros', nome: 'Livros', icone: 'livro', chamada: 'Histórias e ideias',
    titulo: 'Livros', texto: 'Ficção para prender do começo ao fim e livros práticos de dinheiro e negócios, na Amazon.',
    itens: [
      { nome: 'Primeiro lançamento', texto: 'Em breve na Amazon, em e-book e impresso.', breve: true }
    ]
  }
];
