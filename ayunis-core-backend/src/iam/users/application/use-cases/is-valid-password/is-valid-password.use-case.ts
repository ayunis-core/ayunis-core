import { Injectable } from '@nestjs/common';
import { isAcceptablePassword } from 'src/iam/users/domain/password-policy';
import { IsValidPasswordQuery } from './is-valid-password.query';

@Injectable()
export class IsValidPasswordUseCase {
  execute(query: IsValidPasswordQuery): Promise<boolean> {
    return Promise.resolve(isAcceptablePassword(query.password));
  }
}
