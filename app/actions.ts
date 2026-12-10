'use server';

import { getCachedAuthUser, getCachedSupabase } from '@/utils/supabase/auth';
import { nanoid } from 'nanoid';
import { headers } from 'next/headers';
import {
  buildSubconverterRequestUrl,
  getTargetFileExtension,
  isValidHttpUrl,
  type GenerateConfigParams,
} from '@/lib/subconverter';

export type Subscription = {
  id: string;
  name: string;
  url: string | null;
  content?: string | null;
  enabled: boolean;
  created_at: string;
};

export type GeneratedConfig = {
  id: string;
  token: string;
  filename: string;
  target: string;
  params: GenerateConfigParams;
  name?: string | null;
  created_at: string;
};

export type BackendUrl = {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  created_at: string;
};

export type RemoteConfig = {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  created_at: string;
};

async function requireAuthenticatedUser() {
  const [supabase, user] = await Promise.all([
    getCachedSupabase(),
    getCachedAuthUser(),
  ]);

  if (!user) {
    throw new Error('Unauthorized');
  }

  return { supabase, user };
}

async function getRequestOrigin(): Promise<string> {
  const headerList = await headers();
  const forwardedHost = headerList.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || headerList.get('host');
  const forwardedProto = headerList.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const protocol = forwardedProto || (host?.includes('localhost') || host?.startsWith('127.') ? 'http' : 'https');

  if (!host) {
    throw new Error('Unable to determine request host');
  }

  return `${protocol}://${host}`;
}

