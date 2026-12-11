/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // MVP: o banco ainda não tem tipos gerados (supabase gen types). Quando gerar, dá pra tirar isso.
  typescript: { ignoreBuildErrors: true },
};

export default nextConfig;
