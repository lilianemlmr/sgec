const FUSO = 'America/Sao_Paulo';

export const NOMES_STATUS = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovada',
  REJECTED: 'Recusada',
  CANCELLED: 'Cancelada'
};

export const CORES_STATUS = {
  PENDING: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
  CANCELLED: 'gray'
};

export const TIPOS_ESPACO = {
  COWORKING: { nome: 'Coworking', icone: 'briefcase', cor: 'blue' },
  LAB: { nome: 'Laboratório', icone: 'flask', cor: 'green' },
  MEETING_ROOM: { nome: 'Sala de reunião', icone: 'presentation', cor: 'orange' }
};

export const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function formatarData(valor) {
  return new Date(valor).toLocaleDateString('pt-BR', { timeZone: FUSO });
}


export function formatarHora(valor) {
  return new Date(valor).toLocaleTimeString('pt-BR', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit'
  });
}


export function formatarDataCurta(valor) {
  return new Date(valor)
    .toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: 'short' })
    .replace('.', '');
}


export function formatarDataLonga(valor) {
  const texto = new Date(valor).toLocaleDateString('pt-BR', {
    timeZone: FUSO,
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}


export function dataLocal(valor) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date(valor));
}


export function horaLocal(valor) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(valor));
}

export function iniciais(nome = '') {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}

/** Formata CPF (11 dígitos) ou CNPJ (14 dígitos) com pontuação. */
export function formatarDocumento(documento) {
  if (!documento) return '—';
  if (documento.length === 11) {
    return documento.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (documento.length === 14) {
    return documento.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return documento;
}

/** Separa a finalidade e os participantes gravados nas observações da reserva. */
export function separarObservacoes(notes) {
  if (!notes) return {};

  const linhas = notes.split('\n');

  const finalidade = linhas
    .find((linha) => linha.startsWith('Finalidade:'))
    ?.replace('Finalidade:', '')
    .trim();

  const participantes = linhas
    .find((linha) => linha.startsWith('Participantes:'))
    ?.replace('Participantes:', '')
    .trim();

  if (!finalidade && !participantes) {
    return { outras: notes };
  }

  return { finalidade, participantes };
}