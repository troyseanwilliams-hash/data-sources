import { PublicHomePage } from "@/public-site/design";
import { PublicSiteShell } from "@/public-site/design";
import { SEOHead } from "@/public-site/SEOHead";

export default function PublicHome() {
  return (
    <PublicSiteShell currentPath="/">
      <SEOHead path="/" />
      <PublicHomePage />
    </PublicSiteShell>
  );
}
