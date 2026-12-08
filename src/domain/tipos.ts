// Tipos centrais do app. Toda tela lê destes tipos; nada de cópia de dados por tela.

export type Lado = 'nos' | 'eles';
export type Modalidade = 'quadra' | 'praia';
export type Funcao = 'Levantadora' | 'Oposta' | 'Ponteira' | 'Central' | 'Líbero';
export type Situacao = 'Ativa' | 'Lesionada' | 'Afastada';
export type Tamanho = 'PP' | 'P' | 'M' | 'G' | 'GG';
export type ModoAnotacao = 'completo' | 'rapido' | 'placar';
export type StatusEntrega = 'ok' | 'parcial' | 'falta';

export const FUNCOES: Funcao[] = ['Levantadora', 'Oposta', 'Ponteira', 'Central', 'Líbero'];
export const TAMANHOS: Tamanho[] = ['PP', 'P', 'M', 'G', 'GG'];
export const SITUACOES: Situacao[] = ['Ativa', 'Lesionada', 'Afastada'];

export interface Jogadora {
  id: string;
  num: number | null;
  nome: string;
  funcao: Funcao;
  modalidades: Modalidade[];
  camisa: Tamanho;
  short: Tamanho;
  situacao: Situacao;
  /** entrega por uniforme: id do uniforme → status */
  entregas: Record<string, StatusEntrega>;
}

export interface Uniforme {
  id: string;
  nome: string;
  cor: string;
  uso: string;
  fotoFrente?: Blob;
  fotoCostas?: Blob;
}

export interface Formato {
  id: string;
  nome: string;
  modalidade: Modalidade;
  /** 'melhor': vence quem fizer a maioria dos sets · 'fixo': joga todos os sets */
  tipo: 'melhor' | 'fixo';
  sets: number;
  pontos: number;
  pontosUltimo: number;
  diferenca2: boolean;
  /** set termina ao chegar neste número mesmo sem 2 de diferença (null = sem teto) */
  teto: number | null;
  tempos: number;
  substituicoes: number;
  /** praia: troca de lado a cada N pontos somados (null = não troca) */
  trocaLado: number | null;
}

export type TipoAtaque = 'Entrada' | 'Saída' | 'Meio' | 'Pipe' | 'Fundo' | 'Largada';
export const TIPOS_ATAQUE: { tipo: TipoAtaque; dica: string }[] = [
  { tipo: 'Entrada', dica: 'ponta, posição 4' },
  { tipo: 'Saída', dica: 'oposta, posição 2' },
  { tipo: 'Meio', dica: 'tempo, china' },
  { tipo: 'Pipe', dica: 'fundo, pelo meio' },
  { tipo: 'Fundo', dica: 'posição 1 ou 5' },
  { tipo: 'Largada', dica: 'bola de toque' }
];

export type Fundamento = 'ataque' | 'bloqueio' | 'saque' | 'outro' | 'erroDelas';
export type Motivo = 'pontoDelas' | 'erroAtaque' | 'ataqueBloqueado' | 'erroSaque' | 'erroRecepcao' | 'outroErro';

export const MOTIVOS: { motivo: Motivo; label: string; precisaJogadora: boolean }[] = [
  { motivo: 'pontoDelas', label: 'Ponto delas', precisaJogadora: false },
  { motivo: 'erroAtaque', label: 'Erro de ataque', precisaJogadora: true },
  { motivo: 'ataqueBloqueado', label: 'Ataque bloqueado', precisaJogadora: true },
  { motivo: 'erroSaque', label: 'Erro de saque', precisaJogadora: true },
  { motivo: 'erroRecepcao', label: 'Erro de recepção', precisaJogadora: true },
  { motivo: 'outroErro', label: 'Outro erro nosso', precisaJogadora: true }
];

/** Tudo o que acontece no jogo é um evento. Placar, rodízio e estatísticas são calculados a partir da lista. */
export type Evento =
  | { tipo: 'inicioSet'; escalacao: string[]; saque: Lado }
  | {
      tipo: 'ponto';
      lado: Lado;
      jogadora?: string;
      fundamento?: Fundamento;
      ataque?: TipoAtaque;
      motivo?: Motivo;
      adversaria?: number;
      /** gira o rodízio neste ponto (decidido na hora, conforme o rodízio automático) */
      gira: boolean;
    }
  | { tipo: 'girar' }
  | { tipo: 'substituicao'; sai: string; entra: string }
  | { tipo: 'liberoEntra'; no: string }
  | { tipo: 'liberoSai' }
  | { tipo: 'tempo'; lado: Lado }
  | { tipo: 'corrigirEscalacao'; escalacao: string[] }
  | { tipo: 'fimSet' }
  | { tipo: 'ajuste'; setsNos: number; setsEles: number; nos: number; eles: number; saque: Lado; escalacao: string[] };

export interface EventoSalvo {
  id?: number;
  jogoId: string;
  ordem: number;
  criadoEm: number;
  ev: Evento;
}

/** Ajuste manual da planilha: chave "categoria.jogadora.campo" → diferença sobre o valor automático */
export type AjustesManuais = Record<string, number>;

export interface Jogo {
  id: string;
  criadoEm: number;
  data: string;
  hora: string;
  local: string;
  adversario: string;
  modalidade: Modalidade;
  formato: Formato;
  modo: ModoAnotacao;
  rodizioAuto: boolean;
  liberoAuto: boolean;
  libero: string | null;
  ajustes: AjustesManuais;
  encerrado: boolean;
}

export interface Jogada {
  id: string;
  nome: string;
  modalidade: Modalidade;
  /** coordenadas (0–600, 0–780) por posição P1..P6 */
  pos: [number, number][];
  bola: [number, number];
  adv: [number, number][];
  setas: { x1: number; y1: number; x2: number; y2: number; tipo: 'mov' | 'bola' }[];
}
