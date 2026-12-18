import "dotenv/config";
import { readFileSync } from "node:fs";
import { pool } from "./index";

const script = process.argv[2] === "upgrade" ? "upgrade" : "tournament";
pool
  .query(readFileSync(`src/db/${script}.sql`, "utf8"))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
