import { usesBrowserStorage } from "@/lib/anavi/storage";
import { EventDemo } from "./_demo/event-demo";

export default function Home() {
  return <EventDemo browserStorage={usesBrowserStorage} />;
}
