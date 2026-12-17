import { authFetch } from './auth';

export type WhatsAppDocumentKind = 'reports' | 'certificates' | 'prescriptions';

export function sendDocumentOnWhatsApp(kind: WhatsAppDocumentKind, id: string, pdfData?: string) {
  return authFetch('/whatsapp/send-document', {
    method: 'POST',
    body: JSON.stringify({ kind, id, ...(pdfData ? { pdfData } : {}) }),
  }) as Promise<{ success: true; filename: string; to?: string }>;
}
