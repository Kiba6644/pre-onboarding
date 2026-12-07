import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default function PlatformForgotPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-paper">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <span className="text-[11px] font-mono uppercase tracking-widest text-ink-muted">
          Enterprise Security
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-ink">
          Reset Your Account Password
        </h2>
        <p className="text-xs text-ink-muted max-w-sm mx-auto">
          Enter your registered work email to receive a secure, single-use password reset link.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card-paper py-8 px-6 sm:px-10 shadow-xs">
          <ForgotPasswordForm />
        </div>
      </div>
    </div>
  );
}
