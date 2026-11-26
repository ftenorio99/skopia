export type AgendaEvent = {
  id: string;
  title: string;
  allDay: boolean;
  startDate: string;
  startTime: string | null;
  endDate: string;
  endTime: string | null;
};

export type AgendaResponse = {
  events: AgendaEvent[];
  syncedAt: string;
};
