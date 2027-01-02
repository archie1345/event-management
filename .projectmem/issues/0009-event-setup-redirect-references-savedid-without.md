# #0009 Event setup redirect references savedId without binding the transaction result.

- 2027-01-01T16:27:25Z `issue`: Event setup redirect references savedId without binding the transaction result. [src/actions/setup-actions.ts:32]
- 2027-01-01T16:27:36Z `attempt`: Assigned the result of change() to savedId before redirecting to documents. (partial)
- 2027-01-01T16:27:43Z `fix`: pnpm typecheck passes with savedId bound to the event transaction result.
