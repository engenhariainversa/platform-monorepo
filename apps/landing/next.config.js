const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The production image runs .next/standalone (only the traced files). With the monorepo root as
  // the tracing root, workspace packages come along and the server lands in
  // .next/standalone/apps/<app>/server.js. public/ and .next/static are copied by the Dockerfile.
  output: "standalone",
  experimental: {
    outputFileTracingRoot: path.join(__dirname, "../.."),
  },
  reactStrictMode: true,
  transpilePackages: ["@repo/ui", "@repo/graphql", "@repo/types"],
};

module.exports = nextConfig;
