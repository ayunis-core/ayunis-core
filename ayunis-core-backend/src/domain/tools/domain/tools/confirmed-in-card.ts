/**
 * For tools whose call shows the user a card to confirm: the run ends on the
 * call and resumes with the card's outcome as its result.
 */
export const CONFIRMED_IN_CARD =
  'Your reply ends with the call, so ask the user, before the call, to check and confirm the card. A result that reports the outcome (such as "created") means the user confirmed and it is done: never ask them to confirm it again, build on it. A result saying the action was not completed means the user moved on without confirming, so it was not done.';
