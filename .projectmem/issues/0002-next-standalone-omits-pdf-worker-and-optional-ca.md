# #0002 Next standalone omits PDF worker and optional canvas package needed for PDF.js text extraction.

- 2026-12-18T12:31:11Z `issue`: Next standalone omits PDF worker and optional canvas package needed for PDF.js text extraction.
- 2026-12-18T12:32:09Z `attempt`: Added explicit PDF runtime tracing. Incremental Next build failed while collecting /_not-found. (partial)
- 2026-12-18T12:33:37Z `attempt`: Rebuilt from clean output with explicit worker and canvas tracing. Standalone server parsed a synthetic PDF and detected the existing pair. (worked)
- 2026-12-18T12:33:40Z `fix`: Next standalone PDF upload preview succeeded and rejected a duplicate final.
