import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import RoleManager from "./RoleManager";
import Invites from "./Invites";
import ReferralCodes from "./ReferralCodes";
import RoleSettings, { SectionAccessMatrix } from "./RoleSettings";
import HirePanel from "../components/HirePanel";
import PayrollSetup from "../components/PayrollSetup";
import BenefitsAdmin from "../components/BenefitsAdmin";
import Leaderboard from "./Leaderboard";
import { useAuth } from "../lib/auth";
import { useFinanceAccess } from "../lib/financeAccess";
import { useSearchParam } from "../lib/searchTab";
import StaffCompletionAdmin from "../components/StaffCompletionAdmin";
import '../components/admin-mobile.css';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const adminSections = [
  ['roles', 'Team roles'], ['leaderboard', 'Leaderboard points'],
  ['hire', 'Hire'], ['pay', 'Pay details'], ['complete', 'Profile completion'], ['benefits', 'Benefits'],
  ['role-settings', 'Roles Settings'], ['invites', 'Invites'], ['referral-codes', 'Referral codes'],
];

export default function TeamAdmin() {
  const { isAdmin } = useAuth();
  const { hasFinance } = useFinanceAccess();
  const [section, setSection] = useSearchParam("tab", "roles", adminSections.map(([value]) => value));
  if (!isAdmin) return <p role="alert">Admin access required.</p>;
  const visibleSection = (section === "pay" || section === "complete") && !hasFinance ? "roles" : section;
  return (
    <div className="team-admin space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Admin portal</h1>
      </div>
      <Tabs value={visibleSection} onValueChange={setSection} className="space-y-4">
        <div className="md:hidden">
          <Select value={visibleSection} onValueChange={setSection}>
            <SelectTrigger aria-label="Admin section"><SelectValue /></SelectTrigger>
            <SelectContent>{adminSections.filter(([value]) => (value !== "pay" && value !== "complete") || hasFinance).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <TabsList className="team-admin-tabs hidden h-auto flex-wrap justify-start gap-1 md:flex">
          <TabsTrigger value="hire">Hire</TabsTrigger>
          <TabsTrigger value="roles">Team roles</TabsTrigger>
          <TabsTrigger value="leaderboard">Leaderboard points</TabsTrigger>
          {hasFinance && <TabsTrigger value="pay">Pay details</TabsTrigger>}
          {hasFinance && <TabsTrigger value="complete">Profile completion</TabsTrigger>}
          <TabsTrigger value="benefits">Benefits</TabsTrigger>
          <TabsTrigger value="role-settings">Roles Settings</TabsTrigger>
          <TabsTrigger value="invites">Invites</TabsTrigger>
          <TabsTrigger value="referral-codes">Referral codes</TabsTrigger>
        </TabsList>
        <TabsContent value="hire"><HirePanel /></TabsContent>
        <TabsContent value="roles"><RoleManager /></TabsContent>
        <TabsContent value="leaderboard"><Leaderboard /></TabsContent>
        <TabsContent value="pay"><PayrollSetup /></TabsContent>
        <TabsContent value="complete"><StaffCompletionAdmin preview={import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1")} /></TabsContent>
        <TabsContent value="benefits"><BenefitsAdmin /></TabsContent>
        <TabsContent value="invites"><Invites /></TabsContent>
        <TabsContent value="referral-codes"><ReferralCodes /></TabsContent>
        <TabsContent value="role-settings" className="space-y-4">
          <SectionAccessMatrix />
          <RoleSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
