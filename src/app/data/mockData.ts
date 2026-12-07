export interface Folio {
  id: string;
  timestamp: string;
  origin: string;
  type: string;
  category?: string;
  status: "Completado" | "Pendiente" | "En Proceso";
  donor?: string;
  itemName?: string;
  quantity?: number;
  userId?: number;
  observations?: string;
  statusBool?: boolean;
}

export interface Loan {
  id: string;
  folioId: string;
  equipment: string;
  recipient: string;
  loanDate: string;
  returnDate: string;
  status: "Activo" | "Vencido" | "Devuelto";
  daysRemaining: number;
}

export interface Alert {
  id: string;
  type: "warning" | "info" | "urgent";
  title: string;
  description: string;
  timestamp: string;
  actionRequired: boolean;
}

