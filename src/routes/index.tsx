import { createFileRoute } from "@tanstack/react-router";
import { Device } from "@/components/calc/Device";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Device />;
}
