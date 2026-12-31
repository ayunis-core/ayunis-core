import { findBlockedEmailProvider } from 'src/iam/users/domain/email-provider';

export interface BulkInviteValidationError {
  row: number;
  email: string;
  errorCode: string;
  message: string;
}

/** Existing invites and users are looked up globally, not per organization. */
export interface BulkInviteFacts {
  blockedProviders: string[];
  invitedEmails: string[];
  userEmails: string[];
}

interface Obstacle {
  errorCode: string;
  message: string;
}

/** Only the first row of a repeated address is checked any further. */
export function validateBulkInviteEmails(
  emails: string[],
  facts: BulkInviteFacts,
): BulkInviteValidationError[] {
  const rowsByEmail = groupRowsByEmail(emails);
  const obstacleOf = obstacleFinder(facts);
  const rowErrors = [...rowsByEmail].flatMap(([email, [row]]) => {
    const obstacle = obstacleOf(email);
    return obstacle ? [{ row, email: emails[row - 1], ...obstacle }] : [];
  });
  return [...duplicateErrors(rowsByEmail), ...rowErrors];
}

function groupRowsByEmail(emails: string[]): Map<string, number[]> {
  const rowsByEmail = new Map<string, number[]>();
  emails.forEach((address, index) => {
    const email = address.toLowerCase();
    rowsByEmail.set(email, [...(rowsByEmail.get(email) ?? []), index + 1]);
  });
  return rowsByEmail;
}

function duplicateErrors(
  rowsByEmail: Map<string, number[]>,
): BulkInviteValidationError[] {
  return [...rowsByEmail].flatMap(([email, [firstRow, ...repeatedRows]]) =>
    repeatedRows.map((row) => ({
      row,
      email,
      errorCode: 'DUPLICATE_EMAIL_IN_REQUEST',
      message: `Duplicate email in request (first occurrence at row ${firstRow})`,
    })),
  );
}

function obstacleFinder(
  facts: BulkInviteFacts,
): (email: string) => Obstacle | null {
  const invited = new Set(facts.invitedEmails.map((e) => e.toLowerCase()));
  const users = new Set(facts.userEmails.map((e) => e.toLowerCase()));
  return (email) => {
    if (findBlockedEmailProvider(email, facts.blockedProviders)) {
      return {
        errorCode: 'EMAIL_PROVIDER_BLACKLISTED',
        message: 'Email provider is not allowed',
      };
    }
    if (invited.has(email)) {
      return {
        errorCode: 'EMAIL_ALREADY_INVITED',
        message: 'Email already has an invite',
      };
    }
    if (users.has(email)) {
      return {
        errorCode: 'EMAIL_ALREADY_USER',
        message: 'Email is already registered as a user',
      };
    }
    return null;
  };
}
