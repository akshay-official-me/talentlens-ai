import { SiteShell } from "@/components/kit/site-shell";
import { TalentLens } from "@/components/talentlens";

export default function Home() {
  return (
    <SiteShell name="TalentLens AI" tagline="Evidence-based screening. A human decides." repo="https://github.com/akshay-official-me/talentlens-ai">
      <TalentLens />
    </SiteShell>
  );
}
