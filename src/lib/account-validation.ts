import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9][a-z0-9._-]{2,63}$/,
    "Username harus 3–64 karakter. Gunakan huruf, angka, titik, garis bawah, atau tanda hubung.",
  );

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Kata sandi terlalu panjang.",
  );
