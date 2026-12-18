/** @type {import('next').NextConfig} */
const nextConfig = {
  // Le module d’illustrations accepte des fichiers jusqu’à 5 Mo.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
