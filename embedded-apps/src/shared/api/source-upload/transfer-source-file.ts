import {
  transferSourceFile as transfer,
  type TransferSourceFileOptions,
} from '@ayunis/api-transport/uploads';
import { sourceUploadsControllerSign } from '@/shared/api/endpoints';
export {
  toSignRequestBody,
  type SignUploadRequest,
  type UploadRequestToSign,
} from '@ayunis/api-transport/uploads';

export function transferSourceFile(
  options: Omit<TransferSourceFileOptions, 'sign'> &
    Partial<Pick<TransferSourceFileOptions, 'sign'>>,
): Promise<void> {
  return transfer({
    ...options,
    sign: options.sign ?? sourceUploadsControllerSign,
  });
}
