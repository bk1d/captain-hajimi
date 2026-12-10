import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getTargetFileExtension } from '@/lib/subconverter';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const searchParams = request.nextUrl.searchParams;
  const key = searchParams.get('key');

  if (!id || !key) {
    return new NextResponse('Missing ID or Key', { status: 400 });
  }

  const supabase = createAdminClient();

  const { data: record, error: dbError } = await supabase
    .from('generated_configs')
    .select('*')
    .eq('id', id)
    .single();

  if (dbError || !record) {
    return new NextResponse('Config not found', { status: 404 });
  }

  if (record.token !== key) {
    return new NextResponse('Invalid Key', { status: 403 });
  }

  const { data: fileData, error: storageError } = await supabase.storage
    .from('configs')
    .download(record.filename);

  if (storageError || !fileData) {
    return new NextResponse('File not found in storage', { status: 404 });
  }

  const text = await fileData.text();

  const headers = new Headers();
  headers.set('Content-Type', 'text/plain; charset=utf-8');
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');

  const downloadName = record.name
    ? `${record.name}.${getTargetFileExtension(record.target)}`
    : record.filename;

  const encodedName = encodeURIComponent(downloadName);
  headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodedName}`);

  return new NextResponse(text, {
    status: 200,
    headers,
  });
}
