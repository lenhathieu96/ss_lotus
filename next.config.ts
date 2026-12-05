import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  // Library management moved into the library; keep old links working.
  async redirects() {
    return [{ source: '/admin/thu-vien', destination: '/thu-vien/quan-ly', permanent: true }];
  },
  // Environment variables are injected by Vercel at runtime. Excluding local
  // dotenv files keeps output tracing from requiring ignored secret files in
  // a prebuilt deployment artifact.
  outputFileTracingExcludes: {
    '/*': ['.env*'],
  },
};

export default nextConfig;
