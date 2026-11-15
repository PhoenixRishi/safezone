import { hash, verify, type Options } from "@node-rs/argon2";

const options: Options = {
  memoryCost: 65536, // KiB = 64 MiB
  timeCost: 3,
  parallelism: 1,
  outputLen: 32,
  algorithm: 2 as Options["algorithm"], // Argon2id
};

export const hashPassword = (password: string) => hash(password, options);
export const verifyPassword = ({ password, hash: digest }: { password: string; hash: string }) =>
  verify(digest, password, options);
