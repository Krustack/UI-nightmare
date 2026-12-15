import { SignJWT, jwtVerify } from "jose";

export const HOST_SESSION_COOKIE = "host_session";

function getSecret() {
  const value = process.env.AUTH_SECRET ?? "";
  return new TextEncoder().encode(value);
}

export async function signHostToken(): Promise<string> {
  return await new SignJWT({ role: "host" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifyHostToken(token: string): Promise<boolean> {
  if (!token) {
    return false;
  }

  try {
    const result = await jwtVerify(token, getSecret());
    return result.payload.role === "host";
  } catch {
    return false;
  }
}
