import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  EnvironmentSetupTokenDialog,
  type IssuedSetupToken,
} from '@/widgets/environment-setup-token-dialog';
import { CreateEnvironmentDialog } from './create-environment-dialog';

/** After creating, shows the setup token once, then opens the environment. */
export function CreateEnvironmentButton() {
  const { t } = useTranslation('admin-settings-environments');
  const navigate = useNavigate();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [issued, setIssued] = useState<IssuedSetupToken | null>(null);

  const closeSetupToken = () => {
    const environmentId = issued?.environmentId;
    setIssued(null);
    if (environmentId) {
      void navigate({
        to: '/admin-settings/integrations/environments/$id',
        params: { id: environmentId },
      });
    }
  };

  return (
    <>
      <Button
        onClick={() => setIsCreateOpen(true)}
        data-testid="environment-create-open"
      >
        <Plus className="h-4 w-4" />
        {t('list.create')}
      </Button>
      <CreateEnvironmentDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreated={({ environment, setupToken }) => {
          setIsCreateOpen(false);
          setIssued({ environmentId: environment.id, setupToken });
        }}
      />
      <EnvironmentSetupTokenDialog issued={issued} onClose={closeSetupToken} />
    </>
  );
}
