import { Card, CardContent } from '@ayunis/ui/components/card';

export function WorksheetChangeStatus({
  testId,
  text,
}: Readonly<{ testId: string; text: string }>) {
  return (
    <div className="my-2">
      <Card data-testid={testId}>
        <CardContent>
          <p className="text-sm text-muted-foreground">{text}</p>
        </CardContent>
      </Card>
    </div>
  );
}
