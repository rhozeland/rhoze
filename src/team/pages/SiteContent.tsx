// Newsroom, featured applications, and project stories share one admin desk.
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "../lib/auth";
import { useSearchParam } from "../lib/searchTab";
import Newsroom from "./Newsroom";
import FeaturedAdmin from "./FeaturedAdmin";
import ProjectStories from "./ProjectStories";

const TABS = ["newsroom", "featured", "stories"] as const;

export default function SiteContent() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useSearchParam("tab", "newsroom", TABS);
  if (!isAdmin) return <p role="alert">Admin access required.</p>;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Site content</h1>
        <p className="text-sm text-muted-foreground">The ticker, featured applications, and the stories on project pages.</p>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="newsroom">Newsroom</TabsTrigger>
          <TabsTrigger value="featured">Featured</TabsTrigger>
          <TabsTrigger value="stories">Project stories</TabsTrigger>
        </TabsList>
        <TabsContent value="newsroom"><Newsroom /></TabsContent>
        <TabsContent value="featured"><FeaturedAdmin /></TabsContent>
        <TabsContent value="stories"><ProjectStories /></TabsContent>
      </Tabs>
    </div>
  );
}
