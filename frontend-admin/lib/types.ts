// Tipos das respostas da API do SGEC (backend/README.md).
// Datas chegam em ISO UTC ("...Z"); números do Postgres do tipo numeric chegam como string.

export type Role = "ADMIN" | "CLIENT" | "RECEPTION";
export type BookingStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type SpaceType = "COWORKING" | "LAB" | "MEETING_ROOM";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

export type LoginResponse = {
  token: string;
  user: SessionUser;
};

/** GET /auth/me */
export type Me = SessionUser & {
  cpf_cnpj: string | null;
  created_at: string;
  company_id: number | null;
  corporate_name: string | null;
  trade_name: string | null;
};

/** Linha da tabela bookings (retorno de approve/reject/cancel/POST /bookings). */
export type Booking = {
  id: number;
  space_id: number;
  user_id: number;
  start_datetime: string;
  end_datetime: string;
  status: BookingStatus;
  rejection_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

/** Equipamento pedido junto com a reserva. */
export type BookedEquipment = {
  name: string;
  quantity: number;
};

/** GET /bookings (admin) — booking + nomes. */
export type BookingWithNames = Booking & {
  space_name: string;
  user_name: string;
  equipamentos?: BookedEquipment[];
};

/** GET /bookings/pending — linha da view vw_fila_aprovacao. */
export type PendingBooking = {
  booking_id: number;
  created_at: string;
  start_datetime: string;
  end_datetime: string;
  notes: string | null;
  equipamentos?: BookedEquipment[];
  space_id: number;
  space_name: string;
  space_type: SpaceType;
  user_id: number;
  user_name: string;
  user_email: string;
  company_name: string | null;
};

/** GET /bookings/:id/history */
export type BookingHistoryEntry = {
  old_status: BookingStatus | null;
  new_status: BookingStatus;
  reason: string | null;
  changed_at: string;
  changed_by: string | null; // nome de quem alterou
};

/** GET /spaces?all=true — linha crua da tabela spaces (sem equipamentos). */
export type Space = {
  id: number;
  name: string;
  type: SpaceType;
  capacity: number;
  description: string | null;
  terms_of_use: string | null;
  is_active: boolean;
  created_at: string;
};

/** Equipamento de um espaço. O id vem em GET /spaces/:id e GET /spaces?all=true (ADMIN). */
export type CatalogEquipment = {
  id?: number;
  name: string;
  quantity: number;
  notes?: string | null;
};

/** Linha de space_availability. */
export type Availability = {
  id: number;
  space_id?: number;
  day_of_week: number; // 0 = domingo ... 6 = sábado
  start_time: string; // "08:00:00"
  end_time: string;
  is_external_allowed: boolean;
};

/** GET /spaces/:id — o ADMIN também consegue abrir espaços desativados. */
export type SpaceDetail = Omit<Space, "created_at"> & {
  equipamentos: CatalogEquipment[];
  availability: Availability[];
};

/** GET /spaces (sem all) — catálogo de ativos com equipamentos. */
export type CatalogSpace = Omit<Space, "is_active" | "created_at"> & {
  equipamentos: CatalogEquipment[];
};

/** Retorno de POST /spaces/:id/equipment */
export type Equipment = {
  id: number;
  space_id: number;
  name: string;
  quantity: number;
  notes: string | null;
};

/** GET /spaces/:id/schedule */
export type ScheduleSlot = {
  booking_id: number;
  start_datetime: string;
  end_datetime: string;
  status: "PENDING" | "APPROVED";
};

/** GET /reports — fn_taxa_ocupacao (respeita o período). */
export type OccupancyRow = {
  space_id: number;
  space_name: string;
  horas_disponiveis: string;
  horas_reservadas: string;
  taxa_ocupacao: string | null;
};

/** GET /reports — vw_horas_uso_mensal (NÃO filtra pelo período). */
export type UsageRow = {
  space_id: number;
  space_name: string;
  mes: string; // "2026-11-01"
  reservas: string;
  horas_uso: string;
};

/** GET /reports — vw_horarios_pico, top 10 (NÃO filtra pelo período). */
export type PeakHourRow = {
  space_id: number;
  space_name: string;
  day_of_week: number;
  hora: number;
  reservas: string;
};

/** GET /reports — vw_perfil_solicitantes (NÃO filtra pelo período). */
export type RequesterRow = {
  user_id: number;
  user_name: string;
  company_id: number | null;
  company_name: string | null;
  tipo: "PESSOA_FISICA" | "EMPRESA";
  total_reservas: string;
  aprovadas: string;
  recusadas: string;
  canceladas: string;
  pendentes: string;
  horas_aprovadas: string;
};

export type ReportResponse = {
  occupancy: OccupancyRow[];
  usage: UsageRow[];
  peakHours: PeakHourRow[];
  requesters: RequesterRow[];
};

/** GET /users (ADMIN) — usuário com empresa e resumo de reservas. */
export type UserListRow = {
  id: number;
  name: string;
  email: string;
  role: Role;
  cpf_cnpj: string | null;
  created_at: string;
  company_id: number | null;
  corporate_name: string | null;
  trade_name: string | null;
  total_reservas: number;
  pendentes: number;
  aprovadas: number;
};

/** GET /companies (ADMIN) — empresa com totais. */
export type CompanyRow = {
  id: number;
  corporate_name: string;
  trade_name: string | null;
  cnpj: string;
  phone: string | null;
  legal_rep_name: string;
  legal_rep_cpf: string;
  created_at: string;
  total_usuarios: number;
  total_reservas: number;
  aprovadas: number;
};

/** GET /companies/:id (ADMIN) — empresa com a lista de usuários. */
export type CompanyDetail = Omit<CompanyRow, "total_usuarios" | "total_reservas" | "aprovadas"> & {
  users: { id: number; name: string; email: string; role: Role; cpf_cnpj: string | null; created_at: string }[];
};
/** GET /admin/notificacoes e evento "notificacao" do stream (sem `lida` no stream). */
export type Notificacao = {
  id: number;
  tipo: "reserva_criada" | "reserva_cancelada";
  reserva_id: number;
  espaco: string;
  solicitante: string;
  inicio: string;
  mensagem: string;
  criada_em: string;
  lida: boolean;
};
