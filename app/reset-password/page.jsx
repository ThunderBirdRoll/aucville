import ResetPasswordForm from "./ResetPasswordForm";

export default async function ResetPasswordPage({ searchParams }) {
  const params = await searchParams;
  const rawToken = params?.token;
  const token = typeof rawToken === "string" ? rawToken : "";

  return <ResetPasswordForm token={token} />;
}
