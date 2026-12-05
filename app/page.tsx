import { databaseEnabled } from "@/lib/anavi/db";
import { usesBrowserStorage } from "@/lib/anavi/storage";
import { EventDemo } from "./_demo/event-demo";
import { PortalAccess } from "./_demo/portal-access";

export default function Home() {
  return databaseEnabled ? <PortalAccess /> : <EventDemo browserStorage={usesBrowserStorage} />;
}
