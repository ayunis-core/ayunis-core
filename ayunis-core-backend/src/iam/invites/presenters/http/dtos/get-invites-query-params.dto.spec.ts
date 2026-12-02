import { ValidationPipe } from '@nestjs/common';
import { GetInvitesQueryParamsDto } from 'src/iam/invites/presenters/http/dtos/get-invites-query-params.dto';

const parse = (search: string): Promise<GetInvitesQueryParamsDto> =>
  new ValidationPipe({ whitelist: true, transform: true }).transform(
    { search },
    { type: 'query', metatype: GetInvitesQueryParamsDto },
  ) as Promise<GetInvitesQueryParamsDto>;

describe('GetInvitesQueryParamsDto', () => {
  it('trims a pasted search term so padded emails still match invites', async () => {
    expect((await parse('  jane@example.com \t')).search).toBe(
      'jane@example.com',
    );
  });

  it('treats a whitespace-only search term as no search', async () => {
    expect((await parse('   ')).search).toBeUndefined();
  });
});
