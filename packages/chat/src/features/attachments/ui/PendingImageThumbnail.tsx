import { Button } from '@ayunis/ui/components/button';
import { XIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface PendingImageThumbnailProps {
  image: { id: string; preview: string; file: Pick<File, 'name'> };
  onRemove: (imageId: string) => void;
}

export function PendingImageThumbnail({
  image,
  onRemove,
}: Readonly<PendingImageThumbnailProps>) {
  const { t } = useTranslation('common');
  return (
    <div className="relative inline-block rounded-lg overflow-hidden border border-border">
      <img
        src={image.preview}
        alt={image.file.name}
        className="h-14.5 w-14.5 object-cover"
      />
      <Button
        size="icon"
        className="absolute top-1 right-1 h-4 w-4 rounded-full"
        onClick={() => onRemove(image.id)}
        aria-label={t('sources.removeFile', { name: image.file.name })}
      >
        <XIcon className="size-3" />
      </Button>
    </div>
  );
}
