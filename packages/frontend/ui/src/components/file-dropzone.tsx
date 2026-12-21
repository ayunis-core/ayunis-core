import * as React from 'react';
import { FileIcon, UploadIcon, XIcon } from 'lucide-react';

import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { useDragOver } from '@ayunis/ui/hooks/use-drag-over';
import { cn } from '@ayunis/ui/lib/cn';

type FileDropzoneProps = Omit<
  React.ComponentProps<'button'>,
  'type' | 'onClick' | 'children' | 'value' | 'onSelect'
> & {
  onFileSelect: (file: File) => void;
  accept?: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  file?: File | null;
  replaceLabel?: React.ReactNode;
  removeLabel?: string;
  onRemove?: () => void;
  inputProps?: Omit<
    React.ComponentProps<'input'>,
    'type' | 'accept' | 'multiple' | 'onChange' | 'disabled'
  > & { [attribute: `data-${string}`]: string | undefined };
};

/**
 * A single-file drop target that also opens the file picker. `id`, `aria-*`
 * and other button props go to the focused control (the drop area, or the
 * replace button once a file is selected), so it works inside `FormControl`.
 */
function FileDropzone({
  onFileSelect,
  accept,
  label,
  description,
  icon,
  file,
  replaceLabel,
  removeLabel,
  onRemove,
  inputProps,
  disabled = false,
  className,
  ...buttonProps
}: FileDropzoneProps): React.ReactElement {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // The drop listeners stay attached while disabled, so a file dropped then is
  // swallowed instead of the browser navigating to it. The disabled buttons
  // let pointer events through to the container, as browsers may not
  // dispatch drag events on a disabled control.
  const { isDragging } = useDragOver({
    containerRef,
    onDrop: (files) => {
      if (!disabled) onFileSelect(files[0]);
    },
  });

  const openPicker = () => inputRef.current?.click();
  const ariaInvalid = buttonProps['aria-invalid'];
  const invalid = ariaInvalid === true || ariaInvalid === 'true';

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    // Reset so picking the same file again still reports a change.
    event.target.value = '';
    if (picked) onFileSelect(picked);
  };

  return (
    <div
      ref={containerRef}
      data-slot="file-dropzone"
      data-dragging={isDragging && !disabled}
      data-disabled={disabled}
      data-invalid={invalid}
      className={cn(
        'w-full rounded-lg border-2 border-dashed border-muted-foreground/25 transition-colors',
        'has-[>button:focus-visible]:border-ring has-[>button:focus-visible]:ring-[3px] has-[>button:focus-visible]:ring-ring/50',
        'data-[dragging=true]:border-primary data-[dragging=true]:bg-primary/5',
        'data-[invalid=true]:border-destructive data-[invalid=true]:has-[>button:focus-visible]:ring-destructive/20',
        'data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50',
        className,
      )}
    >
      <input
        {...inputProps}
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        disabled={disabled}
        tabIndex={-1}
        className="hidden"
      />
      {file ? (
        <Item size="sm">
          <ItemMedia variant="icon">
            <FileIcon />
          </ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="max-w-full">
              <span className="truncate">{file.name}</span>
            </ItemTitle>
            <ItemDescription>{formatFileSize(file.size)}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button
              {...buttonProps}
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={openPicker}
            >
              {replaceLabel}
            </Button>
            {onRemove ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={onRemove}
                aria-label={removeLabel}
              >
                <XIcon />
              </Button>
            ) : null}
          </ItemActions>
        </Item>
      ) : (
        <button
          {...buttonProps}
          type="button"
          disabled={disabled}
          onClick={openPicker}
          className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-md px-6 py-8 text-center outline-none hover:bg-muted/50 disabled:pointer-events-none"
        >
          <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground [&_svg]:size-6">
            {icon ?? <UploadIcon />}
          </span>
          <span className="text-sm font-medium">{label}</span>
          {description ? (
            <span className="text-xs text-muted-foreground">{description}</span>
          ) : null}
        </button>
      )}
    </div>
  );
}

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

function formatFileSize(bytes: number): string {
  const exponent = Math.min(
    Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
    SIZE_UNITS.length - 1,
  );
  return new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: SIZE_UNITS[exponent],
    unitDisplay: 'short',
    maximumFractionDigits: exponent === 0 ? 0 : 1,
  }).format(bytes / 1024 ** exponent);
}

export { FileDropzone };
export type { FileDropzoneProps };
