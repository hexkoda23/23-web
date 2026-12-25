import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { afterSignIn } from "../lib/character";
import PageTransition from "../components/PageTransition.jsx";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetStatus, setResetStatus] = useState("idle"); // idle | sending | sent

  const searchParams = new URLSearchParams(location.search);
  const redirectPath = searchParams.get('redirect') || '/';

  const handleForgotPassword = async () => {
    setError("");
    if (!email.trim()) {
      setError("Type your email in the field above, then tap \"Forgot password?\" again.");
      return;
    }
    try {
      setResetStatus("sending");
      await resetPassword(email.trim());
      setResetStatus("sent");
    } catch (err) {
      setResetStatus("idle");
      if (err.code === "auth/invalid-email") {
        setError("Invalid email address.");
      } else if (err.code === "auth/user-not-found") {
        setError("No account found with this email. Please sign up.");
      } else {
        setError("Could not send the reset email. Please try again.");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);
      const user = await login(email, password);
      navigate(await afterSignIn(user, redirectPath), { replace: true });
    } catch (error) {
      console.error("Login error:", error);
      if (error.code === "auth/user-not-found") {
        setError("No account found with this email. Please sign up.");
      } else if (error.code === "auth/wrong-password") {
        setError("Incorrect password. Please try again.");
      } else if (error.code === "auth/invalid-email") {
        setError("Invalid email address.");
      } else if (error.code === "auth/invalid-credential") {
        setError("Invalid email or password.");
      } else {
        setError("Failed to login. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="relative min-h-screen w-full text-white">
        <div className="absolute inset-0">
          <img
            src="/lookbook/1.jpg"
            alt="Background"
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-black/40" />
        </div>

        <div className="relative z-10 flex items-center justify-center px-6 py-24">
          <section className="w-full max-w-md bg-black/60 backdrop-blur-sm border border-white/20 px-8 py-10">
            <div className="space-y-4 text-center">
              <p className="text-xs uppercase tracking-[0.35em] text-gray-300">Welcome Back</p>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tighter uppercase">Login</h2>
              <p className="text-xs leading-relaxed text-gray-300">
                {redirectPath.startsWith('/ai-studio') ? 'Log in first. Then choose your character and dress them in Twenty3.' : 'Log in, choose your character, and pick up where you left off.'}
              </p>
            </div>

            {error && (
              <div className="mt-6 rounded-lg border border-red-500/50 bg-red-500/10 p-3">
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.25em] text-gray-300">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent border border-white/30 px-4 py-3 text-sm text-white outline-none placeholder:text-gray-400 focus:border-white transition-colors"
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.25em] text-gray-300">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent border border-white/30 px-4 py-3 pr-12 text-sm text-white outline-none placeholder:text-gray-400 focus:border-white transition-colors"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-4 text-gray-400 hover:text-white transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetStatus === "sending"}
                    className="text-xs text-gray-300 underline underline-offset-2 hover:text-white transition-colors disabled:opacity-50"
                  >
                    {resetStatus === "sending" ? "Sending reset link..." : "Forgot password?"}
                  </button>
                </div>
                {resetStatus === "sent" && (
                  <div className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 p-3">
                    <p className="text-xs leading-relaxed text-emerald-300">
                      Password reset link sent to {email}. Check your inbox (and spam folder), then log in with your new password.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex w-full items-center justify-center border border-white px-8 py-3 text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Logging in..." : "Login"}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-xs text-gray-300">
                Don't have an account?{" "}
                <Link to={`/signup${location.search}`} className="underline hover:text-white">
                  Sign Up
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </PageTransition>
  );
}

export default Login;
