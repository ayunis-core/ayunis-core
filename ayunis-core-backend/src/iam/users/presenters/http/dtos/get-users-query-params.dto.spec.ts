import { ValidationPipe } from '@nestjs/common';
import { GetUsersQueryParamsDto } from 'src/iam/users/presenters/http/dtos/get-users-query-params.dto';

const parse = (search: string): Promise<GetUsersQueryParamsDto> =>
  new ValidationPipe({ whitelist: true, transform: true }).transform(
    { search },
    { type: 'query', metatype: GetUsersQueryParamsDto },
  ) as Promise<GetUsersQueryParamsDto>;

describe('GetUsersQueryParamsDto', () => {
  it('trims a pasted search term so padded emails still match users', async () => {
    expect((await parse('  jane@example.com \t')).search).toBe(
      'jane@example.com',
    );
  });

  it('treats a whitespace-only search term as no search', async () => {
    expect((await parse('   ')).search).toBeUndefined();
  });
});
