export type TargetOption = {
  value: string;
  label: string;
  group: 'clash' | 'apple' | 'other';
};

export const TARGET_OPTIONS: TargetOption[] = [
  { value: 'clash', label: 'Clash', group: 'clash' },
  { value: 'clashr', label: 'ClashR', group: 'clash' },
  { value: 'quanx', label: 'Quantumult X', group: 'apple' },
  { value: 'loon', label: 'Loon', group: 'apple' },
  { value: 'surge&ver=4', label: 'Surge 4', group: 'apple' },
  { value: 'surge&ver=3', label: 'Surge 3', group: 'apple' },
  { value: 'surge&ver=2', label: 'Surge 2', group: 'apple' },
  { value: 'quan', label: 'Quantumult', group: 'apple' },
  { value: 'surfboard', label: 'Surfboard', group: 'other' },
  { value: 'v2ray', label: 'V2Ray', group: 'other' },
  { value: 'trojan', label: 'Trojan', group: 'other' },
  { value: 'ss', label: 'SS (SIP002)', group: 'other' },
  { value: 'sssub', label: 'SS (SIP008)', group: 'other' },
  { value: 'ssr', label: 'SSR', group: 'other' },
  { value: 'mixed', label: 'Mixed', group: 'other' },
];

export const DEFAULT_BACKEND_URL = 'https://api.wcc.best';
export const DEFAULT_REMOTE_CONFIG_URL =
  'https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/config/ACL4SSR_Online_Mini.ini';

export type GenerateConfigAdvancedParams = {
  emoji?: boolean;
  udp?: boolean;
  tfo?: boolean;
  scv?: boolean;
  expand?: boolean;
};

export type GenerateConfigParams = {
  backendUrl: string;
  target: string;
  urls: string[];
  configUrl?: string;
  exclude?: string;
  include?: string;
  filename?: string;
  advanced?: GenerateConfigAdvancedParams;
  customParams?: Record<string, string>;
};

export function getTargetLabel(target: string): string {
  const found = TARGET_OPTIONS.find((item) => item.value === target);
  return found ? found.label : target.toUpperCase();
}

export function getTargetFileExtension(target: string): 'yaml' | 'txt' {
  return target === 'clash' || target === 'clashr' ? 'yaml' : 'txt';
}

export function isClashTarget(target: string): boolean {
  return target === 'clash' || target === 'clashr';
}

export function isValidHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeBackendUrl(backendUrl: string): string {
  let cleanBackend = backendUrl.trim();

  const queryIndex = cleanBackend.indexOf('?');
  if (queryIndex !== -1) {
    cleanBackend = cleanBackend.slice(0, queryIndex);
  }

  while (cleanBackend.endsWith('/')) {
    cleanBackend = cleanBackend.slice(0, -1);
  }

  if (cleanBackend.endsWith('/sub')) {
    cleanBackend = cleanBackend.slice(0, -4);
  }

  return cleanBackend;
}

export function buildSubconverterRequestUrl(params: GenerateConfigParams): {
  cleanBackend: string;
  finalUrl: string;
} {
  const {
    backendUrl,
    target,
    urls,
    configUrl,
    exclude,
    include,
    advanced,
    customParams,
  } = params;

  const cleanBackend = normalizeBackendUrl(backendUrl);
  if (!isValidHttpUrl(cleanBackend)) {
    throw new Error('Invalid backend URL. Please provide a valid http:// or https:// URL.');
  }

  const searchParams = new URLSearchParams();

  // Handle compound target values like "surge&ver=4" without URL-encoding "&ver=4" into target
  if (target.includes('&')) {
    const [baseTarget, ...extraPairs] = target.split('&');
    searchParams.set('target', baseTarget);
    for (const pair of extraPairs) {
      const [k, v] = pair.split('=');
      if (k && v !== undefined) {
        searchParams.set(k, v);
      }
    }
  } else {
    searchParams.set('target', target);
  }

  searchParams.set('url', urls.join('|'));

  if (configUrl?.trim()) searchParams.set('config', configUrl.trim());
  if (exclude?.trim()) searchParams.set('exclude', exclude.trim());
  if (include?.trim()) searchParams.set('include', include.trim());

  if (advanced) {
    if (advanced.emoji) searchParams.set('emoji', 'true');
    if (advanced.udp) searchParams.set('udp', 'true');
    if (advanced.tfo) searchParams.set('tfo', 'true');
    if (advanced.scv) searchParams.set('scv', 'true');
    if (advanced.expand) searchParams.set('expand', 'true');
  }

  if (customParams) {
    Object.entries(customParams).forEach(([key, value]) => {
      const trimmedKey = key.trim();
      const trimmedVal = value.trim();
      if (trimmedKey && trimmedVal) {
        searchParams.set(trimmedKey, trimmedVal);
      }
    });
  }

  return {
    cleanBackend,
    finalUrl: `${cleanBackend}/sub?${searchParams.toString()}`,
  };
}
