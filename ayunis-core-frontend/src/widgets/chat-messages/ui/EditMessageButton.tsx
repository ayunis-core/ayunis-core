import { useTranslation } from 'react-i18next';
import {
  EditMessageButton as EditButton,
  type EditMessageButtonProps,
} from '@ayunis/ui/blocks/message-edit';

export default function EditMessageButton(
  props: Readonly<Omit<EditMessageButtonProps, 'labels'>>,
) {
  const { t } = useTranslation('chat');
  return (
    <EditButton
      {...props}
      labels={{
        action: t('chat.editMessage.action'),
        title: t('chat.editMessage.title'),
        description: t('chat.editMessage.description'),
        label: t('chat.editMessage.label'),
        submit: t('chat.editMessage.submit'),
        cancel: t('chat.cancelText'),
      }}
    />
  );
}
