export type Route =
  | { name: 'library' }
  | { name: 'templates' }
  | { name: 'new'; copyId?: string; templateId?: string }
  | { name: 'edit'; id: string }
  | { name: 'fill'; id: string }
  | { name: 'lab'; id?: string };

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').split('?')[0];
  const parts = path.split('/').filter(Boolean).map(safeDecode);

  if (parts.length === 0) return { name: 'library' };
  if (parts[0] === 'bibliothek') return { name: 'library' };
  if (parts[0] === 'vorlagen') return { name: 'templates' };
  if (parts[0] === 'neu') {
    if (parts[1] === 'kopie' && parts[2]) return { name: 'new', copyId: parts[2] };
    if (parts[1] === 'vorlage' && parts[2]) return { name: 'new', templateId: parts[2] };
    return { name: 'new' };
  }
  if (parts[0] === 'bearbeiten' && parts[1]) return { name: 'edit', id: parts[1] };
  if (parts[0] === 'ausfuellen' && parts[1]) return { name: 'fill', id: parts[1] };
  if (parts[0] === 'labor') return parts[1] ? { name: 'lab', id: parts[1] } : { name: 'lab' };
  return { name: 'library' };
}

export const paths = {
  library: '/bibliothek',
  templates: '/vorlagen',
  new: '/neu',
  copy: (id: string) => `/neu/kopie/${encodeURIComponent(id)}`,
  template: (id: string) => `/neu/vorlage/${encodeURIComponent(id)}`,
  edit: (id: string) => `/bearbeiten/${encodeURIComponent(id)}`,
  fill: (id: string) => `/ausfuellen/${encodeURIComponent(id)}`,
  lab: '/labor',
  labFor: (id: string) => `/labor/${encodeURIComponent(id)}`,
};
