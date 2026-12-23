import type { D1Database, EventContext } from "@cloudflare/workers-types";

interface Env {
  DB?: D1Database;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const onRequestPost = async ({ request, env }: EventContext<Env, string, unknown>) => {
  // The page's script asks for JSON. Without JavaScript the browser posts the form itself.
  const wantsJson = request.headers.get("Accept")?.includes("application/json");
  const reply = (status: number, message: string) => {
    if (wantsJson) return Response.json({ message }, { status });
    if (status === 200) return Response.redirect(new URL("/subscribed/", request.url).href, 303);
    return new Response(message, { status });
  };
  const subscribed = () => reply(200, "You’re subscribed. Thanks for being early.");

  let form;
  try {
    form = await request.formData();
  } catch {
    return reply(400, "Enter an email address.");
  }

  if (form.get("website")) return subscribed(); // Bot: pretend it worked, save nothing.

  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) {
    return reply(400, "Enter a full email address, like name@example.com.");
  }

  try {
    if (!env.DB) throw new Error("D1 binding DB is missing");
    await env.DB.prepare("INSERT OR IGNORE INTO subscribers (email) VALUES (?)").bind(email).run();
  } catch (error) {
    console.error("subscribe failed", error);
    return reply(
      500,
      "Your address wasn’t saved because of a problem on our side. Try again later.",
    );
  }
  return subscribed();
};
