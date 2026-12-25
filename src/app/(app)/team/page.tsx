import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings } from "@/lib/store";
import {
  listActiveUsers,
  listConversationsForUser,
  listNewsPosts,
} from "@/lib/team-store";
import { TeamClient } from "@/components/TeamClient";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const user = await requirePageUser();
  const settings = await getBusinessSettings();
  const timezone = settings.timezone || "Australia/Sydney";
  const news = await listNewsPosts();
  const conversations = await listConversationsForUser(user.id, "all");
  const activeUsers = await listActiveUsers(user.id);

  return (
    <div className="hl-page" data-testid="team-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Communications</span>
          <h1>Team</h1>
          <p className="hl-subtitle">
            News from {settings.businessName} and team conversations.
          </p>
        </div>
      </div>
      <TeamClient
        role={user.role}
        timezone={timezone}
        initialNews={news}
        initialConversations={conversations}
        activeUsers={activeUsers}
      />
    </div>
  );
}