async function fetchFromSubconverter(params: GenerateConfigParams): Promise<string> {
  if (!params.urls || params.urls.length === 0) {
    throw new Error('Please select at least one subscription source.');
  }

  const { cleanBackend, finalUrl } = buildSubconverterRequestUrl(params);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const res = await fetch(finalUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Backend Error (${res.status}): ${text.slice(0, 160)}`);
    }

    const content = await res.text();
    if (!content.trim()) {
      throw new Error('Backend returned empty configuration content.');
    }

    return content;
  } catch (fetchError) {
    clearTimeout(timeoutId);
    if (fetchError instanceof Error) {
      if (fetchError.name === 'AbortError') {
        throw new Error(
          'Backend Connection Timeout (120s): The request took too long to respond. Please try a different backend.'
        );
      }
      if (fetchError.message.includes('fetch failed')) {
        throw new Error(
          `Backend Connection Failed: Unable to reach ${cleanBackend}. Please check the URL or try a different backend.`
        );
      }
    }
    throw fetchError;
  }
}

// Subscriptions
export async function getSubscriptions() {
  const supabase = await getCachedSupabase();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data as Subscription[];
}

export async function addSubscription(name: string, url: string, content?: string) {
  const { supabase, user } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const trimmedUrl = url.trim();
  const trimmedContent = content?.trim();

  if (!trimmedName) {
    throw new Error('Subscription name is required');
  }

  if (!trimmedContent && !trimmedUrl) {
    throw new Error('Please provide either a subscription URL or raw content');
  }

  if (!trimmedContent && !isValidHttpUrl(trimmedUrl)) {
    throw new Error('Please enter a valid http:// or https:// URL');
  }

  const insertData: {
    name: string;
    enabled: boolean;
    user_id: string;
    url?: string;
    content?: string;
  } = {
    name: trimmedName,
    enabled: true,
    user_id: user.id,
  };

  if (trimmedContent) {
    insertData.content = trimmedContent;
  } else {
    insertData.url = trimmedUrl;
  }

  const { data, error } = await supabase.from('subscriptions').insert([insertData]).select().single();

  if (error) throw new Error(error.message);

  const record = data as Subscription;

  if (trimmedContent && record) {
    const origin = await getRequestOrigin();
    const generatedUrl = `${origin}/api/raw/${record.id}`;

    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({ url: generatedUrl })
      .eq('id', record.id);

    if (updateError) throw new Error(updateError.message);
    record.url = generatedUrl;
  }

  return record;
}

export async function updateSubscription(
  id: string,
  payload: {
    name: string;
    type: 'url' | 'content';
    url?: string;
    content?: string;
    enabled?: boolean;
  }
) {
  const { supabase } = await requireAuthenticatedUser();

  const trimmedName = payload.name.trim();
  if (!trimmedName) {
    throw new Error('Subscription name is required');
  }

  const updateData: {
    name: string;
    url?: string | null;
    content?: string | null;
    enabled?: boolean;
  } = {
    name: trimmedName,
  };

  if (typeof payload.enabled === 'boolean') {
    updateData.enabled = payload.enabled;
  }

  if (payload.type === 'content') {
    const trimmedContent = payload.content?.trim();
    if (!trimmedContent) {
      throw new Error('Raw content is required');
    }
    const origin = await getRequestOrigin();
    updateData.content = trimmedContent;
    updateData.url = `${origin}/api/raw/${id}`;
  } else {
    const trimmedUrl = payload.url?.trim() || '';
    if (!isValidHttpUrl(trimmedUrl)) {
      throw new Error('Please enter a valid http:// or https:// URL');
    }
    updateData.url = trimmedUrl;
    updateData.content = null;
  }

  const { data, error } = await supabase
    .from('subscriptions')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Subscription;
}

export async function toggleSubscriptionEnabled(id: string, enabled: boolean) {
  const { supabase } = await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('subscriptions')
    .update({ enabled })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Subscription;
}

export async function deleteSubscription(id: string) {
  const { supabase } = await requireAuthenticatedUser();
  const { error } = await supabase.from('subscriptions').delete().match({ id });

  if (error) throw new Error(error.message);
}

// Backend URLs
export async function getBackendUrls() {
  const supabase = await getCachedSupabase();
  const { data, error } = await supabase
    .from('backend_urls')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data as BackendUrl[];
}

export async function addBackendUrl(name: string, url: string) {
  const { supabase, user } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const trimmedUrl = url.trim();

  if (!trimmedName) throw new Error('Name is required');
  if (!isValidHttpUrl(trimmedUrl)) {
    throw new Error('Please enter a valid http:// or https:// URL');
  }

  const { data, error } = await supabase
    .from('backend_urls')
    .insert([{ name: trimmedName, url: trimmedUrl, enabled: true, user_id: user.id }])
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as BackendUrl;
}

export async function updateBackendUrl(id: string, name: string, url: string, enabled?: boolean) {
  const { supabase } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const trimmedUrl = url.trim();

  if (!trimmedName) throw new Error('Name is required');
  if (!isValidHttpUrl(trimmedUrl)) {
    throw new Error('Please enter a valid http:// or https:// URL');
  }

  const updateData: { name: string; url: string; enabled?: boolean } = {
    name: trimmedName,
    url: trimmedUrl,
  };
  if (typeof enabled === 'boolean') updateData.enabled = enabled;

  const { data, error } = await supabase
    .from('backend_urls')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as BackendUrl;
}

export async function deleteBackendUrl(id: string) {
  const { supabase } = await requireAuthenticatedUser();
  const { error } = await supabase.from('backend_urls').delete().match({ id });

  if (error) throw new Error(error.message);
}

// Remote Configs
export async function getRemoteConfigs() {
  const supabase = await getCachedSupabase();
  const { data, error } = await supabase
    .from('remote_configs')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data as RemoteConfig[];
}

export async function addRemoteConfig(name: string, url: string) {
  const { supabase, user } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const trimmedUrl = url.trim();

  if (!trimmedName) throw new Error('Name is required');
  if (!isValidHttpUrl(trimmedUrl)) {
    throw new Error('Please enter a valid http:// or https:// URL');
  }

  const { data, error } = await supabase
    .from('remote_configs')
    .insert([{ name: trimmedName, url: trimmedUrl, enabled: true, user_id: user.id }])
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as RemoteConfig;
}

export async function updateRemoteConfig(id: string, name: string, url: string, enabled?: boolean) {
  const { supabase } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const trimmedUrl = url.trim();

  if (!trimmedName) throw new Error('Name is required');
  if (!isValidHttpUrl(trimmedUrl)) {
    throw new Error('Please enter a valid http:// or https:// URL');
  }

  const updateData: { name: string; url: string; enabled?: boolean } = {
    name: trimmedName,
    url: trimmedUrl,
  };
  if (typeof enabled === 'boolean') updateData.enabled = enabled;

  const { data, error } = await supabase
    .from('remote_configs')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as RemoteConfig;
}

export async function deleteRemoteConfig(id: string) {
  const { supabase } = await requireAuthenticatedUser();
  const { error } = await supabase.from('remote_configs').delete().match({ id });

  if (error) throw new Error(error.message);
}

// Generated Configs
export async function getGeneratedConfigs() {
  const supabase = await getCachedSupabase();
  const { data, error } = await supabase
    .from('generated_configs')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data as GeneratedConfig[];
}

export async function renameGeneratedConfig(id: string, name: string) {
  const { supabase } = await requireAuthenticatedUser();

  const trimmedName = name.trim();
  const { data, error } = await supabase
    .from('generated_configs')
    .update({ name: trimmedName || null })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as GeneratedConfig;
}

export async function deleteGeneratedConfig(id: string, filename: string) {
  const { supabase } = await requireAuthenticatedUser();

  const { error } = await supabase.from('generated_configs').delete().match({ id });
  if (error) throw new Error(error.message);

  const { error: storageError } = await supabase.storage.from('configs').remove([filename]);
  if (storageError) console.error('Storage delete error:', storageError);
}

export async function refreshGeneratedConfig(id: string) {
  const { supabase } = await requireAuthenticatedUser();

  const { data: existing, error: existingError } = await supabase
    .from('generated_configs')
    .select('*')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new Error('Config not found');
  }

  const params = existing.params as GenerateConfigParams;
  if (!params?.backendUrl || !params?.target || !params?.urls || params.urls.length === 0) {
    throw new Error('Invalid stored parameters');
  }

  try {
    const content = await fetchFromSubconverter(params);
    const fileExt = getTargetFileExtension(params.target);
    const newStorageFileName = `${nanoid()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('configs')
      .upload(newStorageFileName, content, {
        contentType: 'text/plain; charset=utf-8',
        upsert: false,
      });

    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const { data: updated, error: updateError } = await supabase
      .from('generated_configs')
      .update({
        filename: newStorageFileName,
        params,
        created_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      await supabase.storage.from('configs').remove([newStorageFileName]);
      throw new Error(`DB Save failed: ${updateError.message}`);
    }

    const { error: removeError } = await supabase.storage
      .from('configs')
      .remove([existing.filename]);
    if (removeError) {
      console.error('Storage delete error (refresh):', removeError);
    }

    return updated as GeneratedConfig;
  } catch (e) {
    console.error('Refresh Config Error:', e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export async function updateAndRefreshGeneratedConfig(id: string, params: GenerateConfigParams) {
  const { supabase } = await requireAuthenticatedUser();

  const { data: existing, error: existingError } = await supabase
    .from('generated_configs')
    .select('*')
    .eq('id', id)
    .single();

  if (existingError || !existing) {
    throw new Error('Config not found');
  }

  try {
    const content = await fetchFromSubconverter(params);
    const fileExt = getTargetFileExtension(params.target);
    const newStorageFileName = `${nanoid()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('configs')
      .upload(newStorageFileName, content, {
        contentType: 'text/plain; charset=utf-8',
        upsert: false,
      });

    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const trimmedName = params.filename?.trim();
    const { data: updated, error: updateError } = await supabase
      .from('generated_configs')
      .update({
        filename: newStorageFileName,
        target: params.target,
        params,
        name: trimmedName || null,
        created_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      await supabase.storage.from('configs').remove([newStorageFileName]);
      throw new Error(`DB Save failed: ${updateError.message}`);
    }

    const { error: removeError } = await supabase.storage
      .from('configs')
      .remove([existing.filename]);
    if (removeError) {
      console.error('Storage delete error (update):', removeError);
    }

    return updated as GeneratedConfig;
  } catch (e) {
    console.error('Update Config Error:', e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export async function generateAndSaveConfig(params: GenerateConfigParams) {
  const { supabase, user } = await requireAuthenticatedUser();

  try {
    const content = await fetchFromSubconverter(params);

    const token = nanoid(10);
    const fileExt = getTargetFileExtension(params.target);
    const storageFileName = `${nanoid()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('configs')
      .upload(storageFileName, content, {
        contentType: 'text/plain; charset=utf-8',
        upsert: false,
      });

    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const trimmedName = params.filename?.trim();
    const { data: record, error: dbError } = await supabase
      .from('generated_configs')
      .insert([
        {
          token,
          filename: storageFileName,
          target: params.target,
          params,
          name: trimmedName || undefined,
          user_id: user.id,
        },
      ])
      .select()
      .single();

    if (dbError) {
      await supabase.storage.from('configs').remove([storageFileName]);
      throw new Error(`DB Save failed: ${dbError.message}`);
    }

    return record as GeneratedConfig;
  } catch (e) {
    console.error('Generate Config Error:', e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}
