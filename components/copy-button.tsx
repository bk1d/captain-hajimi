'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { cn, copyToClipboardSafe } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  copiedMessage?: string;
  tooltip?: string;
  label?: string;
  variant?: 'ghost' | 'outline' | 'secondary' | 'default';
  size?: 'icon' | 'icon-sm' | 'sm' | 'default';
  className?: string;
  disabled?: boolean;
}

export function CopyButton({
  value,
  copiedMessage,
  tooltip,
  label,
  variant = 'ghost',
  size = 'icon-sm',
  className,
  disabled,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboardSafe(value);
    if (ok) {
      setCopied(true);
      if (copiedMessage) toast.success(copiedMessage);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const button = (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleCopy}
      disabled={disabled || !value}
      aria-label={tooltip || label || 'Copy'}
      className={cn(
        copied && 'text-emerald-600 dark:text-emerald-400',
        className
      )}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {label && <span>{label}</span>}
    </Button>
  );

  if (!tooltip) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>
        <p>{copied && copiedMessage ? copiedMessage : tooltip}</p>
      </TooltipContent>
    </Tooltip>
  );
}
