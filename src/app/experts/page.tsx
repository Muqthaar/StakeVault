import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Experts" };

const demoExperts = [
  {
    id: "demo-product-strategy",
    name: "Aarav Mehta",
    domain: "Product strategy and UX",
    expertise: "User research, early prototypes, and product validation",
    bio: "Fictional sample mentor profile showcasing product feedback for student teams.",
    availability: "Sample profile · no real mentor contact",
  },
  {
    id: "demo-sustainable-engineering",
    name: "Mira Iyer",
    domain: "Sustainable engineering",
    expertise: "Circular design, materials, and low-waste prototyping",
    bio: "Fictional sample mentor profile showcasing sustainability guidance for student projects.",
    availability: "Sample profile · no real mentor contact",
  },
  {
    id: "demo-market-research",
    name: "Kabir Rao",
    domain: "Market research and entrepreneurship",
    expertise: "Customer interviews, market sizing, and pilot planning",
    bio: "Fictional sample mentor profile showcasing practical startup coaching.",
    availability: "Sample profile · no real mentor contact",
  },
] as const;

export default async function ExpertsPage() {
  const experts = await prisma.user.findMany({
    where: { role: "EXPERT", expertStatus: "APPROVED", emailVerifiedAt: { not: null } },
    include: { expertProfile: true },
    orderBy: { createdAt: "desc" },
  });
  const listings = experts.length
    ? experts.map((expert) => ({
        id: expert.id,
        name: expert.name,
        domain: expert.expertProfile?.domain ?? expert.domain ?? "General advisory",
        expertise: expert.expertProfile?.expertise ?? expert.expertise ?? "Mentoring & advisory",
        bio: expert.expertProfile?.bio ?? expert.bio ?? "Open to guiding emerging teams.",
        availability: expert.expertProfile?.availability ?? "Open to mentoring",
        email: expert.email,
      }))
    : demoExperts.map((expert) => ({ ...expert, email: null }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">Expert network</h1>
        <p className="mt-2 text-sm text-muted">
          Domain experts can guide founders, validate ideas, invest capital or time,
          and run practical workshops for students and teams.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-muted">Mentorship</p>
          <p className="mt-2 text-2xl font-semibold">Idea review</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Capital support</p>
          <p className="mt-2 text-2xl font-semibold">Funding guidance</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Workshops</p>
          <p className="mt-2 text-2xl font-semibold">Skill sessions</p>
        </Card>
      </div>

      {experts.length === 0 ? (
        <Card>
          <p className="font-medium">Sample profiles</p>
          <p className="mt-1 text-sm text-muted">
            These fictional examples demonstrate the expert directory. Real experts appear here after their accounts are approved.
          </p>
          <Button href="/register" variant="secondary" size="sm" className="mt-3">
            Request mentor access
          </Button>
        </Card>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {listings.map((expert) => (
            <Card key={expert.id} className="space-y-4">
              <div>
                <p className="text-lg font-semibold">{expert.name}</p>
                <p className="text-sm text-blue-700">{expert.domain}</p>
              </div>

              <div className="space-y-2 text-sm text-muted">
                <p>
                  <strong className="text-foreground">Expertise:</strong>{" "}
                  {expert.expertise}
                </p>
                <p>
                  <strong className="text-foreground">Bio:</strong>{" "}
                  {expert.bio}
                </p>
                <p>
                  <strong className="text-foreground">Availability:</strong>{" "}
                  {expert.availability}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {expert.email ? (
                  <Button href={`mailto:${expert.email}`} size="sm">Email Expert</Button>
                ) : null}
                <Button href="/projects" variant="secondary" size="sm">Browse projects</Button>
              </div>
            </Card>
          ))}
      </div>
    </div>
  );
}
