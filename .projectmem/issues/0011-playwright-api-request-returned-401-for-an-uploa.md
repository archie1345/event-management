# #0011 Playwright API request returned 401 for an uploaded event document after successful authenticated setup.

- 2027-01-01T16:30:48Z `issue`: Playwright API request returned 401 for an uploaded event document after successful authenticated setup. [src/app/api/files/[...key]/route.ts]
- 2027-01-01T16:31:01Z `attempt`: Replaced the test client request with browser fetch in the signed-in page to use the browser session. Kept an anonymous request for comparison. (worked)
- 2027-01-01T16:31:06Z `fix`: All three document links returned 200 to authenticated Chromium and 401 to anonymous fetch. No application change required.
