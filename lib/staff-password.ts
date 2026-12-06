// Forgot / set-password calls shared by the sign-in pages. Same API for every staff account.
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function post(path: string, body: unknown) {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

export const requestStaffReset = (email: string) => post("/password/forgot", { email, audience: "staff" });
export const setStaffPassword = (token: string, newPassword: string) => post("/password/reset", { token, newPassword });
