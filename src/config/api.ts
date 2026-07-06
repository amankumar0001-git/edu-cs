const DEFAULT_API_BASE_URL = '/api/v1';

const getConfiguredValue = (): string | undefined => {
  const candidates = [
    import.meta.env.VITE_API_BASE_URL,
    import.meta.env.VITE_BACKEND_URL,
    import.meta.env.VITE_API_URL,
  ];

  return candidates.find((value) => typeof value === 'string' && value.trim().length > 0)?.trim();
};

export const getApiBaseUrl = (): string => {
  const configured = getConfiguredValue();

  if (!configured) {
    return DEFAULT_API_BASE_URL;
  }

  const normalized = configured.replace(/\/+$/, '');

  if (normalized.endsWith('/api/v1')) {
    return normalized;
  }

  if (normalized.endsWith('/api')) {
    return `${normalized}/v1`;
  }

  if (/^https?:\/\//i.test(normalized)) {
    return `${normalized}/api/v1`;
  }

  return normalized;
};
