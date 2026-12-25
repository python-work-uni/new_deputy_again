import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata = {
  title: "Sign in",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/home");
  const showDemoHint = process.env.NODE_ENV !== "production";

  return (
    <main className="hl-login-page">
      <section className="hl-login-card" aria-labelledby="login-title">
        <div className="hl-login-brand">
          <span className="hl-brand">
            <span className="hl-brand-mark" aria-hidden="true">
              h
            </span>
            harbourline
          </span>
          <h1 id="login-title">Sign in to harbourline</h1>
          <p className="hl-subtitle">Kestrel Pavilion workforce portal</p>
        </div>
        <LoginForm />
        {showDemoHint ? (
          <p className="hl-login-hint">
            Demo workspace: manager <strong>maya@kestrel.test</strong> or employee{" "}
            <strong>owen@kestrel.test</strong>, password <strong>demo1234</strong>.
          </p>
        ) : null}
      </section>
    </main>
  );
}
