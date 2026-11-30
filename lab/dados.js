/* BRASA Lab: o que aparece em cada frente. Cursos e sistemas são vendidos na BRASA; jogos, músicas e livros levam para as lojas de fora
   (Steam, Google Play, App Store, Spotify, Amazon) e ficam "em breve" até o primeiro de cada um ser publicado lá.
   Ao publicar, troque o item "em breve" por: { nome, texto, link: 'https://loja...', acao: 'Ouvir no Spotify' }. */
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
    id: 'jogos', nome: 'Jogos', icone: 'jogo', chamada: 'Steam, Play Store e App Store',
    titulo: 'Jogos', texto: 'Jogos para baixar na Steam, na Google Play e na App Store.',
    itens: [
      { nome: 'Primeiro jogo', texto: 'Em breve na Steam, na Google Play e na App Store.', breve: true }
    ]
  },
  {
    id: 'musicas', nome: 'Músicas', icone: 'musica', chamada: 'No Spotify e afins',
    titulo: 'Músicas', texto: 'Músicas para ouvir no Spotify e nas outras plataformas de música.',
    itens: [
      { nome: 'Primeiro lançamento', texto: 'Em breve no Spotify e nas outras plataformas de música.', breve: true }
    ]
  },
  {
    id: 'livros', nome: 'Livros', icone: 'livro', chamada: 'Na Amazon',
    titulo: 'Livros', texto: 'Ficção para prender do começo ao fim e livros práticos de dinheiro e negócios, na Amazon.',
    itens: [
      { nome: 'Primeiro lançamento', texto: 'Em breve na Amazon, em e-book e impresso.', breve: true }
    ]
  }
];
