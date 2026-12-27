import VerifyEmailClient from "./VerifyEmailClient";

export default async function VerifyEmailPage({ searchParams }) {
  const params = await searchParams;
  const token = typeof params?.token === "string" ? params.token : "";
  const email = typeof params?.email === "string" ? params.email : "";

  return <VerifyEmailClient token={token} email={email} />;
}
