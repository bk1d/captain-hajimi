'use client';

import { useLocale } from 'next-intl';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(locale: string, includeTime: boolean): Intl.DateTimeFormat {
  const key = `${locale}:${includeTime ? 'dt' : 'd'}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      locale,
      includeTime
        ? {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          }
        : {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }
    );
    formatterCache.set(key, formatter);
  }
  return formatter;
}

interface FormattedDateProps {
  value: string | null | undefined;
  includeTime?: boolean;
  fallback?: string;
  className?: string;
}

export function FormattedDate({
  value,
  includeTime = true,
  fallback = '—',
  className,
}: FormattedDateProps) {
  const locale = useLocale();

  if (!value) {
    return <span className={className}>{fallback}</span>;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return <span className={className}>{fallback}</span>;
  }

  const formatter = getDateFormatter(locale, includeTime);

  return (
    <time dateTime={date.toISOString()} className={className} suppressHydrationWarning>
      {formatter.format(date)}
    </time>
  );
}
