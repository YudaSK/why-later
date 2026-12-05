import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Trace files from this repo root only, so a stray lockfile in a parent
  // directory ("multiple lockfiles detected") does not warn during builds.
  outputFileTracingRoot: path.resolve(),
};

export default nextConfig;
