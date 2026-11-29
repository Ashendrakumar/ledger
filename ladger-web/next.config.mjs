/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: `npm run build` creates the `out/` folder (Render Static Site, Netlify, GitHub Pages).
  output: 'export',
  // Required with static export: there is no image server, so images are served as-is.
  images: { unoptimized: true },
};
export default nextConfig;