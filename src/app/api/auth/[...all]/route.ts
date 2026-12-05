import { getAuth } from "@/lib/auth/server";

/** Better Auth endpoints (/api/auth/*). The auth instance is created per request (Workers). */
async function handle(request: Request): Promise<Response> {
  const auth = await getAuth();
  const response = await auth.handler(request);
  if (response.status >= 400 && request.method === "POST") await logFailure(request, response);
  return response;
}

/** Failed auth calls name their error code in the logs (never the email or password). */
async function logFailure(request: Request, response: Response): Promise<void> {
  const code = await response
    .clone()
    .json()
    .then((b: { code?: string }) => b?.code ?? "")
    .catch(() => "");
  console.warn(
    `[auth] ${new URL(request.url).pathname} ${response.status} ${code || "no code"}; captcha token sent: ${request.headers.has("x-captcha-response")}`,
  );
}

export const GET = handle;
export const POST = handle;
