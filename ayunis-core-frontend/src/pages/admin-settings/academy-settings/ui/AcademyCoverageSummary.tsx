import { useTranslation } from 'react-i18next';
import { Badge } from '@ayunis/ui/components/badge';
import type { OrgMemberAcademyChapterResponseDto } from '@ayunis/api-client/schemas';
import { confirmedInAcademyCount } from '@/pages/admin-settings/academy-settings/model/external-training';

interface AcademyCoverageSummaryProps {
  chapters: OrgMemberAcademyChapterResponseDto[];
}

export function AcademyCoverageSummary({
  chapters,
}: Readonly<AcademyCoverageSummaryProps>) {
  const { t } = useTranslation('admin-settings-academy');

  return (
    <div
      className="grid gap-2"
      data-testid="academy-external-training-coverage"
    >
      <span className="text-sm text-muted-foreground">
        {t('externalTraining.coverage.count', {
          confirmed: confirmedInAcademyCount(chapters),
          total: chapters.length,
        })}
      </span>
      <ul className="divide-y rounded-md border text-sm">
        {chapters.map((chapter) => (
          <li
            key={chapter.chapterId}
            className="flex min-h-10 items-center justify-between gap-2 px-3 py-2"
            data-testid={`academy-external-training-chapter-${chapter.chapterId}`}
          >
            <span>{chapter.title}</span>
            {chapter.confirmedInAcademy && (
              <Badge variant="outline">
                {t('externalTraining.confirmedInAcademy')}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
