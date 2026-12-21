export default {
  devIndicators: false,
  experimental: { cpus: 1 },
  async rewrites() {
    return [{ source: "/v1/pilot/:path*", destination: "http://127.0.0.1:4000/v1/pilot/:path*" }];
  },
};
