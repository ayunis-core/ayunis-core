import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from '@tanstack/react-router';

interface InstallErrorStateProps {
  title: string;
  description: string;
  backTo?: string;
  backSearch?: Record<string, string>;
  backLabel?: string;
  testId?: string;
}

export function InstallErrorState({
  title,
  description,
  backTo,
  backSearch,
  backLabel,
  testId,
}: Readonly<InstallErrorStateProps>) {
  const { t } = useTranslation('install');
  const linkTo = backTo ?? '/skills';
  const linkLabel = backLabel ?? t('action.backToSkills');

  return (
    <Card className="w-full max-w-lg" data-testid={testId}>
      <CardHeader className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription className="mt-2">{description}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-center">
        <Button variant="outline" asChild>
          <Link to={linkTo} search={backSearch}>
            {linkLabel}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
